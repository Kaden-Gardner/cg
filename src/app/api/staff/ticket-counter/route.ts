import { assertWriteOrigin, json, logSafe, readJson } from "@/lib/http";
import { requireManager } from "@/lib/guard";
import { resetTicketCounter } from "@/lib/orders";
import { formatTicketNumber } from "@/lib/ticket";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager can see the next ticket number." }, 403);
  const counter = await prisma.counter.findUnique({ where: { id: "ticket" } });
  return json({ nextTicket: formatTicketNumber(counter?.value ?? 0) });
}

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager resets ticket numbers." }, 403);
  const body = await readJson(req, 1000);
  if (!body.ok) return body.response;
  if (String((body.value as { confirm?: unknown }).confirm ?? "") !== "0000") {
    return json({ error: "Type 0000 to reset the next ticket number." }, 400);
  }
  try {
    const next = await resetTicketCounter();
    return json({ nextTicket: next.slice(3) });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't reset ticket numbers." }, 500);
  }
}
