import { json, logSafe } from "@/lib/http";
import { getOrderByToken } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    const order = await getOrderByToken(token);
    if (!order) return json({ error: "Ticket not found." }, 404);
    const { id: _id, feeCents: _fee, netCents: _net, costCents: _cost, customerName: _name, ...customer } = order;
    return json(customer);
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load that ticket." }, 500);
  }
}
