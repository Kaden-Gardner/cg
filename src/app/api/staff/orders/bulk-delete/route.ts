import { assertWriteOrigin, json, logSafe, readJson } from "@/lib/http";
import { requireManager } from "@/lib/guard";
import { deleteOrders } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager deletes more than one order." }, 403);
  const body = await readJson(req, 20000);
  if (!body.ok) return body.response;
  const input = body.value as { all?: unknown; ids?: unknown; confirm?: unknown };
  const confirm = String(input.confirm ?? "");
  const all = input.all === true;
  if (all && confirm !== "DELETE ALL") return json({ error: "Type DELETE ALL to remove every order." }, 400);
  if (!all && confirm !== "DELETE") return json({ error: "Type DELETE to remove the selected orders." }, 400);
  const ids = Array.isArray(input.ids) ? input.ids.filter((id): id is string => typeof id === "string") : [];
  if (!all && ids.length === 0) return json({ error: "Select at least one order." }, 400);
  try {
    const result = await deleteOrders({ ids: all ? "all" : ids, employeeId: manager.employeeDbId });
    return json(result);
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't delete those orders." }, 500);
  }
}
