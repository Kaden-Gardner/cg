import { assertWriteOrigin, json, logSafe, readJson } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { PointsRejected } from "@/lib/loyalty";
import { advanceOrder, deleteOrder, getOrderDetail } from "@/lib/orders";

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
  const input = body.value as {
    status?: unknown;
    customerCode?: unknown;
    awardPoints?: unknown;
    usePoints?: unknown;
    promoPoints?: unknown;
  };
  if (typeof input.status !== "string") return json({ error: "Choose a status." }, 400);
  try {
    const { id } = await context.params;
    const result = await advanceOrder(id, input.status, crew.employeeDbId, {
      customerCode: typeof input.customerCode === "string" ? input.customerCode : "",
      awardPoints: input.awardPoints === true,
      usePoints: input.usePoints === true,
      promoPoints: input.promoPoints === true,
    });
    if (result === "missing") return json({ error: "That ticket isn't on the board." }, 404);
    if (result === "illegal") return json({ error: "That ticket already moved." }, 409);
    return json({ order: result });
  } catch (error) {
    if (error instanceof PointsRejected) {
      return json({ error: error.message, balance: error.balance, needed: error.needed, shortfall: error.shortfall }, 409);
    }
    logSafe(error);
    return json({ error: "Couldn't update that ticket." }, 500);
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  try {
    const { id } = await context.params;
    const result = await deleteOrder(id, crew.employeeDbId);
    if (result === "missing") return json({ error: "That order is already gone." }, 404);
    return json({ ok: true });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't delete that order." }, 500);
  }
}
