export type ChannelFeeRate = {
  commissionPercent: number;
  flatFeeCents: number;
  processingPercent: number;
  processingFlatCents: number;
};

export type RatioBasis = "net" | "gross";

export type MoneyLine = {
  itemId: string;
  name: string;
  quantity: number;
  grossCents: number;
  costCents: number;
};

export type MoneyOrder = {
  businessDate: string;
  channel: string;
  grossCents: number;
  taxCents: number;
  feeCents: number;
  costCents: number;
  /** How many tickets this row represents. Delivery logs can be more than one. */
  orderCount?: number;
  lines: MoneyLine[];
};

export type MoneyExpense = {
  businessDate: string;
  amountCents: number;
};

export type Metric = {
  grossCents: number;
  taxCents: number;
  feeCents: number;
  expenseCents: number;
  netCents: number;
  costCents: number;
  revenueCents: number;
  profitCents: number;
  ratio: number | null;
  marginPercent: number | null;
  itemsSold: number;
  orderCount: number;
  /** Pre-tax sales divided by order count. Null when nothing was sold. */
  averageTicketCents: number | null;
};

export function taxCents(grossCents: number, taxPercent: number): number {
  return Math.round((grossCents * taxPercent) / 100);
}

export function channelFeeCents(grossCents: number, orderCount: number, rate: ChannelFeeRate): number {
  const commission = Math.round((grossCents * rate.commissionPercent) / 100);
  const processing = Math.round((grossCents * rate.processingPercent) / 100);
  const flats = (rate.flatFeeCents + rate.processingFlatCents) * Math.max(0, orderCount);
  return commission + processing + flats;
}

export function orderNetCents(grossCents: number, tax: number, fees: number): number {
  return grossCents - tax - fees;
}

export function unitCostFromPack(packPriceCents: number, packSize: number): number {
  if (!(packSize > 0)) throw new Error("Pack size must be greater than zero.");
  return packPriceCents / packSize;
}

export function recipeCostCents(uses: { quantity: number; unitCostCents: number }[]): number {
  const raw = uses.reduce((sum, use) => sum + use.quantity * use.unitCostCents, 0);
  return Math.round(raw);
}

export function profitRatio(revenueCents: number, costCents: number): number | null {
  if (!(costCents > 0)) return null;
  return revenueCents / costCents;
}

export function marginPercent(revenueCents: number, costCents: number): number | null {
  if (revenueCents === 0) return null;
  return ((revenueCents - costCents) / revenueCents) * 100;
}

export function formatRatio(revenueCents: number, costCents: number): string {
  const ratio = profitRatio(revenueCents, costCents);
  if (ratio == null) return "—";
  const two = ratio.toFixed(2);
  const text = two.endsWith("0") ? ratio.toFixed(1) : two;
  return `${text}×`;
}

export function formatMargin(revenueCents: number, costCents: number): string {
  const margin = marginPercent(revenueCents, costCents);
  if (margin == null) return "—";
  return `${margin.toFixed(1)}%`;
}

function emptyMetric(): Metric {
  return {
    grossCents: 0,
    taxCents: 0,
    feeCents: 0,
    expenseCents: 0,
    netCents: 0,
    costCents: 0,
    revenueCents: 0,
    profitCents: 0,
    ratio: null,
    marginPercent: null,
    itemsSold: 0,
    orderCount: 0,
    averageTicketCents: null,
  };
}

function finishMetric(
  partial: Omit<Metric, "revenueCents" | "profitCents" | "ratio" | "marginPercent" | "averageTicketCents">,
  basis: RatioBasis,
): Metric {
  const revenueCents = basis === "net" ? partial.netCents : partial.grossCents;
  return {
    ...partial,
    revenueCents,
    profitCents: revenueCents - partial.costCents,
    ratio: profitRatio(revenueCents, partial.costCents),
    marginPercent: marginPercent(revenueCents, partial.costCents),
    averageTicketCents: partial.orderCount > 0 ? Math.round(partial.grossCents / partial.orderCount) : null,
  };
}

function countedOrders(order: MoneyOrder): number {
  return Math.max(1, order.orderCount ?? 1);
}

export type DayReport = Metric & { businessDate: string };
export type ChannelReport = {
  channel: string;
  grossCents: number;
  taxCents: number;
  feeCents: number;
  netCents: number;
  costCents: number;
  orders: number;
};
export type ItemReport = Metric & { itemId: string; name: string };

export type MoneyReport = {
  basis: RatioBasis;
  basisLabel: string;
  formula: string;
  total: Metric;
  days: DayReport[];
  channels: ChannelReport[];
  items: ItemReport[];
};

export function basisLabel(basis: RatioBasis): string {
  return basis === "net" ? "Profit ratio (net revenue ÷ cost)" : "Profit ratio (gross sales ÷ cost)";
}

export function summarize(orders: MoneyOrder[], expenses: MoneyExpense[], basis: RatioBasis): MoneyReport {
  const expenseByDay = new Map<string, number>();
  for (const expense of expenses) {
    expenseByDay.set(expense.businessDate, (expenseByDay.get(expense.businessDate) ?? 0) + expense.amountCents);
  }

  const dayMap = new Map<string, { gross: number; tax: number; fee: number; cost: number; items: number; orders: number }>();
  const channelMap = new Map<string, ChannelReport>();
  const itemMap = new Map<string, { name: string; gross: number; cost: number; quantity: number }>();

  for (const order of orders) {
    const day = dayMap.get(order.businessDate) ?? { gross: 0, tax: 0, fee: 0, cost: 0, items: 0, orders: 0 };
    day.gross += order.grossCents;
    day.tax += order.taxCents;
    day.fee += order.feeCents;
    day.cost += order.costCents;
    day.items += order.lines.reduce((sum, line) => sum + line.quantity, 0);
    day.orders += countedOrders(order);
    dayMap.set(order.businessDate, day);

    const channel = channelMap.get(order.channel) ?? {
      channel: order.channel,
      grossCents: 0,
      taxCents: 0,
      feeCents: 0,
      netCents: 0,
      costCents: 0,
      orders: 0,
    };
    channel.grossCents += order.grossCents;
    channel.taxCents += order.taxCents;
    channel.feeCents += order.feeCents;
    channel.costCents += order.costCents;
    channel.orders += countedOrders(order);
    channel.netCents = channel.grossCents - channel.taxCents - channel.feeCents;
    channelMap.set(order.channel, channel);

    for (const line of order.lines) {
      const item = itemMap.get(line.itemId) ?? { name: line.name, gross: 0, cost: 0, quantity: 0 };
      item.gross += line.grossCents;
      item.cost += line.costCents;
      item.quantity += line.quantity;
      itemMap.set(line.itemId, item);
    }
  }

  const days: DayReport[] = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([businessDate, day]) => {
      const expenseCents = expenseByDay.get(businessDate) ?? 0;
      return {
        businessDate,
        ...finishMetric(
          {
            grossCents: day.gross,
            taxCents: day.tax,
            feeCents: day.fee,
            expenseCents,
            netCents: day.gross - day.tax - day.fee - expenseCents,
            costCents: day.cost,
            itemsSold: day.items,
            orderCount: day.orders,
          },
          basis,
        ),
      };
    });

  for (const [businessDate, amount] of expenseByDay) {
    if (!dayMap.has(businessDate)) {
      days.push({
        businessDate,
        ...finishMetric(
          {
            grossCents: 0,
            taxCents: 0,
            feeCents: 0,
            expenseCents: amount,
            netCents: -amount,
            costCents: 0,
            itemsSold: 0,
            orderCount: 0,
          },
          basis,
        ),
      });
    }
  }
  days.sort((a, b) => a.businessDate.localeCompare(b.businessDate));

  const totalGross = days.reduce((sum, day) => sum + day.grossCents, 0);
  const totalTax = days.reduce((sum, day) => sum + day.taxCents, 0);
  const totalFee = days.reduce((sum, day) => sum + day.feeCents, 0);
  const totalExpense = days.reduce((sum, day) => sum + day.expenseCents, 0);
  const totalCost = days.reduce((sum, day) => sum + day.costCents, 0);
  const totalItems = days.reduce((sum, day) => sum + day.itemsSold, 0);
  const totalOrders = days.reduce((sum, day) => sum + day.orderCount, 0);
  const total = finishMetric(
    {
      grossCents: totalGross,
      taxCents: totalTax,
      feeCents: totalFee,
      expenseCents: totalExpense,
      netCents: totalGross - totalTax - totalFee - totalExpense,
      costCents: totalCost,
      itemsSold: totalItems,
      orderCount: totalOrders,
    },
    basis,
  );

  const items: ItemReport[] = [...itemMap.entries()]
    .map(([itemId, item]) => {
      const share = totalGross > 0 ? item.gross / totalGross : 0;
      const taxShare = Math.round(totalTax * share);
      const feeShare = Math.round(totalFee * share);
      const expenseShare = Math.round(totalExpense * share);
      return {
        itemId,
        name: item.name,
        ...finishMetric(
          {
            grossCents: item.gross,
            taxCents: taxShare,
            feeCents: feeShare,
            expenseCents: expenseShare,
            netCents: item.gross - taxShare - feeShare - expenseShare,
            costCents: item.cost,
            itemsSold: item.quantity,
            orderCount: 0,
          },
          basis,
        ),
      };
    })
    .sort((a, b) => b.grossCents - a.grossCents);

  return {
    basis,
    basisLabel: basisLabel(basis),
    formula:
      basis === "net"
        ? "Net revenue = gross sales − sales tax − channel fees − other expenses. Profit ratio = net revenue ÷ ingredient cost."
        : "This view uses gross menu sales before tax and fees. Profit ratio = gross sales ÷ ingredient cost.",
    total,
    days,
    channels: [...channelMap.values()].sort((a, b) => b.grossCents - a.grossCents),
    items,
  };
}
