import { assertWriteOrigin, json, logSafe, readJson } from "@/lib/http";
import { requireCrew, requireManager } from "@/lib/guard";
import { businessDate, TRUCK_TIME_ZONE } from "@/lib/dates";
import { adjustInventory } from "@/lib/inventory";
import { prisma, dec } from "@/lib/prisma";
import { unitCostFromPack } from "@/lib/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const items = await prisma.inventoryItem.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    include: { costHistory: { orderBy: { createdAt: "desc" }, take: 5 } },
  });
  return json({
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      unit: item.unit,
      onHand: dec(item.quantityOnHand),
      packSize: dec(item.packSize),
      packPriceCents: item.packPriceCents,
      unitCostCents: dec(item.unitCostCents),
      lowStockThreshold: dec(item.lowStockThreshold),
      low: dec(item.quantityOnHand) <= dec(item.lowStockThreshold),
      history: item.costHistory.map((row) => ({
        at: row.createdAt.toISOString(),
        packPriceCents: row.packPriceCents,
        packSize: dec(row.packSize),
        unitCostCents: dec(row.unitCostCents),
        quantityAdded: dec(row.quantityAdded),
        note: row.note,
      })),
    })),
  });
}

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager has to do that." }, 403);
  const body = await readJson(req, 4000);
  if (!body.ok) return body.response;
  const input = body.value as {
    name?: string;
    unit?: string;
    packSize?: number;
    packPriceCents?: number;
    onHand?: number;
    lowStockThreshold?: number;
  };
  const name = String(input.name ?? "").trim();
  const unit = String(input.unit ?? "").trim();
  if (!name || !unit) return json({ error: "Name and unit are required." }, 400);
  const packSize = Number(input.packSize);
  const packPriceCents = Math.round(Number(input.packPriceCents));
  if (!(packSize > 0) || !Number.isFinite(packPriceCents) || packPriceCents < 0) {
    return json({ error: "Enter a pack price and a pack size greater than zero." }, 400);
  }
  try {
    const unitCost = unitCostFromPack(packPriceCents, packSize);
    const settings = await prisma.settings.findUnique({ where: { id: 1 } });
    const item = await prisma.inventoryItem.create({
      data: {
        name,
        unit,
        packSize,
        packPriceCents,
        unitCostCents: unitCost,
        quantityOnHand: Number(input.onHand) || 0,
        lowStockThreshold: Number(input.lowStockThreshold) || 0,
      },
    });
    await prisma.inventoryCostHistory.create({
      data: {
        inventoryItemId: item.id,
        packPriceCents,
        packSize,
        unitCostCents: unitCost,
        quantityAdded: Number(input.onHand) || 0,
        note: "Added to inventory",
      },
    });
    if ((Number(input.onHand) || 0) > 0) {
      await prisma.inventoryAdjustment.create({
        data: {
          inventoryItemId: item.id,
          employeeId: manager.employeeDbId,
          delta: Number(input.onHand),
          quantityAfter: Number(input.onHand),
          reason: "RESTOCK",
          note: "Opening count",
          businessDate: businessDate(settings?.timeZone || TRUCK_TIME_ZONE),
        },
      });
    }
    return json({ id: item.id }, 201);
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't add that item." }, 500);
  }
}
