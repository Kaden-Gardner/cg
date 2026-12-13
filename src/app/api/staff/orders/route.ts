import { json, logSafe } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { lowStockItems } from "@/lib/inventory";
import { listRecentOrders } from "@/lib/orders";
import { dec } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  try {
    const [orders, low] = await Promise.all([listRecentOrders(), lowStockItems()]);
    return json({
      orders,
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
    return json({ error: "Couldn't load tickets." }, 500);
  }
}
