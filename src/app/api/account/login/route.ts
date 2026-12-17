import { AccountError, loginCustomer, openCustomerSession } from "@/lib/customer-auth";
import { assertWriteOrigin, clientIp, json, logSafe, rateLimit, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const ip = clientIp(req);
  if (!rateLimit(`login:${ip}`, 20, 10 * 60 * 1000)) {
    return json({ error: "Too many sign-in tries. Wait a few minutes." }, 429);
  }
  const body = await readJson(req, 4000);
  if (!body.ok) return body.response;
  const input = body.value as { email?: unknown; password?: unknown };
  try {
    const customer = await loginCustomer(String(input.email ?? ""), String(input.password ?? ""));
    const cookie = await openCustomerSession(customer.id, req);
    return json(
      { customer: { name: customer.name, email: customer.email, code: customer.code, pointsBalance: customer.pointsBalance } },
      200,
      { "Set-Cookie": cookie },
    );
  } catch (error) {
    if (error instanceof AccountError) return json({ error: error.message }, 401);
    logSafe(error);
    return json({ error: "Couldn't sign you in." }, 500);
  }
}
