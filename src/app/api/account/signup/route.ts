import { AccountError, openCustomerSession, publicCustomer, registerCustomer } from "@/lib/customer-auth";
import { endGuestVisit } from "@/lib/guest";
import { assertWriteOrigin, clientIp, json, logSafe, rateLimit, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const ip = clientIp(req);
  if (!rateLimit(`signup:${ip}`, 8, 10 * 60 * 1000)) {
    return json({ error: "Too many sign-ups from this network. Wait a few minutes." }, 429);
  }
  const body = await readJson(req, 4000);
  if (!body.ok) return body.response;
  const input = body.value as { email?: unknown; password?: unknown; acceptTerms?: unknown };
  try {
    const customer = await registerCustomer({
      email: String(input.email ?? ""),
      password: String(input.password ?? ""),
      acceptTerms: input.acceptTerms === true,
    });
    const cookie = await openCustomerSession(customer.id, req);
    const guestClear = await endGuestVisit(req);
    return json({ customer: publicCustomer(customer) }, 201, { "Set-Cookie": cookie }, [guestClear]);
  } catch (error) {
    if (error instanceof AccountError) return json({ error: error.message }, 400);
    logSafe(error);
    return json({ error: "Couldn't create that account." }, 500);
  }
}
