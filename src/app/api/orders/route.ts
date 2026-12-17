import { customerFromRequest } from "@/lib/customer-auth";
import { guestFromRequest } from "@/lib/guest";
import { assertWriteOrigin, clientIp, json, logSafe, rateLimit, readJson } from "@/lib/http";
import { createSiteOrder, OrderError } from "@/lib/orders";
import { ensureSeed } from "@/lib/seed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const ip = clientIp(req);
  if (!rateLimit(`order:${ip}`, 20, 10 * 60 * 1000) || !rateLimit("order:global", 120, 10 * 60 * 1000)) {
    return json({ error: "The galley is catching up. Wait a minute and send the order again." }, 429);
  }
  const body = await readJson(req);
  if (!body.ok) return body.response;
  try {
    await ensureSeed();
    const customer = await customerFromRequest(req);
    const guest = customer ? null : await guestFromRequest(req);
    if (!customer && !guest) return json({ error: "Sign in, or continue as a guest, to send a pickup order." }, 401);
    const order = await createSiteOrder(
      body.value,
      customer ? { customerId: customer.id } : { guestVisitId: guest!.id, guestNumber: guest!.number },
    );
    return json(order, 201);
  } catch (error) {
    if (error instanceof OrderError) return json({ error: error.message }, 400);
    logSafe(error);
    return json({ error: "The galley couldn't take that order. Try again." }, 500);
  }
}
