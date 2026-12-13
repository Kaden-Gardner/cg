import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireManager } from "@/lib/guard";
import { money } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cents(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const number = Math.round(Number(value));
  if (!Number.isFinite(number) || number < 0) return undefined;
  return number;
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager edits the menu." }, 403);
  const body = await readJson(req, 8000);
  if (!body.ok) return body.response;
  const input = body.value as Record<string, unknown>;
  const { id } = await context.params;
  const current = await prisma.menuItem.findUnique({ where: { id } });
  if (!current) return json({ error: "That item isn't on the menu." }, 404);
  const price = cents(input.priceCents);
  const data: Record<string, unknown> = {};
  if (typeof input.name === "string" && input.name.trim()) data.name = input.name.trim();
  if (typeof input.description === "string") data.description = input.description.slice(0, 600);
  if (typeof input.badge === "string") data.badge = input.badge.slice(0, 40) || null;
  if (typeof input.orderable === "boolean") data.orderable = input.orderable;
  if (price !== undefined) {
    data.priceCents = price;
    data.priceLabel = price == null ? "TBD" : money(price);
  }
  for (const key of ["doubleDeckerCents", "paradiseCents", "miniMealCents", "baconAddonCents"] as const) {
    const next = cents(input[key]);
    if (next !== undefined) data[key] = next;
  }
  if (typeof input.doubleDeckerNote === "string") data.doubleDeckerNote = input.doubleDeckerNote.slice(0, 80) || null;
  await prisma.menuItem.update({ where: { id }, data });
  return json({ ok: true });
}
