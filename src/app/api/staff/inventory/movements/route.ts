import { json, logSafe } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { recentMovements } from "@/lib/inventory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const take = Number(new URL(req.url).searchParams.get("take") ?? "40");
  try {
    const movements = await recentMovements(Number.isFinite(take) ? Math.min(100, Math.max(1, take)) : 40);
    return json({ movements });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load inventory movements." }, 500);
  }
}
