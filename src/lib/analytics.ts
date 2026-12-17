import { addDays, hourInTimeZone, weekdayOf } from "./dates";
import { TRAILER_CODE } from "./trailer";
import { TRUCK_TIME_ZONE } from "./dates";

export type TicketFact = {
  businessDate: string;
  createdAt: string;
  channel: string;
  guest: boolean;
  customerKey: string | null;
  customerCode: string | null;
  orderCount: number;
};

export type ChannelCounts = {
  doordash: number;
  grubhub: number;
  otherDelivery: number;
  delivery: number;
  guests: number;
  registered: number;
  trailer: number;
  untagged: number;
};

export type VisitBuckets = { once: number; twice: number; regular: number; customers: number };

export type HolidayKind = "holiday" | "eve" | null;

export type HolidayInfo = { name: string; kind: HolidayKind };

export type Forecast = {
  ready: boolean;
  date: string;
  weekday: string;
  total: number | null;
  returning: number | null;
  badge: string | null;
  note: string;
};

export type RushHour = { hour: number; label: string; count: number; rush: boolean };

export type RushTimeline = {
  ready: boolean;
  openLabel: string;
  closeLabel: string;
  hours: RushHour[];
  peakLabel: string;
  nowHour: number | null;
  note: string;
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const shift = (weekday - first.getUTCDay() + 7) % 7;
  return iso(year, month, 1 + shift + (n - 1) * 7);
}

function lastWeekday(year: number, month: number, weekday: number): string {
  const last = new Date(Date.UTC(year, month, 0));
  const shift = (last.getUTCDay() - weekday + 7) % 7;
  return iso(year, month, last.getUTCDate() - shift);
}

export function holidayOn(date: string): HolidayInfo {
  const [year, month, day] = date.split("-").map(Number);
  const holidays: Record<string, string> = {
    [iso(year, 1, 1)]: "New Year's Day",
    [nthWeekday(year, 1, 1, 3)]: "Martin Luther King Jr. Day",
    [nthWeekday(year, 2, 1, 3)]: "Presidents Day",
    [lastWeekday(year, 5, 1)]: "Memorial Day",
    [iso(year, 6, 19)]: "Juneteenth",
    [iso(year, 7, 4)]: "Independence Day",
    [iso(year, 7, 24)]: "Pioneer Day",
    [nthWeekday(year, 9, 1, 1)]: "Labor Day",
    [nthWeekday(year, 11, 4, 4)]: "Thanksgiving",
    [iso(year, 12, 25)]: "Christmas Day",
  };
  const eves: Record<string, string> = {
    [iso(year, 7, 3)]: "Independence Day",
    [iso(year, 7, 23)]: "Pioneer Day",
    [iso(year, 12, 24)]: "Christmas",
    [iso(year, 12, 31)]: "New Year's Day",
  };
  if (holidays[date]) return { name: holidays[date], kind: "holiday" };
  if (month === 6 && day === 19) return { name: "Juneteenth", kind: "holiday" };
  if (eves[date]) return { name: eves[date], kind: "eve" };
  return { name: "", kind: null };
}

function ticketsOf(fact: TicketFact): number {
  return fact.channel === "TRUCK" ? 1 : Math.max(1, fact.orderCount || 1);
}

export function channelCounts(facts: TicketFact[]): ChannelCounts {
  const counts: ChannelCounts = {
    doordash: 0, grubhub: 0, otherDelivery: 0, delivery: 0, guests: 0, registered: 0, trailer: 0, untagged: 0,
  };
  for (const fact of facts) {
    const count = ticketsOf(fact);
    if (fact.channel === "DOORDASH") {
      counts.doordash += count;
      counts.delivery += count;
    } else if (fact.channel === "GRUBHUB") {
      counts.grubhub += count;
      counts.delivery += count;
    } else if (fact.channel !== "TRUCK") {
      counts.otherDelivery += count;
      counts.delivery += count;
    } else if (fact.customerCode === TRAILER_CODE) {
      counts.trailer += count;
    } else if (fact.guest && !fact.customerKey) {
      counts.guests += count;
    } else if (fact.customerKey) {
      counts.registered += count;
    } else {
      counts.untagged += count;
    }
  }
  return counts;
}

export function visitBuckets(facts: TicketFact[]): VisitBuckets {
  const visits = new Map<string, number>();
  const ordered = [...facts].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const fact of ordered) {
    if (!fact.customerKey || fact.customerCode === TRAILER_CODE || fact.channel !== "TRUCK") continue;
    visits.set(fact.customerKey, (visits.get(fact.customerKey) ?? 0) + 1);
  }
  const buckets: VisitBuckets = { once: 0, twice: 0, regular: 0, customers: visits.size };
  for (const count of visits.values()) {
    if (count >= 3) buckets.regular += 1;
    else if (count === 2) buckets.twice += 1;
    else buckets.once += 1;
  }
  return buckets;
}

type DayStat = { date: string; total: number; returning: number };

function dayStats(facts: TicketFact[]): DayStat[] {
  const prior = new Set<string>();
  const byDate = new Map<string, { total: number; returning: Set<string> }>();
  const ordered = [...facts].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.businessDate.localeCompare(b.businessDate));
  for (const fact of ordered) {
    const bucket = byDate.get(fact.businessDate) ?? { total: 0, returning: new Set<string>() };
    bucket.total += ticketsOf(fact);
    if (fact.customerKey && fact.customerCode !== TRAILER_CODE && fact.channel === "TRUCK" && prior.has(fact.customerKey)) {
      bucket.returning.add(fact.customerKey);
    }
    byDate.set(fact.businessDate, bucket);
    if (fact.customerKey && fact.customerCode !== TRAILER_CODE && fact.channel === "TRUCK") prior.add(fact.customerKey);
  }
  return [...byDate.entries()].map(([date, bucket]) => ({ date, total: bucket.total, returning: bucket.returning.size }));
}

function average(rows: DayStat[]): { total: number; returning: number } {
  const total = rows.reduce((sum, row) => sum + row.total, 0) / rows.length;
  const returning = rows.reduce((sum, row) => sum + row.returning, 0) / rows.length;
  return { total: Math.round(total * 10) / 10, returning: Math.round(returning * 10) / 10 };
}

export function forecastTomorrow(tomorrow: string, facts: TicketFact[]): Forecast {
  const weekday = WEEKDAYS[new Date(`${tomorrow}T12:00:00Z`).getUTCDay()] ?? "";
  const holiday = holidayOn(tomorrow);
  const stats = dayStats(facts).filter((row) => row.date < tomorrow);
  if (stats.length === 0) {
    return {
      ready: false,
      date: tomorrow,
      weekday,
      total: null,
      returning: null,
      badge: holiday.kind ? `${holiday.name}${holiday.kind === "eve" ? " eve" : ""}` : null,
      note: "Waiting for completed ticket history.",
    };
  }
  const holidayDays = holiday.kind === "holiday"
    ? stats.filter((row) => holidayOn(row.date).name === holiday.name && holidayOn(row.date).kind === "holiday")
    : [];
  const weekdayDays = stats.filter((row) => weekdayOf(row.date) === weekday.slice(0, 3));
  let sample = holidayDays.length > 0 ? holidayDays : weekdayDays;
  let note = "";
  if (holidayDays.length > 0) {
    note = `Based on ${holidayDays.length} prior ${holiday.name}${holidayDays.length === 1 ? "" : "s"}.`;
  } else if (weekdayDays.length > 0) {
    note = `Based on ${weekdayDays.length} prior ${weekday}${weekdayDays.length === 1 ? "" : "s"}.`;
    if (holiday.kind === "holiday") note += ` No past ${holiday.name} in the history, so this is the usual ${weekday} average.`;
    if (holiday.kind === "eve") note += ` Tomorrow is ${holiday.name} eve; there isn't a separate eve average yet.`;
  } else {
    sample = stats;
    note = `No prior ${weekday} yet, so this is the overall daily average from ${stats.length} day${stats.length === 1 ? "" : "s"}.`;
  }
  const avg = average(sample);
  return {
    ready: true,
    date: tomorrow,
    weekday,
    total: avg.total,
    returning: avg.returning,
    badge: holiday.kind ? (holiday.kind === "eve" ? `${holiday.name} eve` : holiday.name) : null,
    note,
  };
}

export function parseOpenClose(hours: string): { open: number; close: number } {
  const matches = [...hours.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)];
  if (matches.length < 2) return { open: 7 * 60, close: 14 * 60 };
  const minutes = matches.slice(0, 2).map((match) => {
    let hour = Number(match[1]);
    const minute = Number(match[2] ?? 0);
    const mer = match[3]!.toUpperCase();
    if (mer === "AM") hour = hour === 12 ? 0 : hour;
    if (mer === "PM") hour = hour === 12 ? 12 : hour + 12;
    return hour * 60 + minute;
  });
  const open = minutes[0]!;
  const close = minutes[1]!;
  if (close <= open) return { open: 7 * 60, close: 14 * 60 };
  return { open, close };
}

function clockLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const mer = hour >= 12 ? "PM" : "AM";
  const h = hour % 12 || 12;
  return minute ? `${h}:${String(minute).padStart(2, "0")} ${mer}` : `${h} ${mer}`;
}

export function rushTimeline(input: {
  hoursText: string;
  predictedTotal: number | null;
  facts: TicketFact[];
  weekday: string;
  nowMinutes: number | null;
}): RushTimeline {
  const span = parseOpenClose(input.hoursText);
  const openLabel = clockLabel(span.open);
  const closeLabel = clockLabel(span.close);
  if (input.predictedTotal == null) {
    return { ready: false, openLabel, closeLabel, hours: [], peakLabel: "", nowHour: null, note: "Waiting for completed ticket history." };
  }
  const startHour = Math.floor(span.open / 60);
  const endHour = Math.ceil(span.close / 60);
  const same = input.facts.filter((fact) => weekdayOf(fact.businessDate) === input.weekday.slice(0, 3));
  const source = same.length > 0 ? same : input.facts;
  const weights = new Map<number, number>();
  for (let hour = startHour; hour < endHour; hour += 1) weights.set(hour, 0);
  for (const fact of source) {
    const hour = hourInTimeZone(new Date(fact.createdAt), TRUCK_TIME_ZONE);
    if (!weights.has(hour)) continue;
    weights.set(hour, (weights.get(hour) ?? 0) + ticketsOf(fact));
  }
  const weightSum = [...weights.values()].reduce((sum, value) => sum + value, 0);
  if (weightSum === 0) {
    return { ready: false, openLabel, closeLabel, hours: [], peakLabel: "", nowHour: null, note: "No completed tickets fall inside open hours yet." };
  }
  const raw = [...weights.entries()].map(([hour, weight]) => ({ hour, exact: (weight / weightSum) * input.predictedTotal! }));
  const hours: RushHour[] = raw.map((row) => ({
    hour: row.hour,
    label: clockLabel(row.hour * 60),
    count: Math.round(row.exact * 10) / 10,
    rush: false,
  }));
  const mean = hours.reduce((sum, row) => sum + row.count, 0) / hours.length;
  let peak = hours[0]!;
  for (const row of hours) {
    if (row.count > peak.count) peak = row;
    row.rush = row.count >= mean * 1.25 && row.count > 0;
  }
  if (!hours.some((row) => row.rush)) peak.rush = true;
  const nowHour = input.nowMinutes != null && input.nowMinutes >= span.open && input.nowMinutes < span.close
    ? Math.floor(input.nowMinutes / 60)
    : null;
  const rushHours = hours.filter((row) => row.rush).map((row) => row.label);
  return {
    ready: true,
    openLabel,
    closeLabel,
    hours,
    peakLabel: rushHours.length ? `Rush ${rushHours[0]}–${rushHours[rushHours.length - 1]}` : `Peak ${peak.label}`,
    nowHour,
    note: same.length > 0 ? `Hourly shape from prior ${input.weekday}s.` : "Hourly shape from all completed tickets.",
  };
}

export function rangeBounds(preset: "today" | "7" | "30" | "90" | "all", today: string): { start: string; end: string } | null {
  if (preset === "all") return null;
  if (preset === "today") return { start: today, end: today };
  const span = preset === "7" ? 6 : preset === "30" ? 29 : 89;
  return { start: addDays(today, -span), end: today };
}
