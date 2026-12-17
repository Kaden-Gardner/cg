import type { RatioBasis } from "./money";
import { summarize, type MoneyOrder } from "./money";
import { prisma, dec } from "./prisma";
import type { LineSnapshot } from "./types";
import { eachDate, hourInTimeZone, hourLabel, TRUCK_TIME_ZONE, weekdayOf } from "./dates";
import type { CsvSale, SalesView } from "./sales-view";
import { formatTicket } from "./ticket";

const WEEKDAY_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function asLines(value: unknown): LineSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value as LineSnapshot[];
}

function dayLabel(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${Number(month)}/${Number(day)}`;
}

export async function loadSales(input: { start: string; end: string; basis: RatioBasis; label: string }): Promise<SalesView> {
  const [orders, expenses, settings, menu] = await Promise.all([
    prisma.order.findMany({
      where: { status: "COMPLETED", businessDate: { gte: input.start, lte: input.end } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.expense.findMany({ where: { businessDate: { gte: input.start, lte: input.end } } }),
    prisma.settings.findUnique({ where: { id: 1 } }),
    prisma.menuItem.findMany({ select: { id: true, category: true, name: true } }),
  ]);
  const categoryById = new Map(menu.map((item) => [item.id, item.category || "Other"]));
  const timeZone = settings?.timeZone || TRUCK_TIME_ZONE;
  const moneyOrders: MoneyOrder[] = orders.map((order) => {
    const lines = asLines(order.items);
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
  const report = summarize(
    moneyOrders,
    expenses.map((expense) => ({ businessDate: expense.businessDate, amountCents: expense.amountCents })),
    input.basis,
  );
  const byDate = new Map(report.days.map((day) => [day.businessDate, day]));
  const revenueByDay = eachDate(input.start, input.end).map((date) => {
    const day = byDate.get(date);
    return {
      date,
      label: dayLabel(date),
      preTaxCents: day?.grossCents ?? 0,
      taxCents: day?.taxCents ?? 0,
      orders: day?.orderCount ?? 0,
      costCents: day?.costCents ?? 0,
      netCents: day?.netCents ?? 0,
    };
  });

  const hourCounts = new Map<number, number>();
  for (const order of orders) {
    const hour = hourInTimeZone(order.createdAt, timeZone);
    hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + Math.max(1, order.orderCount));
  }
  const hourSet = new Set<number>([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  for (const hour of hourCounts.keys()) hourSet.add(hour);
  const ordersByHour = [...hourSet]
    .sort((a, b) => a - b)
    .map((hour) => ({ hour, label: hourLabel(hour), orders: hourCounts.get(hour) ?? 0 }));

  const weekdayMap = new Map<string, { orders: number; preTaxCents: number }>();
  for (const day of revenueByDay) {
    const weekday = weekdayOf(day.date);
    const bucket = weekdayMap.get(weekday) ?? { orders: 0, preTaxCents: 0 };
    bucket.orders += day.orders;
    bucket.preTaxCents += day.preTaxCents;
    weekdayMap.set(weekday, bucket);
  }
  const ordersByWeekday = WEEKDAY_ORDER.map((weekday) => ({
    weekday,
    orders: weekdayMap.get(weekday)?.orders ?? 0,
    preTaxCents: weekdayMap.get(weekday)?.preTaxCents ?? 0,
  }));

  const categoryMap = new Map<string, { preTaxCents: number; quantity: number }>();
  for (const order of orders) {
    for (const line of asLines(order.items)) {
      const category = categoryById.get(line.itemId) || "Other";
      const bucket = categoryMap.get(category) ?? { preTaxCents: 0, quantity: 0 };
      bucket.preTaxCents += line.lineCents;
      bucket.quantity += line.quantity;
      categoryMap.set(category, bucket);
    }
  }

  return {
    start: input.start,
    end: input.end,
    label: input.label,
    basis: input.basis,
    basisLabel: report.basisLabel,
    formula: report.formula,
    taxEnabled: Boolean(settings?.salesTaxEnabled),
    taxPercent: dec(settings?.salesTaxPercent),
    grossCents: report.total.grossCents,
    taxCents: report.total.taxCents,
    feeCents: report.total.feeCents,
    expenseCents: report.total.expenseCents,
    netCents: report.total.netCents,
    costCents: report.total.costCents,
    profitCents: report.total.profitCents,
    ratio: report.total.ratio,
    orderCount: report.total.orderCount,
    averageTicketCents: report.total.averageTicketCents,
    itemsSold: report.total.itemsSold,
    revenueByDay,
    ordersByHour,
    ordersByWeekday,
    topItems: report.items.slice(0, 8).map((item) => ({
      itemId: item.itemId,
      name: item.name,
      quantity: item.itemsSold,
      preTaxCents: item.grossCents,
      costCents: item.costCents,
    })),
    byCategory: [...categoryMap.entries()]
      .map(([category, bucket]) => ({ category, ...bucket }))
      .sort((a, b) => b.preTaxCents - a.preTaxCents),
  };
}

export async function salesLedger(start: string, end: string): Promise<CsvSale[]> {
  const orders = await prisma.order.findMany({
    where: { status: "COMPLETED", businessDate: { gte: start, lte: end } },
    orderBy: [{ businessDate: "asc" }, { ticketNumber: "asc" }],
  });
  return orders.map((order) => {
    const lines = asLines(order.items);
    return {
      ticket: formatTicket(order.ticketNumber),
      businessDate: order.businessDate,
      customer: order.customerCode ?? "",
      channel: order.channel,
      preTaxCents: order.grossCents,
      taxCents: order.taxCents,
      feeCents: order.feeCents,
      netCents: order.netCents,
      costCents: order.costCents,
      totalCents: order.totalCents,
      orderCount: order.orderCount,
      items: lines.map((line) => `${line.quantity}x ${line.name}`).join("; "),
    };
  });
}
