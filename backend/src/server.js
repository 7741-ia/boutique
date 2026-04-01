import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import multer from "multer";
import { fileURLToPath } from "url";
import { createToken, requireAuth, requireRole } from "./middleware/auth.js";
import { createDailyReportPdf, createInvoicePdf, exportSalesExcel } from "./services/invoice.js";
import { hashPassword, verifyPassword } from "./services/password.js";
import { generateId, readDb, writeDb } from "./services/store.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, "../uploads");
const exportsDir = path.resolve(__dirname, "./data/exports");
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(exportsDir, { recursive: true });

const upload = multer({ dest: uploadsDir });
const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use("/uploads", express.static(uploadsDir));
app.use("/exports", express.static(exportsDir));

function withSupplier(products, suppliers, settings = {}) {
  const defaultMinStock = Number(settings.defaultMinStock || 5);
  return products.map((product) => ({
    ...product,
    supplier: suppliers.find((supplier) => supplier.id === product.supplierId) || null,
    appliedMinStock: product.minStock ?? defaultMinStock,
    usesDefaultMinStock: product.minStock == null,
    needsRestock: settings.alarmEnabled !== false ? product.stock <= (product.minStock ?? defaultMinStock) : false,
    suggestedRestock: Math.max((product.minStock ?? defaultMinStock) * 2 - product.stock, 0)
  }));
}

function normalizeDb(db) {
  db.products ||= [];
  db.suppliers ||= [];
  db.sales ||= [];
  db.expenses ||= [];
  db.settings ||= {};
  db.settings.storeName ||= "Best Power";
  db.settings.currency ||= "USD";
  db.settings.defaultExchangeRate ||= 2850;
  db.settings.alarmEnabled ??= true;
  db.settings.defaultMinStock ??= 5;
  db.settings.defaultAlarmSound ||= "ringtone-01";
  db.settings.currentWorkDate ||= getDateKey(new Date());
  return db;
}

function getUsdValue(record, fallbackField = "total") {
  if (typeof record.totalUsd === "number") {
    return record.totalUsd;
  }
  if (record.currency === "CDF" && record.exchangeRate) {
    return Number(record[fallbackField] || 0) / Number(record.exchangeRate);
  }
  return Number(record[fallbackField] || 0);
}

function getCdfValue(record, fallbackField = "total", rate = 2850) {
  if (typeof record.totalCdf === "number") {
    return record.totalCdf;
  }
  if (record.currency === "CDF") {
    return Number(record[fallbackField] || 0);
  }
  return Number(record[fallbackField] || 0) * Number(record.exchangeRate || rate);
}

function getDateKey(value) {
  return new Intl.DateTimeFormat("en-CA").format(new Date(value));
}

function buildDailyReport(db, reportDate) {
  const targetDate = reportDate || getDateKey(new Date());
  const sales = db.sales
    .filter((sale) => getDateKey(sale.createdAt) === targetDate)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const expenses = db.expenses
    .filter((expense) => getDateKey(expense.createdAt) === targetDate)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  const revenueUsd = sales.reduce((sum, sale) => sum + getUsdValue(sale), 0);
  const revenueCdf = sales.reduce((sum, sale) => sum + getCdfValue(sale, "total", db.settings.defaultExchangeRate), 0);
  const expensesUsd = expenses.reduce((sum, expense) => sum + getUsdValue(expense, "totalCost"), 0);
  const expensesCdf = expenses.reduce((sum, expense) => sum + getCdfValue(expense, "totalCost", db.settings.defaultExchangeRate), 0);

  return {
    reportDate: targetDate,
    sales,
    expenses,
    salesCount: sales.length,
    itemsSold: sales.reduce((sum, sale) => sum + sale.items.reduce((count, item) => count + Number(item.quantity || 0), 0), 0),
    revenueUsd,
    revenueCdf,
    expensesUsd,
    expensesCdf,
    netUsd: revenueUsd - expensesUsd,
    netCdf: revenueCdf - expensesCdf
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body;
  const db = normalizeDb(readDb());
  const user = db.users.find((entry) => entry.username === username);
  if (!user) {
    return res.status(401).json({ message: "Identifiants invalides." });
  }

  const isValid = verifyPassword(password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ message: "Identifiants invalides." });
  }

  const token = createToken(user);
  res.json({
    token,
    user: {
      id: user.id,
      fullName: user.fullName,
      username: user.username,
      role: user.role
    }
  });
});

app.get("/api/bootstrap", requireAuth, (req, res) => {
  const db = normalizeDb(readDb());
  res.json({
    user: {
      id: req.user.id,
      fullName: req.user.fullName,
      username: req.user.username,
      role: req.user.role
    },
    settings: db.settings,
    products: withSupplier(db.products, db.suppliers, db.settings),
    suppliers: db.suppliers,
    sales: db.sales,
    expenses: db.expenses
  });
});

app.get("/api/dashboard", requireAuth, (_req, res) => {
  const db = normalizeDb(readDb());
  const today = getDateKey(new Date());
  const salesToday = db.sales.filter((sale) => getDateKey(sale.createdAt) === today);
  const expensesToday = db.expenses.filter((expense) => getDateKey(expense.createdAt) === today);
  const revenueTodayUsd = salesToday.reduce((sum, sale) => sum + getUsdValue(sale), 0);
  const revenueTodayCdf = salesToday.reduce((sum, sale) => sum + getCdfValue(sale, "total", db.settings.defaultExchangeRate), 0);
  const cashOutTodayUsd = expensesToday.reduce((sum, expense) => sum + getUsdValue(expense, "totalCost"), 0);
  const cashOutTodayCdf = expensesToday.reduce((sum, expense) => sum + getCdfValue(expense, "totalCost", db.settings.defaultExchangeRate), 0);
  const topProductsMap = new Map();
  const outOfStock = db.products.filter((product) => product.stock <= 0);
  const lowStock = withSupplier(db.products, db.suppliers, db.settings).filter((product) => product.needsRestock);

  db.sales.forEach((sale) => {
    sale.items.forEach((item) => {
      const existing = topProductsMap.get(item.productId) || {
        productId: item.productId,
        name: item.name,
        quantity: 0,
        revenueUsd: 0,
        profit: 0
      };
      existing.quantity += item.quantity;
      existing.revenueUsd += item.quantity * (item.unitPriceUsd ?? item.unitPrice);
      existing.profit += item.quantity * ((item.unitPriceUsd ?? item.unitPrice) - (item.purchasePriceUsd ?? item.purchasePrice));
      topProductsMap.set(item.productId, existing);
    });
  });

  res.json({
    todaySalesCount: salesToday.length,
    revenueTodayUsd,
    revenueTodayCdf,
    cashOutTodayUsd,
    cashOutTodayCdf,
    netTodayUsd: revenueTodayUsd - cashOutTodayUsd,
    netTodayCdf: revenueTodayCdf - cashOutTodayCdf,
    totalProducts: db.products.length,
    outOfStockCount: outOfStock.length,
    topProducts: [...topProductsMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    mostProfitable: [...topProductsMap.values()].sort((a, b) => b.profit - a.profit).slice(0, 5),
    lowStock,
    syncStatus: db.settings.syncEnabled ? "Synchronisation active" : "Mode local"
  });
});

app.get("/api/products", requireAuth, (_req, res) => {
  const db = normalizeDb(readDb());
  res.json(withSupplier(db.products, db.suppliers, db.settings));
});

app.post("/api/products", requireAuth, requireRole("admin"), (req, res) => {
  const db = normalizeDb(readDb());
  const product = {
    id: generateId("prd"),
    createdAt: new Date().toISOString(),
    image: "",
    ...req.body
  };
  db.products.unshift(product);
  writeDb(db);
  res.status(201).json(product);
});

app.put("/api/products/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = normalizeDb(readDb());
  const index = db.products.findIndex((product) => product.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: "Produit introuvable." });
  }
  db.products[index] = { ...db.products[index], ...req.body };
  writeDb(db);
  res.json(db.products[index]);
});

app.delete("/api/products/:id", requireAuth, requireRole("admin", "seller"), (req, res) => {
  const db = normalizeDb(readDb());
  db.products = db.products.filter((product) => product.id !== req.params.id);
  writeDb(db);
  res.status(204).send();
});

app.post("/api/products/:id/image", requireAuth, requireRole("admin"), upload.single("image"), (req, res) => {
  const db = normalizeDb(readDb());
  const product = db.products.find((entry) => entry.id === req.params.id);
  if (!product || !req.file) {
    return res.status(404).json({ message: "Produit ou image introuvable." });
  }
  product.image = `/uploads/${req.file.filename}`;
  writeDb(db);
  res.json(product);
});

app.get("/api/suppliers", requireAuth, (_req, res) => {
  const db = normalizeDb(readDb());
  res.json(db.suppliers);
});

app.post("/api/suppliers", requireAuth, requireRole("admin"), (req, res) => {
  const db = normalizeDb(readDb());
  const supplier = { id: generateId("sup"), ...req.body };
  db.suppliers.unshift(supplier);
  writeDb(db);
  res.status(201).json(supplier);
});

app.get("/api/users", requireAuth, requireRole("admin"), (_req, res) => {
  const db = normalizeDb(readDb());
  res.json(db.users.map(({ passwordHash, ...user }) => user));
});

app.post("/api/users", requireAuth, requireRole("admin"), async (req, res) => {
  const db = normalizeDb(readDb());
  const passwordHash = hashPassword(req.body.password);
  const user = {
    id: generateId("usr"),
    fullName: req.body.fullName,
    username: req.body.username,
    role: req.body.role,
    passwordHash
  };
  db.users.unshift(user);
  writeDb(db);
  res.status(201).json({ id: user.id, fullName: user.fullName, username: user.username, role: user.role });
});

app.get("/api/sales", requireAuth, (req, res) => {
  const db = normalizeDb(readDb());
  const { startDate, endDate } = req.query;
  let sales = [...db.sales].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (startDate) {
    sales = sales.filter((sale) => getDateKey(sale.createdAt) >= startDate);
  }
  if (endDate) {
    sales = sales.filter((sale) => getDateKey(sale.createdAt) <= endDate);
  }
  res.json(sales);
});

app.post("/api/sales", requireAuth, (req, res, next) => {
  Promise.resolve()
    .then(async () => {
      const db = normalizeDb(readDb());
      const items = req.body.items || [];
      const currency = req.body.currency === "CDF" ? "CDF" : "USD";
      const exchangeRate = Number(req.body.exchangeRate || db.settings.defaultExchangeRate || 2850);
      if (!items.length) {
        return res.status(400).json({ message: "Le panier est vide." });
      }

      const enrichedItems = items.map((item) => {
        const product = db.products.find((entry) => entry.id === item.productId);
        if (!product) {
          throw new Error(`Produit introuvable: ${item.productId}`);
        }
        if (product.stock < item.quantity) {
          throw new Error(`Stock insuffisant pour ${product.name}`);
        }

        product.stock -= item.quantity;
        const unitPriceUsd = Number(product.salePrice);
        const purchasePriceUsd = Number(product.purchasePrice);
        return {
          productId: product.id,
          name: product.name,
          quantity: item.quantity,
          unitPriceUsd,
          purchasePriceUsd,
          unitPriceDisplay: currency === "CDF" ? Math.round(unitPriceUsd * exchangeRate) : unitPriceUsd,
          displayCurrency: currency
        };
      });

      const totalUsd = enrichedItems.reduce((sum, item) => sum + item.quantity * item.unitPriceUsd, 0);
      const totalCdf = Math.round(totalUsd * exchangeRate);
      const total = currency === "CDF" ? totalCdf : totalUsd;
      const sale = {
        id: generateId("sal"),
        createdAt: new Date().toISOString(),
        sellerId: req.user.id,
        sellerName: req.user.fullName,
        customerName: req.body.customerName || "Client comptoir",
        sellerSignature: req.body.sellerSignature || req.user.fullName,
        items: enrichedItems,
        total,
        totalUsd,
        totalCdf,
        currency,
        exchangeRate,
        paymentMethod: req.body.paymentMethod || "cash",
        invoiceNumber: `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(db.sales.length + 1).padStart(3, "0")}`
      };

      db.sales.unshift(sale);
      writeDb(db);
      const invoice = await createInvoicePdf(sale, db.settings);
      sale.invoiceUrl = invoice.url;
      writeDb(db);
      res.status(201).json(sale);
    })
    .catch(next);
});

app.delete("/api/sales/:id", requireAuth, requireRole("admin", "seller"), (req, res) => {
  const db = normalizeDb(readDb());
  const saleIndex = db.sales.findIndex((sale) => sale.id === req.params.id);
  if (saleIndex === -1) {
    return res.status(404).json({ message: "Facture introuvable." });
  }

  const sale = db.sales[saleIndex];
  sale.items.forEach((item) => {
    const product = db.products.find((entry) => entry.id === item.productId);
    if (product) {
      product.stock += Number(item.quantity || 0);
    }
  });

  if (sale.invoiceUrl) {
    const filePath = path.resolve(__dirname, `.${sale.invoiceUrl}`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  db.sales.splice(saleIndex, 1);
  writeDb(db);
  res.status(204).send();
});

app.get("/api/sales/export/excel", requireAuth, async (_req, res, next) => {
  try {
    const db = normalizeDb(readDb());
    const file = await exportSalesExcel(db.sales, db.settings);
    res.json(file);
  } catch (error) {
    next(error);
  }
});

async function handleDailyReport(req, res, next) {
  try {
    const db = normalizeDb(readDb());
    const report = buildDailyReport(db, req.body?.date || req.query?.date);
    const file = await createDailyReportPdf(report, db.settings);
    res.json({
      ...file,
      report
    });
  } catch (error) {
    next(error);
  }
}

app.post("/api/reports/daily", requireAuth, handleDailyReport);
app.get("/api/reports/daily", requireAuth, handleDailyReport);

app.get("/api/alerts/stock", requireAuth, (_req, res) => {
  const db = normalizeDb(readDb());
  const alerts = withSupplier(db.products, db.suppliers)
    .filter((product) => product.needsRestock)
    .map((product) => ({
      id: product.id,
      name: product.name,
      stock: product.stock,
      minStock: product.appliedMinStock,
      usesDefaultMinStock: product.usesDefaultMinStock,
      alarmSound: product.alarmSound || db.settings.defaultAlarmSound || "classic",
      supplier: product.supplier?.name || "Non assigne",
      suggestion: `Commander ${product.suggestedRestock} unite(s) pour revenir a un stock confortable.`
    }));
  res.json(alerts);
});

app.post("/api/products/:id/restock", requireAuth, requireRole("admin"), (req, res) => {
  const db = normalizeDb(readDb());
  const product = db.products.find((entry) => entry.id === req.params.id);
  if (!product) {
    return res.status(404).json({ message: "Produit introuvable." });
  }

  const quantity = Number(req.body.quantity || 0);
  const currency = req.body.currency === "CDF" ? "CDF" : "USD";
  const exchangeRate = Number(req.body.exchangeRate || db.settings.defaultExchangeRate || 2850);
  const unitCost = Number(req.body.unitCost || product.purchasePrice || 0);
  if (quantity <= 0) {
    return res.status(400).json({ message: "Quantite invalide." });
  }

  const unitCostUsd = currency === "CDF" ? unitCost / exchangeRate : unitCost;
  product.stock += quantity;
  product.purchasePrice = unitCostUsd;

  const expense = {
    id: generateId("exp"),
    createdAt: new Date().toISOString(),
    type: "restock",
    productId: product.id,
    productName: product.name,
    quantity,
    unitCost,
    totalCost: quantity * unitCost,
    totalUsd: quantity * unitCostUsd,
    totalCdf: Math.round(quantity * unitCostUsd * exchangeRate),
    currency,
    exchangeRate
  };

  db.expenses.unshift(expense);
  writeDb(db);
  res.status(201).json({ product, expense });
});

app.get("/api/settings", requireAuth, requireRole("admin"), (_req, res) => {
  const db = normalizeDb(readDb());
  res.json(db.settings);
});

app.put("/api/settings", requireAuth, requireRole("admin"), (req, res) => {
  const db = normalizeDb(readDb());
  db.settings = { ...db.settings, ...req.body };
  writeDb(db);
  res.json(db.settings);
});

app.use((error, _req, res, _next) => {
  res.status(500).json({ message: error.message || "Erreur interne." });
});

app.listen(PORT, () => {
  console.log(`Getion Stock backend running on http://localhost:${PORT}`);
});
