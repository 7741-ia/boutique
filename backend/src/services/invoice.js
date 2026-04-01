import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { getExportsDir, getPublicFileUrl } from "./store.js";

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
  doc.moveDown();
  const moneyLabel = sale.currency === "CDF" ? "FC" : "USD";
  const startX = 40;
  const rowTop = doc.y + 8;
  const col1 = startX;
  const col2 = 290;
  const col3 = 380;
  const col4 = 470;

  doc.roundedRect(startX, rowTop, 520, 24, 6).fill("#EAF2FF");
  doc.fillColor("#123B7A").fontSize(11);
  doc.text("Produit", col1 + 8, rowTop + 7);
  doc.text("Quantite", col2 + 8, rowTop + 7);
  doc.text("Prix", col3 + 8, rowTop + 7);
  doc.text("Total", col4 + 8, rowTop + 7);

  let currentY = rowTop + 30;
  sale.items.forEach((item) => {
    const lineTotal = item.quantity * (item.unitPriceDisplay ?? item.unitPrice);
    doc.roundedRect(startX, currentY - 2, 520, 24, 4).strokeColor("#D7E4FF").stroke();
    doc.fillColor("#1F3552").fontSize(10);
    doc.text(item.name, col1 + 8, currentY + 5, { width: 190 });
    doc.text(String(item.quantity), col2 + 8, currentY + 5, { width: 60 });
    doc.text(`${item.unitPriceDisplay ?? item.unitPrice} ${moneyLabel}`, col3 + 8, currentY + 5, { width: 70 });
    doc.text(`${lineTotal} ${moneyLabel}`, col4 + 8, currentY + 5, { width: 80 });
    currentY += 30;
  });

  doc.y = currentY + 10;

  doc.moveDown();
  doc.fontSize(14).text(`Total: ${sale.total} ${sale.currency === "CDF" ? "FC" : "USD"}`, { align: "right" });
  doc.fontSize(11).text(`Equivalent USD: ${sale.totalUsd ?? sale.total} USD`, { align: "right" });
  doc.text(`Equivalent FC: ${sale.totalCdf ?? Math.round((sale.totalUsd ?? sale.total) * (sale.exchangeRate || settings.defaultExchangeRate || 2850))} FC`, { align: "right" });
  doc.moveDown(2);
  doc.fontSize(11).text(`Signature du vendeur: ${sale.sellerSignature || sale.sellerName || "...................."}`);
  doc.text("Cachet boutique: Best Power");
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
