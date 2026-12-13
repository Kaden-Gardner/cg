import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireCrew, requireManager } from "@/lib/guard";
import { prisma, dec } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ menuItemId: string }> }) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const { menuItemId } = await context.params;
  const lines = await prisma.recipeLine.findMany({
    where: { menuItemId },
    include: { inventoryItem: true },
    orderBy: [{ optionKey: "asc" }, { inventoryItem: { name: "asc" } }],
  });
  return json({
    lines: lines.map((line) => ({
      id: line.id,
      optionKey: line.optionKey,
      inventoryItemId: line.inventoryItemId,
      name: line.inventoryItem.name,
      unit: line.inventoryItem.unit,
      quantity: dec(line.quantity),
      unitCostCents: dec(line.inventoryItem.unitCostCents),
    })),
  });
}

export async function PUT(req: Request, context: { params: Promise<{ menuItemId: string }> }) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager edits recipes." }, 403);
  const body = await readJson(req, 20000);
  if (!body.ok) return body.response;
  const lines = (body.value as { lines?: { inventoryItemId?: string; optionKey?: string; quantity?: number }[] }).lines;
  if (!Array.isArray(lines)) return json({ error: "Send the recipe lines." }, 400);
  const { menuItemId } = await context.params;
  const item = await prisma.menuItem.findUnique({ where: { id: menuItemId } });
  if (!item) return json({ error: "That menu item is gone." }, 404);
  const cleaned = lines
    .map((line) => ({
      inventoryItemId: String(line.inventoryItemId ?? ""),
      optionKey: String(line.optionKey ?? "base").slice(0, 40),
      quantity: Number(line.quantity),
    }))
    .filter((line) => line.inventoryItemId && line.quantity > 0);
  await prisma.$transaction(async (tx) => {
    await tx.recipeLine.deleteMany({ where: { menuItemId } });
    if (cleaned.length) {
      await tx.recipeLine.createMany({
        data: cleaned.map((line) => ({ menuItemId, ...line })),
      });
    }
  });
  return json({ ok: true });
}
