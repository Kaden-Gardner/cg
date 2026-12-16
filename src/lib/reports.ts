import type { RatioBasis } from "./money";
import { summarize, type MoneyOrder } from "./money";
import { prisma } from "./prisma";
import type { LineSnapshot } from "./types";

export async function loadReport(start: string, end: string, basis: RatioBasis) {
  const [orders, expenses] = await Promise.all([
    prisma.order.findMany({
      where: { status: "COMPLETED", businessDate: { gte: start, lte: end } },
      orderBy: { businessDate: "asc" },
    }),
    prisma.expense.findMany({ where: { businessDate: { gte: start, lte: end } } }),
  ]);
  const moneyOrders: MoneyOrder[] = orders.map((order) => {
    const lines = (Array.isArray(order.items) ? order.items : []) as LineSnapshot[];
    return {
      businessDate: order.businessDate,
      channel: order.channel,
      grossCents: order.grossCents,
      taxCents: order.taxCents,
      feeCents: order.feeCents,
      costCents: order.costCents,
      orderCount: order.orderCount,
      lines: lines.map((line) => ({
        itemId: line.itemId,
        name: line.name,
        quantity: line.quantity,
        grossCents: line.lineCents,
        costCents: line.costCents,
      })),
    };
  });
  return summarize(
    moneyOrders,
    expenses.map((expense) => ({ businessDate: expense.businessDate, amountCents: expense.amountCents })),
    basis,
  );
}
