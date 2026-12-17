import { startCrewChallenge } from "@/lib/crew-login";
import { assertWriteOrigin, clientIp, json, logSafe, rateLimit, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const ip = clientIp(req);
  if (!rateLimit(`crew-login:${ip}`, 10, 10 * 60 * 1000)) {
    return json({ error: "Too many sign-in tries. Wait a few minutes." }, 429);
  }
  const body = await readJson(req, 2000);
  if (!body.ok) return body.response;
  const input = body.value as { employeeId?: unknown; password?: unknown };
  try {
    const result = await startCrewChallenge(String(input.employeeId ?? ""), String(input.password ?? ""));
    if (!result.ok) return json({ error: result.error }, result.status);
    if (result.next === "code") {
      return json({ next: "code", challengeId: result.challengeId, phoneMask: result.phoneMask });
    }
    return json({ next: "session", warning: result.warning ?? "" });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't start sign-in." }, 500);
  }
}
