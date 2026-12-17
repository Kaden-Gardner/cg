import { json, logSafe } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { isIsoDate, rangeFor, TRUCK_TIME_ZONE, type RangePreset } from "@/lib/dates";
import { loadSales } from "@/lib/sales";
import type { RatioBasis } from "@/lib/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function preset(value: string | null): RangePreset | null {
  if (value === "today" || value === "week" || value === "month") return value;
  return null;
}

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const url = new URL(req.url);
  const basis: RatioBasis = url.searchParams.get("basis") === "gross" ? "gross" : "net";
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const timeZone = settings?.timeZone || TRUCK_TIME_ZONE;
  const named = preset(url.searchParams.get("range"));
  let start = "";
  let end = "";
  let label = "";
  if (named) {
    const range = rangeFor(named, timeZone);
    start = range.start;
    end = range.end;
    label = range.label;
  } else {
    start = url.searchParams.get("from") ?? "";
    end = url.searchParams.get("to") ?? "";
    if (!isIsoDate(start) || !isIsoDate(end) || start > end) return json({ error: "Choose a start and end date." }, 400);
    label = `${start} – ${end}`;
  }
  try {
    const sales = await loadSales({ start, end, basis, label });
    return json({ sales });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load sales." }, 500);
  }
}
