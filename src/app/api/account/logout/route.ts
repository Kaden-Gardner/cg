import { clearCustomerCookie, endCustomerSession } from "@/lib/customer-auth";
import { endGuestVisit } from "@/lib/guest";
import { assertWriteOrigin, json, logSafe } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  try {
    const cookie = await endCustomerSession(req);
    const guest = await endGuestVisit(req);
    return json({ ok: true }, 200, { "Set-Cookie": cookie }, [guest]);
  } catch (error) {
    logSafe(error);
    return json({ ok: true }, 200, { "Set-Cookie": clearCustomerCookie(req) });
  }
}
