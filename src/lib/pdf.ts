import { readFile } from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import { channelLabel } from "./channels";
import { money } from "./format";
import { formatMargin, formatRatio, type MoneyReport } from "./money";

type Usage = { businessDate: string; name: string; unit: string; usedQty: number; wasteQty: number };

export async function renderReportPdf(report: MoneyReport, title: string, usage: Usage[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 48 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));
  try {
    const logo = await readFile(path.join(process.cwd(), "public/logo.png"));
    doc.image(logo, 48, 36, { width: 150 });
    doc.y = 150;
  } catch {
    doc.fontSize(18).text("Captain G's");
  }
  doc.fillColor("#0f2544").fontSize(20).text(title, { align: "left" });
  doc.moveDown(0.3);
  doc.fillColor("#5a6b80").fontSize(10).text(report.basisLabel);
  doc.text(report.formula);
  doc.moveDown(0.6);
  doc.fillColor("#0f2544").fontSize(28).text(formatRatio(report.total.revenueCents, report.total.costCents));
  doc.fontSize(11).fillColor("#1c2b3e");
  doc.text(`Pre-tax sales ${money(report.total.grossCents)}    Sales tax ${money(report.total.taxCents)}    Fees ${money(report.total.feeCents)}`);
  doc.text(`Other expenses ${money(report.total.expenseCents)}    Net revenue ${money(report.total.netCents)}`);
  doc.text(`Ingredient cost ${money(report.total.costCents)}    Profit ${money(report.total.profitCents)}    Margin ${formatMargin(report.total.revenueCents, report.total.costCents)}`);
  doc.text(`Orders ${report.total.orderCount}    Average ticket ${report.total.averageTicketCents == null ? "—" : money(report.total.averageTicketCents)}    Items sold ${report.total.itemsSold}`);
  doc.moveDown(0.8);
  doc.fontSize(14).fillColor("#0f2544").text("By day");
  doc.moveDown(0.3);
  doc.fontSize(9).fillColor("#1c2b3e");
  for (const day of report.days) {
    doc.text(
      `${day.businessDate}   sales ${money(day.grossCents)}   items ${day.itemsSold}   net ${money(day.netCents)}   cost ${money(day.costCents)}   profit ${money(day.profitCents)}   ${formatRatio(day.revenueCents, day.costCents)}   margin ${formatMargin(day.revenueCents, day.costCents)}`,
    );
  }
  if (report.days.length === 0) doc.text("No completed sales in this period.");
  doc.moveDown(0.8);
  doc.fontSize(14).fillColor("#0f2544").text("Fees by channel");
  doc.moveDown(0.3);
  doc.fontSize(9).fillColor("#1c2b3e");
  for (const channel of report.channels) {
    doc.text(
      `${channelLabel(channel.channel)}   gross ${money(channel.grossCents)}   tax ${money(channel.taxCents)}   fees ${money(channel.feeCents)}   net ${money(channel.netCents)}`,
    );
  }
  doc.moveDown(0.8);
  doc.fontSize(14).fillColor("#0f2544").text("By item");
  doc.moveDown(0.3);
  doc.fontSize(9).fillColor("#1c2b3e");
  for (const item of report.items) {
    doc.text(
      `${item.name}   sold ${item.itemsSold}   sales ${money(item.grossCents)}   cost ${money(item.costCents)}   ${formatRatio(item.revenueCents, item.costCents)}`,
    );
  }
  doc.moveDown(0.8);
  doc.fontSize(14).fillColor("#0f2544").text("Inventory usage");
  doc.moveDown(0.3);
  doc.fontSize(9).fillColor("#1c2b3e");
  if (usage.length === 0) doc.text("No stock was used or wasted in this period.");
  for (const row of usage) {
    doc.text(`${row.businessDate}   ${row.name}   used ${roundQty(row.usedQty)} ${row.unit}   waste ${roundQty(row.wasteQty)} ${row.unit}`);
  }
  doc.end();
  return done;
}

function roundQty(value: number) {
  return Math.round(value * 1000) / 1000;
}
