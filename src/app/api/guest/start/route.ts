import { assertWriteOrigin, json, logSafe } from "@/lib/http";
import { startGuestVisit } from "@/lib/guest";
import { customerFromRequest } from "@/lib/customer-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  if (await customerFromRequest(req)) return json({ error: "You're already signed in." }, 400);
  try {
    const started = await startGuestVisit(req);
    if (!started) {
      return json({ error: "Every guest spot is with someone who still has an open ticket. Create an account, or try again shortly." }, 409);
    }
    return json({ guest: { number: started.visit.number } }, 201, { "Set-Cookie": started.cookie });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't start a guest visit." }, 500);
  }
}
