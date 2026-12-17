import { json, logSafe } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { isIsoDate, rangeFor, TRUCK_TIME_ZONE, type RangePreset } from "@/lib/dates";
import { salesLedger } from "@/lib/sales";
import { salesCsv } from "@/lib/sales-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const url = new URL(req.url);
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const timeZone = settings?.timeZone || TRUCK_TIME_ZONE;
  const named = url.searchParams.get("range");
  let start = "";
  let end = "";
  if (named === "today" || named === "week" || named === "month") {
    const range = rangeFor(named as RangePreset, timeZone);
    start = range.start;
    end = range.end;
  } else {
    start = url.searchParams.get("from") ?? "";
    end = url.searchParams.get("to") ?? "";
    if (!isIsoDate(start) || !isIsoDate(end) || start > end) return json({ error: "Choose a start and end date." }, 400);
  }
  try {
    const csv = salesCsv(await salesLedger(start, end));
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="captain-gs-sales-${start}-to-${end}.csv"`,
      },
    });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't export sales." }, 500);
  }
}
