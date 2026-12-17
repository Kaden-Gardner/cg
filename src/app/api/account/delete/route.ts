import { AccountError, customerFromRequest, deleteOwnAccount, clearCustomerCookie } from "@/lib/customer-auth";
import { assertWriteOrigin, json, logSafe, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const customer = await customerFromRequest(req);
  if (!customer) return json({ error: "Sign in to delete your account." }, 401);
  const body = await readJson(req, 2000);
  if (!body.ok) return body.response;
  const confirm = String((body.value as { confirm?: unknown }).confirm ?? "");
  try {
    await deleteOwnAccount(customer, confirm);
    return json({ ok: true, message: "Your account has been deleted." }, 200, { "Set-Cookie": clearCustomerCookie(req) });
  } catch (error) {
    if (error instanceof AccountError) return json({ error: error.message }, 400);
    logSafe(error);
    return json({ error: "Couldn't delete that account." }, 500);
  }
}
