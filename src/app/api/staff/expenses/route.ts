import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireManager } from "@/lib/guard";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager logs expenses." }, 403);
  const body = await readJson(req, 2000);
  if (!body.ok) return body.response;
  const input = body.value as { businessDate?: string; amountCents?: number; note?: string };
  if (!input.businessDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.businessDate)) {
    return json({ error: "Choose the date." }, 400);
  }
  const amount = Math.round(Number(input.amountCents));
  if (!Number.isFinite(amount) || amount <= 0) return json({ error: "Enter the amount." }, 400);
  const note = String(input.note ?? "").trim().slice(0, 200);
  if (!note) return json({ error: "Add a short note." }, 400);
  await prisma.expense.create({ data: { businessDate: input.businessDate, amountCents: amount, note } });
  return json({ ok: true }, 201);
}
