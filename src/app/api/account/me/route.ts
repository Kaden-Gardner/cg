import { customerFromRequest, publicCustomer } from "@/lib/customer-auth";
import { json, logSafe } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const customer = await customerFromRequest(req);
    if (!customer) return json({ error: "Sign in to see your account." }, 401);
    return json({ customer: publicCustomer(customer) });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load your account." }, 500);
  }
}
