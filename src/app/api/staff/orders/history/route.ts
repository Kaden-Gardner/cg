import { json, logSafe } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { listOrderHistory } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const url = new URL(req.url);
  const take = Number(url.searchParams.get("take") ?? "25");
  try {
    const page = await listOrderHistory({
      q: url.searchParams.get("q") ?? "",
      status: url.searchParams.get("status") ?? "",
      from: url.searchParams.get("from") ?? "",
      to: url.searchParams.get("to") ?? "",
      cursor: url.searchParams.get("cursor") ?? "",
      take: Number.isFinite(take) ? take : 25,
    });
    return json(page);
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load order history." }, 500);
  }
}
