import { json } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { addDays, businessDate } from "@/lib/dates";
import { TRUCK_TIME_ZONE } from "@/lib/dates";
import { TRAILER_CODE } from "@/lib/trailer";
import { prisma } from "@/lib/prisma";
import { channelCounts, forecastTomorrow, rangeBounds, rushTimeline, visitBuckets, type TicketFact } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RANGES = new Set(["today", "7", "30", "90", "all"]);

function denverMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TRUCK_TIME_ZONE,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0) % 24;
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const asked = new URL(req.url).searchParams.get("range") ?? "30";
  const range = RANGES.has(asked) ? asked as "today" | "7" | "30" | "90" | "all" : "30";
  const today = businessDate(TRUCK_TIME_ZONE);
  const tomorrow = addDays(today, 1);
  const bounds = rangeBounds(range, today);
  const [rows, location] = await Promise.all([
    prisma.order.findMany({
      where: { status: "COMPLETED", refunded: false },
      select: {
        businessDate: true,
        createdAt: true,
        channel: true,
        guestNumber: true,
        customerId: true,
        customerCode: true,
        orderCount: true,
        customer: { select: { code: true } },
      },
    }),
    prisma.siteLocation.findUnique({ where: { id: 1 }, select: { hours: true } }),
  ]);
  const facts: TicketFact[] = rows.map((row) => {
    const linked = row.customer?.code ?? null;
    const code = row.customerCode || linked;
    const trailer = code === TRAILER_CODE;
    const guest = row.guestNumber != null && !row.customerId && !trailer;
    return {
      businessDate: row.businessDate,
      createdAt: row.createdAt.toISOString(),
      channel: row.channel,
      guest,
      customerKey: trailer || guest ? null : row.customerId || code,
      customerCode: trailer ? TRAILER_CODE : code,
      orderCount: row.orderCount,
    };
  });
  const ranged = bounds ? facts.filter((fact) => fact.businessDate >= bounds.start && fact.businessDate <= bounds.end) : facts;
  const forecast = forecastTomorrow(tomorrow, facts);
  const earlier = facts.filter((fact) => fact.businessDate < today);
  const todayForecast = forecastTomorrow(today, earlier);
  const todayTotal = facts.filter((fact) => fact.businessDate === today).reduce((sum, fact) => sum + (fact.channel === "TRUCK" ? 1 : Math.max(1, fact.orderCount || 1)), 0);
  return json({
    range,
    today,
    tomorrow,
    counts: channelCounts(ranged),
    visits: visitBuckets(ranged),
    forecast,
    rush: rushTimeline({
      hoursText: location?.hours || "Today • 7:00 AM – 2:00 PM",
      predictedTotal: todayForecast.ready ? todayForecast.total : todayTotal > 0 ? todayTotal : null,
      facts,
      weekday: todayForecast.weekday,
      nowMinutes: denverMinutes(new Date()),
    }),
  });
}
