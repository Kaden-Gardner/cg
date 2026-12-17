import type { AdjustmentReason, Prisma } from "@prisma/client";
import { prisma, dec } from "./prisma";
import { formatTicket } from "./ticket";
import { recipeCostCents } from "./money";
import type { LineSnapshot, LineUsage } from "./types";

type Db = Prisma.TransactionClient | typeof prisma;

export async function costSelection(menuItemId: string, optionKeys: string[], quantity: number) {
  const lines = await prisma.recipeLine.findMany({
    where: { menuItemId, optionKey: { in: optionKeys } },
    include: { inventoryItem: true },
  });
  const usage: LineUsage[] = lines.map((line) => ({
    inventoryItemId: line.inventoryItemId,
    name: line.inventoryItem.name,
    unit: line.inventoryItem.unit,
    quantity: dec(line.quantity) * quantity,
    unitCostCents: dec(line.inventoryItem.unitCostCents),
  }));
  return { usage, costCents: recipeCostCents(usage) };
}

export async function resolveUsage(db: Db, lines: LineSnapshot[]): Promise<LineUsage[]> {
  const usage: LineUsage[] = [];
  for (const line of lines) {
    if (Array.isArray(line.usage)) {
      usage.push(...line.usage);
      continue;
    }
    const keys = line.optionKeys?.length ? line.optionKeys : ["base"];
    const recipes = await db.recipeLine.findMany({
      where: { menuItemId: line.itemId, optionKey: { in: keys } },
      include: { inventoryItem: true },
    });
    for (const recipe of recipes) {
      usage.push({
        inventoryItemId: recipe.inventoryItemId,
        name: recipe.inventoryItem.name,
        unit: recipe.inventoryItem.unit,
        quantity: dec(recipe.quantity) * line.quantity,
        unitCostCents: dec(recipe.inventoryItem.unitCostCents),
      });
    }
  }
  return usage;
}

export async function applyUsage(
  db: Db,
  usage: LineUsage[],
  direction: "deduct" | "restore",
  meta: { orderId: string; employeeId?: string | null; businessDate: string; note: string },
) {
  for (const use of usage) {
    const delta = direction === "deduct" ? -use.quantity : use.quantity;
    if (delta === 0) continue;
    const updated = await db.inventoryItem.update({
      where: { id: use.inventoryItemId },
      data: { quantityOnHand: { increment: delta } },
    });
    await db.inventoryAdjustment.create({
      data: {
        inventoryItemId: use.inventoryItemId,
        employeeId: meta.employeeId ?? null,
        delta,
        quantityAfter: updated.quantityOnHand,
        reason: direction === "deduct" ? "ORDER" : "CANCEL",
        note: meta.note,
        orderId: meta.orderId,
        businessDate: meta.businessDate,
      },
    });
  }
}

export async function adjustInventory(input: {
  inventoryItemId: string;
  reason: "RESTOCK" | "COUNT" | "WASTE";
  quantity: number;
  note: string;
  employeeId?: string | null;
  businessDate: string;
  packPriceCents?: number;
  packSize?: number;
}) {
  const item = await prisma.inventoryItem.findUnique({ where: { id: input.inventoryItemId } });
  if (!item || !item.active) throw new Error("That inventory item isn't on the list.");
  const onHand = dec(item.quantityOnHand);
  let delta = 0;
  let packPrice = item.packPriceCents;
  let packSize = dec(item.packSize);
  let unitCost = dec(item.unitCostCents);
  if (input.reason === "COUNT") {
    delta = input.quantity - onHand;
  } else if (input.reason === "WASTE") {
    if (!(input.quantity > 0)) throw new Error("Enter how much was wasted.");
    delta = -input.quantity;
  } else {
    if (!(input.quantity > 0)) throw new Error("Enter how much came in.");
    delta = input.quantity;
    if (input.packPriceCents != null && input.packSize != null) {
      if (!(input.packSize > 0)) throw new Error("Pack size must be greater than zero.");
      packPrice = Math.round(input.packPriceCents);
      packSize = input.packSize;
      unitCost = packPrice / packSize;
    }
  }
  const updated = await prisma.inventoryItem.update({
    where: { id: item.id },
    data: {
      quantityOnHand: { increment: delta },
      packPriceCents: packPrice,
      packSize,
      unitCostCents: unitCost,
    },
  });
  await prisma.inventoryAdjustment.create({
    data: {
      inventoryItemId: item.id,
      employeeId: input.employeeId ?? null,
      delta,
      quantityAfter: updated.quantityOnHand,
      reason: input.reason as AdjustmentReason,
      note: input.note,
      businessDate: input.businessDate,
    },
  });
  if (input.reason === "RESTOCK") {
    await prisma.inventoryCostHistory.create({
      data: {
        inventoryItemId: item.id,
        packPriceCents: packPrice,
        packSize,
        unitCostCents: unitCost,
        quantityAdded: input.quantity,
        note: input.note || "Restock",
      },
    });
  }
  return updated;
}

export async function recentMovements(take = 40) {
  const rows = await prisma.inventoryAdjustment.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: { inventoryItem: true, employee: true },
  });
  const orderIds = [...new Set(rows.flatMap((row) => (row.orderId ? [row.orderId] : [])))];
  const orders = orderIds.length
    ? await prisma.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, ticketNumber: true } })
    : [];
  const tickets = new Map(orders.map((order) => [order.id, formatTicket(order.ticketNumber)]));
  return rows.map((row) => ({
    id: row.id,
    name: row.inventoryItem.name,
    unit: row.inventoryItem.unit,
    delta: dec(row.delta),
    quantityAfter: dec(row.quantityAfter),
    reason: row.reason,
    note: row.note,
    ticket: row.orderId ? tickets.get(row.orderId) ?? "" : "",
    employeeName: row.employee?.name ?? "",
    at: row.createdAt.toISOString(),
    businessDate: row.businessDate,
  }));
}

export async function lowStockItems() {
  const items = await prisma.inventoryItem.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  return items.filter((item) => dec(item.quantityOnHand) <= dec(item.lowStockThreshold));
}

export async function usageSummary(start: string, end: string) {
  const rows = await prisma.inventoryAdjustment.findMany({
    where: {
      businessDate: { gte: start, lte: end },
      reason: { in: ["ORDER", "CANCEL", "WASTE"] },
    },
    include: { inventoryItem: true },
    orderBy: { businessDate: "asc" },
  });
  const grouped = new Map<string, { businessDate: string; name: string; unit: string; usedQty: number; wasteQty: number }>();
  for (const row of rows) {
    const key = `${row.businessDate}:${row.inventoryItemId}`;
    const bucket = grouped.get(key) ?? {
      businessDate: row.businessDate,
      name: row.inventoryItem.name,
      unit: row.inventoryItem.unit,
      usedQty: 0,
      wasteQty: 0,
    };
    const delta = dec(row.delta);
    if (row.reason === "WASTE") bucket.wasteQty += -delta;
    else bucket.usedQty += -delta;
    grouped.set(key, bucket);
  }
  return [...grouped.values()].filter((row) => row.usedQty !== 0 || row.wasteQty !== 0);
}
