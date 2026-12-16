import { assertWriteOrigin, json, logSafe, readJson } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { advanceOrder, getOrderDetail } from "@/lib/orders";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  try {
    const { id } = await context.params;
    const detail = await getOrderDetail(id);
    if (!detail) return json({ error: "That ticket isn't on the board." }, 404);
    return json(detail);
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load that order." }, 500);
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const body = await readJson(req, 2000);
  if (!body.ok) return body.response;
  const status = (body.value as { status?: unknown })?.status;
  if (typeof status !== "string") return json({ error: "Choose a status." }, 400);
  try {
    const { id } = await context.params;
    const result = await advanceOrder(id, status, crew.employeeDbId);
    if (result === "missing") return json({ error: "That ticket isn't on the board." }, 404);
    if (result === "illegal") return json({ error: "That ticket already moved." }, 409);
    return json({ order: result });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't update that ticket." }, 500);
  }
}
