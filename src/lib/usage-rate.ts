import { addDays, eachDate } from "./dates";

export type UsageMode = "WORDS" | "MEASUREMENT";

export type UsageItem = {
  id: string;
  mode: UsageMode;
  amountPerContainer: number;
  unit: string;
};

export type UsageEntry = { itemId: string; date: string; containers: number };

export type UsageRate = {
  itemId: string;
  days: number;
  amount: number;
  perDay: string;
  per100Orders: string;
  per100Linked: string;
  unit: string;
};

export function usageWindow(preset: "7" | "30" | "90" | "all", today: string, loggedDates: string[]): { start: string; end: string } {
  if (preset === "all") {
    const dates = loggedDates.filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort();
    if (dates.length === 0) return { start: today, end: today };
    return { start: dates[0]!, end: dates[dates.length - 1]! };
  }
  const span = preset === "7" ? 6 : preset === "30" ? 29 : 89;
  return { start: addDays(today, -span), end: today };
}

function fixed(value: number): string {
  if (!Number.isFinite(value)) return "0.0000";
  return value.toFixed(4);
}

export function usageRates(input: {
  items: UsageItem[];
  entries: UsageEntry[];
  windowStart: string;
  windowEnd: string;
  saleDates: string[] | null;
  orderCount: number;
  linkedUnits: Record<string, number>;
}): UsageRate[] {
  const days = eachDate(input.windowStart, input.windowEnd);
  const sales = input.saleDates == null ? null : new Set(input.saleDates);
  const included = sales == null ? days : days.filter((day) => sales.has(day));
  const includedSet = new Set(included);
  return input.items.map((item) => {
    const perContainer = item.mode === "MEASUREMENT" ? item.amountPerContainer : 1;
    const unit = item.mode === "MEASUREMENT" ? item.unit : "containers";
    let amount = 0;
    for (const entry of input.entries) {
      if (entry.itemId !== item.id || !includedSet.has(entry.date)) continue;
      const containers = Number.isFinite(entry.containers) ? entry.containers : 0;
      amount += containers * perContainer;
    }
    const daysCounted = included.length;
    const perDay = daysCounted > 0 ? amount / daysCounted : 0;
    const per100Orders = input.orderCount > 0 ? (amount / input.orderCount) * 100 : null;
    const linked = input.linkedUnits[item.id] ?? 0;
    const per100Linked = linked > 0 ? (amount / linked) * 100 : null;
    return {
      itemId: item.id,
      days: daysCounted,
      amount,
      perDay: `${fixed(perDay)} ${unit}/day`,
      per100Orders: per100Orders == null ? "—" : `${fixed(per100Orders)} ${unit}/100 orders`,
      per100Linked: per100Linked == null ? "—" : `${fixed(per100Linked)} ${unit}/100 sold`,
      unit,
    };
  });
}
