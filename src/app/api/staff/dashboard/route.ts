import { json, logSafe } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { lowStockItems } from "@/lib/inventory";
import { prisma, dec } from "@/lib/prisma";
import { businessDate, rangeFor, TRUCK_TIME_ZONE } from "@/lib/dates";
import { loadSales } from "@/lib/sales";
import type { RatioBasis } from "@/lib/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const basis: RatioBasis = new URL(req.url).searchParams.get("basis") === "gross" ? "gross" : "net";
  try {
    const settings = await prisma.settings.findUnique({ where: { id: 1 } });
    const timeZone = settings?.timeZone || TRUCK_TIME_ZONE;
    const today = businessDate(timeZone);
    const week = rangeFor("week", timeZone);
    const [todaySales, weekSales, low, grouped] = await Promise.all([
      loadSales({ start: today, end: today, basis, label: "Today" }),
      loadSales({ start: week.start, end: week.end, basis, label: week.label }),
      lowStockItems(),
      prisma.order.groupBy({
        by: ["status"],
        where: { status: { in: ["RECEIVED", "PREPARING", "READY"] } },
        _count: { _all: true },
      }),
    ]);
    const tickets = { received: 0, preparing: 0, ready: 0 };
    for (const row of grouped) {
      if (row.status === "RECEIVED") tickets.received = row._count._all;
      if (row.status === "PREPARING") tickets.preparing = row._count._all;
      if (row.status === "READY") tickets.ready = row._count._all;
    }
    return json({
      today: todaySales,
      week: weekSales,
      tickets,
      lowStock: low.map((item) => ({
        id: item.id,
        name: item.name,
        unit: item.unit,
        onHand: dec(item.quantityOnHand),
        threshold: dec(item.lowStockThreshold),
      })),
    });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load the dashboard." }, 500);
  }
}
