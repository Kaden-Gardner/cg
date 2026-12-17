import { verifyCrewChallenge } from "@/lib/crew-login";
import { assertWriteOrigin, clientIp, json, logSafe, rateLimit, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const ip = clientIp(req);
  if (!rateLimit(`crew-verify:${ip}`, 20, 10 * 60 * 1000)) {
    return json({ error: "Too many code tries. Wait a few minutes." }, 429);
  }
  const body = await readJson(req, 2000);
  if (!body.ok) return body.response;
  const input = body.value as { challengeId?: unknown; code?: unknown };
  try {
    const result = await verifyCrewChallenge(String(input.challengeId ?? ""), String(input.code ?? ""));
    if (!result.ok) return json({ error: result.error }, result.status);
    if (result.next !== "session") return json({ error: "That code expired. Request a new one." }, 400);
    return json({ next: "session", proof: result.proof ?? "" });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't check that code." }, 500);
  }
}
