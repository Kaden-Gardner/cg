import { clearCustomerCookie, endCustomerSession } from "@/lib/customer-auth";
import { assertWriteOrigin, json, logSafe } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  try {
    const cookie = await endCustomerSession(req);
    return json({ ok: true }, 200, { "Set-Cookie": cookie });
  } catch (error) {
    logSafe(error);
    return json({ ok: true }, 200, { "Set-Cookie": clearCustomerCookie(req) });
  }
}
