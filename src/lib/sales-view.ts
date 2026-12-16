export type SalesPoint = {
  date: string;
  label: string;
  preTaxCents: number;
  taxCents: number;
  orders: number;
  costCents: number;
  netCents: number;
};

export type HourPoint = { hour: number; label: string; orders: number };
export type WeekdayPoint = { weekday: string; orders: number; preTaxCents: number };
export type CategoryPoint = { category: string; preTaxCents: number; quantity: number };
export type ItemPoint = { itemId: string; name: string; quantity: number; preTaxCents: number; costCents: number };

export type SalesView = {
  start: string;
  end: string;
  label: string;
  basis: "net" | "gross";
  basisLabel: string;
  formula: string;
  taxEnabled: boolean;
  taxPercent: number;
  grossCents: number;
  taxCents: number;
  feeCents: number;
  expenseCents: number;
  netCents: number;
  costCents: number;
  profitCents: number;
  ratio: number | null;
  orderCount: number;
  averageTicketCents: number | null;
  itemsSold: number;
  revenueByDay: SalesPoint[];
  ordersByHour: HourPoint[];
  ordersByWeekday: WeekdayPoint[];
  topItems: ItemPoint[];
  byCategory: CategoryPoint[];
};

export type CsvSale = {
  ticket: string;
  businessDate: string;
  customer: string;
  channel: string;
  preTaxCents: number;
  taxCents: number;
  feeCents: number;
  netCents: number;
  costCents: number;
  totalCents: number;
  orderCount: number;
  items: string;
};

function cell(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function dollars(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function salesCsv(rows: CsvSale[]): string {
  const header = [
    "ticket",
    "business_date",
    "customer",
    "channel",
    "order_count",
    "pre_tax",
    "sales_tax",
    "fees",
    "net",
    "ingredient_cost",
    "total",
    "items",
  ];
  const lines = rows.map((row) =>
    [
      row.ticket,
      row.businessDate,
      row.customer,
      row.channel,
      row.orderCount,
      dollars(row.preTaxCents),
      dollars(row.taxCents),
      dollars(row.feeCents),
      dollars(row.netCents),
      dollars(row.costCents),
      dollars(row.totalCents),
      row.items,
    ].map(cell),
  );
  return [header.join(","), ...lines.map((line) => line.join(","))].join("\n");
}
