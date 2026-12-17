import { json } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { businessDate, monthBounds, TRUCK_TIME_ZONE } from "@/lib/dates";
import { usageSummary } from "@/lib/inventory";
import { loadReport } from "@/lib/reports";
import type { RatioBasis } from "@/lib/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const url = new URL(req.url);
  const basis: RatioBasis = url.searchParams.get("basis") === "gross" ? "gross" : "net";
  const month = url.searchParams.get("month") || businessDate(TRUCK_TIME_ZONE).slice(0, 7);
  const bounds = monthBounds(month);
  if (!bounds) return json({ error: "Use a month like 2026-06." }, 400);
  const [report, usage] = await Promise.all([loadReport(bounds.start, bounds.end, basis), usageSummary(bounds.start, bounds.end)]);
  return json({ report, usage });
}
