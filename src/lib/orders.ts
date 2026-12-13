import { randomBytes, randomUUID } from "node:crypto";
import type { Channel, OrderStatus } from "@prisma/client";
import { channelFeeCents, orderNetCents, taxCents } from "./money";
import { applyUsage, costSelection } from "./inventory";
import { quote } from "./pricing";
import { prisma, dec } from "./prisma";
import { toMenuItem } from "./menu-record";
import { cleanText } from "./text";
import type { LineSnapshot, OrderStatus as PublicStatus } from "./types";
import { businessDate } from "./dates";
import { publishOrders } from "./events";
import { notifyNewOrder } from "./notify";

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  RECEIVED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export class OrderError extends Error {}

function asLines(value: unknown): LineSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value as LineSnapshot[];
}

export function presentOrder(order: {
  id?: string;
  ticketNumber: number;
  customerName: string;
  phone: string | null;
  pickupNote: string;
  channel: Channel;
  source: string;
  status: OrderStatus;
  orderCount: number;
  grossCents: number;
  taxCents: number;
  feeCents: number;
  netCents: number;
  costCents: number;
  totalCents: number;
  items: unknown;
  businessDate: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  const status = order.status.toLowerCase() as PublicStatus;
  return {
    id: order.id,
    ticket: `CG-${order.ticketNumber}`,
    status,
    customerName: order.customerName,
    phone: order.phone ?? "",
    pickupNote: order.pickupNote,
    channel: order.channel,
    source: order.source,
    orderCount: order.orderCount,
    grossCents: order.grossCents,
    taxCents: order.taxCents,
    feeCents: order.feeCents,
    netCents: order.netCents,
    costCents: order.costCents,
    totalCents: order.totalCents,
    items: asLines(order.items),
    businessDate: order.businessDate,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

async function priceCart(rawItems: unknown[], channel: Channel, orderCount: number) {
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 12) {
    throw new OrderError("Add between 1 and 12 items.");
  }
  const ids = rawItems.map((item) => (item && typeof item === "object" ? String((item as { itemId?: string }).itemId ?? "") : ""));
  const records = await prisma.menuItem.findMany({ where: { id: { in: ids }, active: true } });
  const byId = new Map(records.map((record) => [record.id, record]));
  const lines: LineSnapshot[] = [];
  for (const raw of rawItems) {
    const itemId = raw && typeof raw === "object" ? String((raw as { itemId?: string }).itemId ?? "") : "";
    const record = byId.get(itemId);
    if (!record) throw new OrderError("That item isn't on the menu.");
    const priced = quote(raw, toMenuItem(record));
    if (!priced.ok) throw new OrderError(priced.error);
    const cost = await costSelection(record.id, priced.line.optionKeys, priced.line.quantity);
    lines.push({ ...priced.line, costCents: cost.costCents, usage: cost.usage });
  }
  const grossCents = lines.reduce((sum, line) => sum + line.lineCents, 0);
  const costCents = lines.reduce((sum, line) => sum + line.costCents, 0);
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const fee = await prisma.channelFee.findUnique({ where: { channel } });
  const tax = taxCents(grossCents, dec(settings?.salesTaxPercent));
  const fees = channelFeeCents(grossCents, orderCount, {
    commissionPercent: dec(fee?.commissionPercent),
    flatFeeCents: fee?.flatFeeCents ?? 0,
    processingPercent: dec(fee?.processingPercent),
    processingFlatCents: fee?.processingFlatCents ?? 0,
  });
  const net = orderNetCents(grossCents, tax, fees);
  return { lines, grossCents, costCents, tax, fees, net, totalCents: grossCents + tax, settings };
}

export async function createSiteOrder(body: unknown) {
  if (!body || typeof body !== "object") throw new OrderError("That order couldn't be read.");
  const input = body as { customerName?: unknown; phone?: unknown; pickupNote?: unknown; items?: unknown };
  const customerName = cleanText(input.customerName, 60);
  if (!customerName) throw new OrderError("Add a name for the ticket.");
  const phone = input.phone == null || input.phone === "" ? "" : cleanText(input.phone, 20);
  if (phone == null || (phone && !/^[0-9+().\-\s]+$/.test(phone))) throw new OrderError("That phone number doesn't look right.");
  const pickupNote = input.pickupNote == null || input.pickupNote === "" ? "" : cleanText(input.pickupNote, 240);
  if (pickupNote == null) throw new OrderError("Shorten the pickup note.");
  const priced = await priceCart(Array.isArray(input.items) ? input.items : [], "TRUCK", 1);
  const day = businessDate(priced.settings?.timeZone || "America/Chicago");
  const token = randomBytes(32).toString("base64url");
  const created = await prisma.$transaction(async (tx) => {
    const counter = await tx.counter.update({ where: { id: "ticket" }, data: { value: { increment: 1 } } });
    return tx.order.create({
      data: {
        id: randomUUID(),
        ticketNumber: counter.value,
        accessToken: token,
        customerName,
        phone: phone || null,
        pickupNote,
        channel: "TRUCK",
        source: "SITE",
        status: "RECEIVED",
        grossCents: priced.grossCents,
        taxCents: priced.tax,
        feeCents: priced.fees,
        netCents: priced.net,
        costCents: priced.costCents,
        totalCents: priced.totalCents,
        items: priced.lines,
        businessDate: day,
      },
    });
  });
  publishOrders();
  void notifyNewOrder(created).catch(() => undefined);
  return {
    ticket: `CG-${created.ticketNumber}`,
    token,
    status: "received",
    grossCents: created.grossCents,
    taxCents: created.taxCents,
    totalCents: created.totalCents,
  };
}

export async function createManualSale(input: {
  channel: Channel;
  customerName: string;
  businessDate: string;
  orderCount: number;
  items: unknown[];
  note: string;
  employeeId?: string | null;
}) {
  if (input.channel === "TRUCK") throw new OrderError("Truck orders come in from the site.");
  const priced = await priceCart(input.items, input.channel, Math.max(1, input.orderCount));
  const token = randomBytes(32).toString("base64url");
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const created = await prisma.$transaction(async (tx) => {
    const counter = await tx.counter.update({ where: { id: "ticket" }, data: { value: { increment: 1 } } });
    return tx.order.create({
      data: {
        id: randomUUID(),
        ticketNumber: counter.value,
        accessToken: token,
        customerName: input.customerName,
        pickupNote: input.note,
        channel: input.channel,
        source: "MANUAL",
        status: "COMPLETED",
        orderCount: Math.max(1, input.orderCount),
        grossCents: priced.grossCents,
        taxCents: priced.tax,
        feeCents: priced.fees,
        netCents: priced.net,
        costCents: priced.costCents,
        totalCents: priced.totalCents,
        stockDeducted: true,
        items: priced.lines,
        businessDate: input.businessDate,
      },
    });
  });
  const usage = priced.lines.flatMap((line) => line.usage);
  await applyUsage(usage, "deduct", {
    orderId: created.id,
    employeeId: input.employeeId,
    businessDate: input.businessDate,
    note: `Logged ${created.channel} sale CG-${created.ticketNumber}`,
  });
  if (settings?.stockDeductOn) {
    /* stock already applied because the sale is complete */
  }
  publishOrders();
  return presentOrder(created);
}

export async function getOrderByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const order = await prisma.order.findUnique({ where: { accessToken: token } });
  return order ? presentOrder(order) : null;
}

export async function listRecentOrders() {
  const since = new Date(Date.now() - 36 * 60 * 60 * 1000);
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: "asc" },
    take: 150,
  });
  return orders.map(presentOrder);
}

export async function advanceOrder(id: string, next: string, employeeId?: string | null) {
  const status = next.toUpperCase() as OrderStatus;
  if (!["PREPARING", "READY", "COMPLETED", "CANCELLED"].includes(status)) return "illegal" as const;
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return "missing" as const;
  if (!NEXT[order.status].includes(status)) return "illegal" as const;
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const shouldDeduct = !order.stockDeducted && status === settings?.stockDeductOn;
  const shouldRestore = order.stockDeducted && status === "CANCELLED";
  const lines = asLines(order.items);
  if (shouldDeduct) {
    await applyUsage(lines.flatMap((line) => line.usage ?? []), "deduct", {
      orderId: order.id,
      employeeId,
      businessDate: order.businessDate,
      note: `Ticket CG-${order.ticketNumber}`,
    });
  }
  if (shouldRestore) {
    await applyUsage(lines.flatMap((line) => line.usage ?? []), "restore", {
      orderId: order.id,
      employeeId,
      businessDate: order.businessDate,
      note: `Cancelled CG-${order.ticketNumber}`,
    });
  }
  const updated = await prisma.order.update({
    where: { id },
    data: {
      status,
      stockDeducted: shouldRestore ? false : shouldDeduct ? true : order.stockDeducted,
    },
  });
  publishOrders();
  return presentOrder(updated);
}
