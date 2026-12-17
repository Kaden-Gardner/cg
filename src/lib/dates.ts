export const TRUCK_TIME_ZONE = "America/Denver";

export function businessDate(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function monthBounds(month: string): { start: string; end: string } | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [year, mon] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  return ISO_DATE.test(value);
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function eachDate(start: string, end: string): string[] {
  if (!isIsoDate(start) || !isIsoDate(end) || start > end) return [];
  const dates: string[] = [];
  let cursor = start;
  while (cursor <= end && dates.length < 400) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

export type RangePreset = "today" | "week" | "month";

export function rangeFor(preset: RangePreset, timeZone: string, now = new Date()): { start: string; end: string; label: string } {
  const today = businessDate(timeZone, now);
  if (preset === "today") return { start: today, end: today, label: "Today" };
  if (preset === "week") return { start: addDays(today, -6), end: today, label: "Last 7 days" };
  const bounds = monthBounds(today.slice(0, 7));
  return { start: bounds?.start ?? today, end: bounds?.end ?? today, label: "This month" };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function weekdayOf(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] ?? "";
}

export function hourInTimeZone(date: Date, timeZone: string): number {
  const part = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).formatToParts(date);
  const value = Number(part.find((item) => item.type === "hour")?.value);
  if (!Number.isFinite(value)) return 0;
  return value % 24;
}

export function hourLabel(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24;
  const clock = wrapped % 12 || 12;
  return `${clock}${wrapped < 12 ? "a" : "p"}`;
}
