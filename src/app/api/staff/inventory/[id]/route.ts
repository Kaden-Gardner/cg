import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireCrew, requireManager } from "@/lib/guard";
import { businessDate, TRUCK_TIME_ZONE } from "@/lib/dates";
import { adjustInventory } from "@/lib/inventory";
import { prisma } from "@/lib/prisma";
import { unitCostFromPack } from "@/lib/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const body = await readJson(req, 4000);
  if (!body.ok) return body.response;
  const { id } = await context.params;
  const input = body.value as {
    action?: string;
    quantity?: number;
    note?: string;
    packPriceCents?: number;
    packSize?: number;
    name?: string;
    unit?: string;
    lowStockThreshold?: number;
    containerMode?: string;
    containerText?: string;
    containerAmount?: number;
    containerUnit?: string;
    containerNote?: string;
  };
  try {
    if (input.action === "container") {
      const crew = await requireCrew();
      if (!crew) return json({ error: "Crew sign-in required." }, 401);
      const mode = input.containerMode === "MEASUREMENT" ? "MEASUREMENT" : "WORDS";
      const allowed = new Set(["LB", "OZ", "G", "KG", "GAL", "QT", "FL_OZ", "L", "COUNT"]);
      const containerUnit = allowed.has(String(input.containerUnit)) ? String(input.containerUnit) : "COUNT";
      const containerAmount = Number(input.containerAmount);
      if (mode === "MEASUREMENT" && !(containerAmount > 0)) return json({ error: "Enter how much is in one container." }, 400);
      await prisma.inventoryItem.update({
        where: { id },
        data: {
          containerMode: mode,
          containerText: String(input.containerText ?? "").trim().slice(0, 180),
          containerAmount: mode === "MEASUREMENT" ? containerAmount : 1,
          containerUnit: containerUnit as "LB",
          containerNote: String(input.containerNote ?? "").trim().slice(0, 180),
        },
      });
      return json({ ok: true });
    }
    if (input.action === "restock" || input.action === "count" || input.action === "waste") {
      const crew = await requireCrew();
      if (!crew) return json({ error: "Crew sign-in required." }, 401);
      const settings = await prisma.settings.findUnique({ where: { id: 1 } });
      await adjustInventory({
        inventoryItemId: id,
        reason: input.action === "restock" ? "RESTOCK" : input.action === "count" ? "COUNT" : "WASTE",
        quantity: Number(input.quantity),
        note: String(input.note ?? "").slice(0, 200),
        employeeId: crew.employeeDbId,
        businessDate: businessDate(settings?.timeZone || TRUCK_TIME_ZONE),
        packPriceCents: input.packPriceCents == null ? undefined : Number(input.packPriceCents),
        packSize: input.packSize == null ? undefined : Number(input.packSize),
      });
      return json({ ok: true });
    }
    const manager = await requireManager();
    if (!manager) return json({ error: "A manager has to edit the item." }, 403);
    const data: {
      name?: string;
      unit?: string;
      lowStockThreshold?: number;
      packPriceCents?: number;
      packSize?: number;
      unitCostCents?: number;
    } = {};
    if (typeof input.name === "string" && input.name.trim()) data.name = input.name.trim();
    if (typeof input.unit === "string" && input.unit.trim()) data.unit = input.unit.trim();
    if (input.lowStockThreshold != null) data.lowStockThreshold = Number(input.lowStockThreshold);
    if (input.packPriceCents != null && input.packSize != null) {
      const packSize = Number(input.packSize);
      const packPriceCents = Math.round(Number(input.packPriceCents));
      data.packSize = packSize;
      data.packPriceCents = packPriceCents;
      data.unitCostCents = unitCostFromPack(packPriceCents, packSize);
      await prisma.inventoryCostHistory.create({
        data: {
          inventoryItemId: id,
          packPriceCents,
          packSize,
          unitCostCents: data.unitCostCents,
          quantityAdded: 0,
          note: "Updated purchase price",
        },
      });
    }
    await prisma.inventoryItem.update({ where: { id }, data });
    return json({ ok: true });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Couldn't update that item." }, 400);
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager has to remove an item." }, 403);
  const { id } = await context.params;
  await prisma.inventoryItem.update({ where: { id }, data: { active: false } });
  return json({ ok: true });
}
