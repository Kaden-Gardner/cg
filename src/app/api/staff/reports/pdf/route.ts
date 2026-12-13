import { requireCrew } from "@/lib/guard";
import { monthBounds } from "@/lib/dates";
import { usageSummary } from "@/lib/inventory";
import { loadReport } from "@/lib/reports";
import { renderReportPdf } from "@/lib/pdf";
import type { RatioBasis } from "@/lib/money";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const url = new URL(req.url);
  const basis: RatioBasis = url.searchParams.get("basis") === "gross" ? "gross" : "net";
  const day = url.searchParams.get("date");
  const month = url.searchParams.get("month");
  let start = "";
  let end = "";
  let title = "";
  if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    start = end = day;
    title = `Captain G's daily report · ${day}`;
  } else if (month) {
    const bounds = monthBounds(month);
    if (!bounds) return json({ error: "Use a month like 2026-06." }, 400);
    start = bounds.start;
    end = bounds.end;
    title = `Captain G's monthly report · ${month}`;
  } else {
    return json({ error: "Choose a month or a date." }, 400);
  }
  const [report, usage] = await Promise.all([loadReport(start, end, basis), usageSummary(start, end)]);
  const pdf = await renderReportPdf(report, title, usage);
  const name = day ? `captain-gs-${day}.pdf` : `captain-gs-${month}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
