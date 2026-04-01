import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { getExportsDir, getPublicFileUrl } from "./store.js";

function formatNumber(value, fractionDigits) {
  const amount = Number(value || 0);
  const fixed = amount.toFixed(fractionDigits);
  const [integerPart, decimalPart] = fixed.split(".");
  const sign = integerPart.startsWith("-") ? "-" : "";
  const rawInteger = sign ? integerPart.slice(1) : integerPart;
  const groupedInteger = rawInteger.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return decimalPart ? `${sign}${groupedInteger}.${decimalPart}` : `${sign}${groupedInteger}`;
}

function formatMoney(value, currency = "USD") {
  const amount = Number(value || 0);
  const fractionDigits = currency === "CDF" ? 0 : Number.isInteger(amount) ? 0 : 2;
  return `${formatNumber(amount, fractionDigits)} ${currency === "CDF" ? "FC" : "USD"}`;
}

function ensureTableSpace(doc, requiredHeight) {
  const remainingSpace = doc.page.height - doc.page.margins.bottom - doc.y;
  if (remainingSpace < requiredHeight) {
    doc.addPage();
  }
}

function drawTableRow(doc, options) {
  const {
    x,
    y,
    widths,
    values,
    height = 26,
    fillColor = null,
    textColor = "#1F3552",
    fontSize = 10,
    bold = false
  } = options;

  let currentX = x;
  if (fillColor) {
    doc.save();
    doc.roundedRect(x, y, widths.reduce((sum, width) => sum + width, 0), height, 6).fill(fillColor);
    doc.restore();
  } else {
    doc.roundedRect(x, y, widths.reduce((sum, width) => sum + width, 0), height, 6).strokeColor("#D7E4FF").stroke();
  }

  doc.fillColor(textColor).fontSize(fontSize).font(bold ? "Helvetica-Bold" : "Helvetica");

  values.forEach((value, index) => {
    doc.text(String(value), currentX + 8, y + 8, {
      width: widths[index] - 16,
      align: index > 0 ? "center" : "left"
    });
    currentX += widths[index];
  });
}

function drawMetricCard(doc, options) {
  const { x, y, width, height, fillColor, accentColor, label, usdValue, cdfValue } = options;
  doc.save();
  doc.roundedRect(x, y, width, height, 18).fill(fillColor);
  doc.roundedRect(x, y, 6, height, 18).fill(accentColor);
  doc.restore();

  doc.fillColor("#5B6B83").font("Helvetica").fontSize(9).text(label.toUpperCase(), x + 18, y + 14, { width: width - 30 });
  doc.fillColor("#17324D").font("Helvetica-Bold").fontSize(14).text(usdValue, x + 18, y + 32, { width: width - 30 });
  doc.fillColor("#6A7890").font("Helvetica").fontSize(10).text(cdfValue, x + 18, y + 52, { width: width - 30 });
}

export async function createInvoicePdf(sale, settings) {
  const exportsDir = getExportsDir();
  const fileName = `${sale.invoiceNumber}.pdf`;
  const fullPath = path.join(exportsDir, fileName);
  const doc = new PDFDocument({ margin: 40 });
  const stream = fs.createWriteStream(fullPath);
  doc.pipe(stream);

  doc.fontSize(22).fillColor("#0f5bd7").text(settings.storeName || "Best Power", { align: "center" });
  doc.fillColor("#1f3552").fontSize(10).text("Facture de vente", { align: "center" });
  doc.moveDown();
  doc.fontSize(12).text(`Facture: ${sale.invoiceNumber}`);
  doc.text(`Date: ${new Date(sale.createdAt).toLocaleString("fr-FR")}`);
  doc.text(`Nom de la personne: ${sale.customerName || "Client comptoir"}`);
  doc.text(`Vendeur: ${sale.sellerSignature || sale.sellerName || "Vendeur"}`);
  doc.text(`Mode de paiement: ${sale.paymentMethod}`);
  doc.text(`Devise: ${sale.currency === "CDF" ? "Franc congolais (FC)" : "Dollar americain (USD)"}`);
  doc.text(`Taux utilise: 1 USD = ${sale.exchangeRate || settings.defaultExchangeRate || 2850} FC`);
  doc.moveDown(1.2);

  const tableX = 40;
  const widths = [228, 72, 100, 120];
  drawTableRow(doc, {
    x: tableX,
    y: doc.y,
    widths,
    values: ["Produit", "Quantite", "Prix unitaire", "Montant"],
    height: 28,
    fillColor: "#EAF2FF",
    textColor: "#123B7A",
    fontSize: 11,
    bold: true
  });

  doc.y += 36;
  sale.items.forEach((item) => {
    ensureTableSpace(doc, 34);
    const lineTotal = item.quantity * (item.unitPriceDisplay ?? item.unitPrice);
    drawTableRow(doc, {
      x: tableX,
      y: doc.y,
      widths,
      values: [
        item.name,
        item.quantity,
        formatMoney(item.unitPriceDisplay ?? item.unitPrice, sale.currency),
        formatMoney(lineTotal, sale.currency)
      ],
      height: 28
    });
    doc.y += 36;
  });

  ensureTableSpace(doc, 120);
  const summaryY = doc.y + 4;
  doc.roundedRect(326, summaryY, 234, 86, 14).fill("#F6F9FF");
  doc.fillColor("#17324D").font("Helvetica-Bold").fontSize(11).text("Resume de paiement", 342, summaryY + 12);
  doc.font("Helvetica").fontSize(10);
  doc.text(`Total facture: ${formatMoney(sale.total, sale.currency)}`, 342, summaryY + 34);
  doc.text(`Equivalent USD: ${formatMoney(sale.totalUsd ?? sale.total, "USD")}`, 342, summaryY + 50);
  doc.text(
    `Equivalent FC: ${formatMoney(sale.totalCdf ?? Math.round((sale.totalUsd ?? sale.total) * (sale.exchangeRate || settings.defaultExchangeRate || 2850)), "CDF")}`,
    342,
    summaryY + 66
  );

  doc.y = summaryY + 110;
  doc.fontSize(11).text(`Signature du vendeur: ${sale.sellerSignature || sale.sellerName || "...................."}`);
  doc.text("Cachet boutique: Best Power");
  doc.end();

  await new Promise((resolve) => stream.on("finish", resolve));
  return { fileName, url: getPublicFileUrl(fileName) };
}

export async function createDailyReportPdf(report, settings) {
  const exportsDir = getExportsDir();
  const safeDate = String(report.reportDate || new Date().toISOString().slice(0, 10)).replace(/-/g, "");
  const fileName = `rapport-journalier-${safeDate}.pdf`;
  const fullPath = path.join(exportsDir, fileName);
  const doc = new PDFDocument({ margin: 40 });
  const stream = fs.createWriteStream(fullPath);
  doc.pipe(stream);

  doc.save();
  doc.roundedRect(40, 36, 515, 110, 24).fill("#0F172A");
  doc.restore();
  doc.save();
  doc.circle(495, 78, 56).fillOpacity(0.08).fill("#60A5FA");
  doc.circle(530, 112, 36).fillOpacity(0.1).fill("#34D399");
  doc.restore();

  doc.fillColor("#93C5FD").font("Helvetica-Bold").fontSize(10).text("RAPPORT JOURNALIER", 62, 56);
  doc.fillColor("#FFFFFF").fontSize(24).text(settings.storeName || "Best Power", 62, 74);
  doc.fillColor("#CBD5E1").font("Helvetica").fontSize(11).text("Synthese professionnelle des ventes et sorties de caisse", 62, 102);
  doc.fillColor("#E2E8F0").font("Helvetica-Bold").fontSize(10).text(`Date: ${report.reportDate}`, 400, 58, { align: "right", width: 130 });
  doc.fillColor("#E2E8F0").font("Helvetica").fontSize(10).text(`Ventes: ${report.salesCount}`, 400, 78, { align: "right", width: 130 });
  doc.text(`Articles: ${report.itemsSold}`, 400, 96, { align: "right", width: 130 });

  const metricY = 170;
  const metricWidth = 160;
  drawMetricCard(doc, {
    x: 40,
    y: metricY,
    width: metricWidth,
    height: 82,
    fillColor: "#EEF6FF",
    accentColor: "#2563EB",
    label: "Entrees du jour",
    usdValue: formatMoney(report.revenueUsd, "USD"),
    cdfValue: formatMoney(report.revenueCdf, "CDF")
  });
  drawMetricCard(doc, {
    x: 218,
    y: metricY,
    width: metricWidth,
    height: 82,
    fillColor: "#FFF4EC",
    accentColor: "#F97316",
    label: "Sorties du jour",
    usdValue: formatMoney(report.expensesUsd, "USD"),
    cdfValue: formatMoney(report.expensesCdf, "CDF")
  });
  drawMetricCard(doc, {
    x: 396,
    y: metricY,
    width: metricWidth,
    height: 82,
    fillColor: report.netUsd >= 0 ? "#ECFDF3" : "#FEF2F2",
    accentColor: report.netUsd >= 0 ? "#10B981" : "#DC2626",
    label: "Solde du jour",
    usdValue: formatMoney(report.netUsd, "USD"),
    cdfValue: formatMoney(report.netCdf, "CDF")
  });

  doc.fillColor("#17324D").font("Helvetica-Bold").fontSize(14).text("Ventes de la journee", 40, 282);
  doc.fillColor("#6B7A90").font("Helvetica").fontSize(10).text("Liste chronologique des factures emises au cours de la journee.", 40, 302);

  const salesWidths = [148, 96, 108, 163];
  drawTableRow(doc, {
    x: 40,
    y: 330,
    widths: salesWidths,
    values: ["Facture", "Heure", "Total", "Client"],
    height: 30,
    fillColor: "#E8F0FF",
    textColor: "#1D4ED8",
    fontSize: 11,
    bold: true
  });
  doc.y = 368;

  if (!report.sales.length) {
    drawTableRow(doc, {
      x: 40,
      y: doc.y,
      widths: salesWidths,
      values: ["Aucune vente", "-", "-", "-"],
      height: 28,
      fillColor: "#F8FAFC"
    });
    doc.y += 36;
  } else {
    report.sales.forEach((sale, index) => {
      ensureTableSpace(doc, 34);
      drawTableRow(doc, {
        x: 40,
        y: doc.y,
        widths: salesWidths,
        values: [
          sale.invoiceNumber,
          new Date(sale.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
          formatMoney(sale.total, sale.currency),
          sale.customerName || "Client comptoir"
        ],
        height: 28,
        fillColor: index % 2 === 0 ? "#FFFFFF" : "#F8FBFF"
      });
      doc.y += 36;
    });
  }

  doc.y += 14;
  ensureTableSpace(doc, 120);
  doc.fillColor("#17324D").font("Helvetica-Bold").fontSize(14).text("Sorties et reapprovisionnements", 40, doc.y);
  doc.fillColor("#6B7A90").font("Helvetica").fontSize(10).text("Depenses de la journee enregistrees dans la caisse.", 40, doc.y + 20);
  doc.y += 48;

  const expenseWidths = [170, 78, 120, 147];
  drawTableRow(doc, {
    x: 40,
    y: doc.y,
    widths: expenseWidths,
    values: ["Sortie", "Quantite", "Montant", "Note"],
    height: 30,
    fillColor: "#FFF4EC",
    textColor: "#C2410C",
    fontSize: 11,
    bold: true
  });
  doc.y += 36;

  if (!report.expenses.length) {
    drawTableRow(doc, {
      x: 40,
      y: doc.y,
      widths: expenseWidths,
      values: ["Aucune sortie", "-", "-", "-"],
      height: 28,
      fillColor: "#F8FAFC"
    });
    doc.y += 36;
  } else {
    report.expenses.forEach((expense, index) => {
      ensureTableSpace(doc, 34);
      drawTableRow(doc, {
        x: 40,
        y: doc.y,
        widths: expenseWidths,
        values: [
          expense.productName || expense.type,
          expense.quantity || "-",
          formatMoney(expense.totalCost, expense.currency),
          expense.note || "-"
        ],
        height: 28,
        fillColor: index % 2 === 0 ? "#FFFFFF" : "#FFF9F5"
      });
      doc.y += 36;
    });
  }

  doc.y += 18;
  ensureTableSpace(doc, 80);
  doc.save();
  doc.roundedRect(40, doc.y, 515, 52, 16).fill("#F8FAFC");
  doc.restore();
  doc.fillColor("#17324D").font("Helvetica-Bold").fontSize(11).text("Cloture de journee", 58, doc.y + 14);
  doc.fillColor("#64748B").font("Helvetica").fontSize(10).text("Rapport genere automatiquement depuis Getion Stock pour archivage et controle interne.", 58, doc.y + 30);
  doc.end();

  await new Promise((resolve) => stream.on("finish", resolve));
  return { fileName, url: getPublicFileUrl(fileName) };
}

export async function exportSalesExcel(sales, settings) {
  const exportsDir = getExportsDir();
  const fileName = `ventes-${Date.now()}.xlsx`;
  const fullPath = path.join(exportsDir, fileName);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Ventes");

  sheet.columns = [
    { header: "Facture", key: "invoiceNumber", width: 24 },
    { header: "Date", key: "createdAt", width: 22 },
    { header: "Total", key: "total", width: 12 },
    { header: "Paiement", key: "paymentMethod", width: 14 },
    { header: "Articles", key: "itemsCount", width: 12 }
  ];

  sales.forEach((sale) => {
    sheet.addRow({
      invoiceNumber: sale.invoiceNumber,
      createdAt: new Date(sale.createdAt).toLocaleString("fr-FR"),
      total: `${sale.total} ${sale.currency === "CDF" ? "FC" : "USD"}`,
      paymentMethod: sale.paymentMethod,
      itemsCount: sale.items.reduce((sum, item) => sum + item.quantity, 0)
    });
  });

  await workbook.xlsx.writeFile(fullPath);
  return { fileName, url: getPublicFileUrl(fileName) };
}
