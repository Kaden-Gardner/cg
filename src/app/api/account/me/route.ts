import { customerFromRequest, publicCustomer } from "@/lib/customer-auth";
import { guestFromRequest } from "@/lib/guest";
import { json, logSafe } from "@/lib/http";
import { listOpenTickets } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const customer = await customerFromRequest(req);
    if (customer) {
      const tickets = await listOpenTickets({ customerId: customer.id });
      return json({ visitor: { kind: "customer" as const, ...publicCustomer(customer), tickets } });
    }
    const guest = await guestFromRequest(req);
    if (guest) {
      const tickets = await listOpenTickets({ guestVisitId: guest.id });
      return json({ visitor: { kind: "guest" as const, number: guest.number, tickets } });
    }
    return json({ visitor: null });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load your account." }, 500);
  }
}
