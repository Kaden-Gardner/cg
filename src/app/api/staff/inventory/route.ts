import { assertWriteOrigin, json, logSafe, readJson } from "@/lib/http";
import { requireCrew, requireManager } from "@/lib/guard";
import { businessDate, TRUCK_TIME_ZONE } from "@/lib/dates";
import { adjustInventory } from "@/lib/inventory";
import { prisma, dec } from "@/lib/prisma";
import { unitCostFromPack } from "@/lib/money";
import { usageRates, usageWindow, type UsageMode } from "@/lib/usage-rate";

const UNIT_LABEL: Record<string, string> = {
  LB: "lb", OZ: "oz", G: "g", KG: "kg", GAL: "gal", QT: "qt", FL_OZ: "fl oz", L: "L", COUNT: "count",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const preset = new URL(req.url).searchParams.get("window");
  const window = preset === "7" || preset === "30" || preset === "90" || preset === "all" ? preset : "30";
  const today = businessDate(TRUCK_TIME_ZONE);
  const [items, uses, recipes] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      include: { costHistory: { orderBy: { createdAt: "desc" }, take: 5 } },
    }),
    prisma.inventoryDayUse.findMany(),
    prisma.recipeLine.findMany({ select: { menuItemId: true, inventoryItemId: true } }),
  ]);
  const bounds = usageWindow(window, today, uses.map((row) => row.businessDate));
  const orders = await prisma.order.findMany({
    where: { status: "COMPLETED", businessDate: { gte: bounds.start, lte: bounds.end } },
    select: { businessDate: true, orderCount: true, items: true },
  });
  const linkedMenus = new Map<string, Set<string>>();
  for (const line of recipes) {
    const set = linkedMenus.get(line.inventoryItemId) ?? new Set<string>();
    set.add(line.menuItemId);
    linkedMenus.set(line.inventoryItemId, set);
  }
  const linkedUnits: Record<string, number> = {};
  for (const item of items) linkedUnits[item.id] = 0;
  for (const order of orders) {
    const lines = Array.isArray(order.items) ? order.items : [];
    for (const line of lines) {
      if (!line || typeof line !== "object") continue;
      const itemId = String((line as { itemId?: unknown }).itemId ?? "");
      const quantity = Number((line as { quantity?: unknown }).quantity) || 0;
      if (!itemId || quantity <= 0) continue;
      for (const [inventoryId, menus] of linkedMenus) {
        if (menus.has(itemId)) linkedUnits[inventoryId] = (linkedUnits[inventoryId] ?? 0) + quantity;
      }
    }
  }
  const rates = new Map(usageRates({
    items: items.map((item) => ({
      id: item.id,
      mode: item.containerMode as UsageMode,
      amountPerContainer: dec(item.containerAmount),
      unit: UNIT_LABEL[item.containerUnit] ?? "count",
    })),
    entries: uses.map((row) => ({ itemId: row.inventoryItemId, date: row.businessDate, containers: dec(row.containers) })),
    windowStart: bounds.start,
    windowEnd: bounds.end,
    saleDates: [...new Set(orders.map((order) => order.businessDate))],
    orderCount: orders.reduce((sum, order) => sum + Math.max(1, order.orderCount), 0),
    linkedUnits,
  }).map((rate) => [rate.itemId, rate]));
  return json({
    today,
    window,
    windowStart: bounds.start,
    windowEnd: bounds.end,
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
      containerMode: item.containerMode,
      containerText: item.containerText,
      containerAmount: dec(item.containerAmount),
      containerUnit: item.containerUnit,
      containerNote: item.containerNote,
      rate: rates.get(item.id) ?? null,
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
