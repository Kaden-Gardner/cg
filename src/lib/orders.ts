import { randomBytes, randomUUID } from "node:crypto";
import type { Channel, OrderStatus, Prisma } from "@prisma/client";
import { channelFeeCents, orderNetCents, taxCents } from "./money";
import { applyUsage, costSelection, resolveUsage } from "./inventory";
import { quote } from "./pricing";
import { prisma, dec } from "./prisma";
import { toMenuItem } from "./menu-record";
import { cleanText } from "./text";
import type { LineSnapshot, OrderStatus as PublicStatus, StatusEvent } from "./types";
import { businessDate, isIsoDate, TRUCK_TIME_ZONE } from "./dates";
import { publishOrders } from "./events";
import { notifyNewOrder } from "./notify";
import { planStockAction } from "./stock";
import { applyCompletionLoyalty, pointsEffect, reverseOrderPoints, type LoyaltyInput } from "./loyalty";
import { formatTicket, parseTicketQuery, TICKET_SPACE } from "./ticket";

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
  refunded?: boolean;
  stockDeducted?: boolean;
  customerCode?: string | null;
  pointsAwarded?: number;
  pointsRedeemed?: number;
  pointsReversed?: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  const status = (order.refunded ? "refunded" : order.status.toLowerCase()) as PublicStatus;
  return {
    id: order.id,
    ticket: formatTicket(order.ticketNumber),
    status,
    refunded: Boolean(order.refunded),
    stockDeducted: Boolean(order.stockDeducted),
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
    customerCode: order.customerCode ?? "",
    pointsAwarded: order.pointsAwarded ?? 0,
    pointsRedeemed: order.pointsRedeemed ?? 0,
    pointsReversed: Boolean(order.pointsReversed),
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
  const tax = settings?.salesTaxEnabled ? taxCents(grossCents, dec(settings.salesTaxPercent)) : 0;
  const fees = channelFeeCents(grossCents, orderCount, {
    commissionPercent: dec(fee?.commissionPercent),
    flatFeeCents: fee?.flatFeeCents ?? 0,
    processingPercent: dec(fee?.processingPercent),
    processingFlatCents: fee?.processingFlatCents ?? 0,
  });
  const net = orderNetCents(grossCents, tax, fees);
  return { lines, grossCents, costCents, tax, fees, net, totalCents: grossCents + tax, settings };
}

export async function allocateTicketNumber(tx: Prisma.TransactionClient): Promise<number> {
  for (let attempt = 0; attempt < TICKET_SPACE; attempt += 1) {
    const rows = await tx.$queryRaw<Array<{ issued: number }>>`
      UPDATE "Counter"
      SET "value" = ("value" + 1) % ${TICKET_SPACE}
      WHERE "id" = 'ticket'
      RETURNING ("value" + ${TICKET_SPACE} - 1) % ${TICKET_SPACE} AS issued
    `;
    const issued = Number(rows[0]?.issued);
    if (!Number.isInteger(issued)) throw new OrderError("Ticket numbers aren't ready.");
    const taken = await tx.order.findUnique({ where: { ticketNumber: issued }, select: { id: true } });
    if (!taken) return issued;
  }
  throw new OrderError("Every ticket number from 0000 to FFFF is already in use.");
}

export async function createSiteOrder(
  body: unknown,
  actor: { customerId: string } | { guestVisitId: string; guestNumber: number },
) {
  if (!("customerId" in actor) && !("guestVisitId" in actor)) throw new OrderError("Sign in, or continue as a guest, to send a pickup order.");
  if (!body || typeof body !== "object") throw new OrderError("That order couldn't be read.");
  const input = body as { customerName?: unknown; phone?: unknown; pickupNote?: unknown; items?: unknown };
  const customerName = cleanText(input.customerName, 60);
  if (!customerName) throw new OrderError("Add a name for the ticket.");
  const phone = input.phone == null || input.phone === "" ? "" : cleanText(input.phone, 20);
  if (phone == null || (phone && !/^[0-9+().\-\s]+$/.test(phone))) throw new OrderError("That phone number doesn't look right.");
  const pickupNote = input.pickupNote == null || input.pickupNote === "" ? "" : cleanText(input.pickupNote, 240);
  if (pickupNote == null) throw new OrderError("Shorten the pickup note.");
  const priced = await priceCart(Array.isArray(input.items) ? input.items : [], "TRUCK", 1);
  const day = businessDate(priced.settings?.timeZone || TRUCK_TIME_ZONE);
  const token = randomBytes(32).toString("base64url");
  const created = await prisma.$transaction(async (tx) => {
    const ticketNumber = await allocateTicketNumber(tx);
    const created = await tx.order.create({
      data: {
        id: randomUUID(),
        ticketNumber,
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
        customerId: "customerId" in actor ? actor.customerId : null,
        guestVisitId: "guestVisitId" in actor ? actor.guestVisitId : null,
        guestNumber: "guestNumber" in actor ? actor.guestNumber : null,
        items: priced.lines,
        businessDate: day,
      },
    });
    await tx.orderEvent.create({
      data: { orderId: created.id, status: "RECEIVED", note: "Order placed" },
    });
    return created;
  });
  publishOrders();
  void notifyNewOrder(created).catch(() => undefined);
  return {
    ticket: formatTicket(created.ticketNumber),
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
  const created = await prisma.$transaction(async (tx) => {
    const ticketNumber = await allocateTicketNumber(tx);
    const order = await tx.order.create({
      data: {
        id: randomUUID(),
        ticketNumber,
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
        stockDeducted: false,
        items: priced.lines,
        businessDate: input.businessDate,
      },
    });
    await applyUsage(tx, priced.lines.flatMap((line) => line.usage), "deduct", {
      orderId: order.id,
      employeeId: input.employeeId,
      businessDate: input.businessDate,
      note: `Logged ${order.channel} sale ${formatTicket(order.ticketNumber)}`,
    });
    await tx.order.update({ where: { id: order.id }, data: { stockDeducted: true } });
    await tx.orderEvent.create({
      data: { orderId: order.id, status: "COMPLETED", note: "Logged sale", employeeId: input.employeeId ?? null },
    });
    return tx.order.findUniqueOrThrow({ where: { id: order.id } });
  });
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

export async function advanceOrder(id: string, next: string, employeeId?: string | null, loyalty?: LoyaltyInput) {
  const requested = next.toLowerCase();
  const markRefunded = requested === "refunded";
  const status = (markRefunded ? "CANCELLED" : requested.toUpperCase()) as OrderStatus;
  if (!["PREPARING", "READY", "COMPLETED", "CANCELLED"].includes(status)) return "illegal" as const;

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id } });
    if (!order) return "missing" as const;
    if (markRefunded && order.status !== "COMPLETED") return "illegal" as const;
    const settings = await tx.settings.findUnique({ where: { id: 1 } });
    const action = planStockAction({
      from: order.status,
      to: status,
      stockDeducted: order.stockDeducted,
      deductOn: settings?.stockDeductOn ?? "COMPLETED",
    });
    if (action === "illegal") return "illegal" as const;
    const usage = await resolveUsage(tx, asLines(order.items));
    const refunded = markRefunded ? true : order.refunded;

    if (action === "deduct") {
      const claim = await tx.order.updateMany({
        where: { id: order.id, status: order.status, stockDeducted: false },
        data: { status, stockDeducted: true, refunded },
      });
      if (claim.count !== 1) return "illegal" as const;
      const prior = await tx.inventoryAdjustment.findFirst({
        where: { orderId: order.id, reason: "ORDER" },
        select: { id: true },
      });
      if (!prior) {
        await applyUsage(tx, usage, "deduct", {
          orderId: order.id,
          employeeId,
          businessDate: order.businessDate,
          note: `Ticket ${formatTicket(order.ticketNumber)}`,
        });
      }
    } else if (action === "restore") {
      const claim = await tx.order.updateMany({
        where: { id: order.id, status: order.status, stockDeducted: true },
        data: { status, stockDeducted: false, refunded },
      });
      if (claim.count !== 1) return "illegal" as const;
      await applyUsage(tx, usage, "restore", {
        orderId: order.id,
        employeeId,
        businessDate: order.businessDate,
        note: markRefunded ? `Refunded ${formatTicket(order.ticketNumber)}` : `Cancelled ${formatTicket(order.ticketNumber)}`,
      });
    } else {
      const claim = await tx.order.updateMany({
        where: { id: order.id, status: order.status },
        data: { status, refunded },
      });
      if (claim.count !== 1) return "illegal" as const;
    }

    let loyaltyNote = "";
    if (status === "COMPLETED") {
      loyaltyNote = await applyCompletionLoyalty(tx, order, loyalty, employeeId);
    }
    if (status === "CANCELLED") await reverseOrderPoints(tx, order.id, employeeId);
    const hadPoints = order.pointsAwarded > 0 || order.pointsRedeemed > 0;
    const note = markRefunded
      ? hadPoints ? "Refunded · points reversed" : "Refunded"
      : status === "CANCELLED"
        ? hadPoints ? "Cancelled · points reversed" : "Cancelled"
        : loyaltyNote;

    await tx.orderEvent.create({
      data: { orderId: order.id, status, note, employeeId: employeeId ?? null },
    });
    const updated = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    return presentOrder(updated);
  });

  if (result !== "missing" && result !== "illegal") publishOrders();
  return result;
}

export async function listOrderHistory(query: {
  q?: string;
  status?: string;
  from?: string;
  to?: string;
  cursor?: string;
  take?: number;
}) {
  const take = Math.min(50, Math.max(1, query.take ?? 25));
  const where: Prisma.OrderWhereInput = {};
  if ((query.from && isIsoDate(query.from)) || (query.to && isIsoDate(query.to))) {
    where.businessDate = {
      ...(query.from && isIsoDate(query.from) ? { gte: query.from } : {}),
      ...(query.to && isIsoDate(query.to) ? { lte: query.to } : {}),
    };
  }
  const status = query.status?.toLowerCase() ?? "";
  if (status === "refunded") where.refunded = true;
  else if (status === "cancelled") {
    where.status = "CANCELLED";
    where.refunded = false;
  } else if (status === "received" || status === "preparing" || status === "ready" || status === "completed") {
    where.status = status.toUpperCase() as OrderStatus;
  }
  const q = query.q?.trim() ?? "";
  if (q) {
    const ticketNumber = parseTicketQuery(q);
    where.OR = [
      { customerName: { contains: q, mode: "insensitive" } },
      { customerCode: { contains: q.replace(/[\s-]/g, "").toUpperCase(), mode: "insensitive" } },
      ...(ticketNumber != null ? [{ ticketNumber }] : []),
    ];
  }
  if (query.cursor) {
    const cursorOrder = await prisma.order.findUnique({
      where: { id: query.cursor },
      select: { id: true, createdAt: true },
    });
    if (cursorOrder) {
      const cursor: Prisma.OrderWhereInput = {
        OR: [
          { createdAt: { lt: cursorOrder.createdAt } },
          { createdAt: cursorOrder.createdAt, id: { lt: cursorOrder.id } },
        ],
      };
      where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []), cursor];
    }
  }
  const rows = await prisma.order.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
  });
  const hasMore = rows.length > take;
  const page = hasMore ? rows.slice(0, take) : rows;
  return {
    orders: page.map(presentOrder),
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
  };
}

export function buildTimeline(
  order: { status: OrderStatus; refunded: boolean; createdAt: Date; updatedAt: Date },
  events: { status: OrderStatus; note: string; createdAt: Date; employee: { name: string } | null }[],
): StatusEvent[] {
  if (events.length === 0) {
    const placed: StatusEvent = { status: "received", note: "Order placed", at: order.createdAt.toISOString(), employeeName: "" };
    if (order.status === "RECEIVED" && !order.refunded) return [placed];
    return [
      placed,
      {
        status: order.refunded ? "refunded" : (order.status.toLowerCase() as PublicStatus),
        note: order.refunded ? "Refunded" : "",
        at: order.updatedAt.toISOString(),
        employeeName: "",
      },
    ];
  }
  return events.map((event) => ({
    status: event.note === "Refunded" ? "refunded" : (event.status.toLowerCase() as PublicStatus),
    note: event.note,
    at: event.createdAt.toISOString(),
    employeeName: event.employee?.name ?? "",
  }));
}

export async function getOrderDetail(id: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: { events: { orderBy: { createdAt: "asc" }, include: { employee: true } } },
  });
  if (!order) return null;
  const movements = await prisma.inventoryAdjustment.findMany({
    where: { orderId: order.id },
    orderBy: { createdAt: "asc" },
    include: { inventoryItem: true },
  });
  return {
    order: presentOrder(order),
    timeline: buildTimeline(order, order.events),
    movements: movements.map((row) => ({
      id: row.id,
      name: row.inventoryItem.name,
      unit: row.inventoryItem.unit,
      delta: dec(row.delta),
      quantityAfter: dec(row.quantityAfter),
      reason: row.reason,
      note: row.note,
      at: row.createdAt.toISOString(),
    })),
  };
}

async function eraseOrder(tx: Prisma.TransactionClient, id: string, employeeId?: string | null) {
  const order = await tx.order.findUnique({ where: { id }, include: { ledger: true } });
  if (!order) return false;
  const actor = employeeId
    ? await tx.employee.findUnique({ where: { id: employeeId }, select: { name: true } })
    : null;
  const who = actor?.name || "Crew";
  const label = formatTicket(order.ticketNumber);
  const nets = pointsEffect(order.ledger);
  for (const [customerId, net] of nets) {
    if (net === 0) continue;
    await tx.customer.update({
      where: { id: customerId },
      data: { pointsBalance: { decrement: net } },
    });
  }
  const priorMoves = await tx.inventoryAdjustment.findMany({ where: { orderId: order.id } });
  if (order.stockDeducted) {
    const usage = await resolveUsage(tx, asLines(order.items));
    await applyUsage(tx, usage, "restore", {
      orderId: order.id,
      employeeId,
      businessDate: order.businessDate,
      note: `Deleted ${label} by ${who}`,
    });
  }
  for (const move of priorMoves) {
    const note = `${move.note}${move.note ? " · " : ""}Deleted ${label} by ${who}`.slice(0, 240);
    await tx.inventoryAdjustment.update({ where: { id: move.id }, data: { orderId: null, note } });
  }
  await tx.inventoryAdjustment.updateMany({ where: { orderId: order.id }, data: { orderId: null } });
  await tx.order.delete({ where: { id: order.id } });
  return true;
}

export async function deleteOrder(id: string, employeeId?: string | null) {
  const deleted = await prisma.$transaction((tx) => eraseOrder(tx, id, employeeId));
  if (deleted) publishOrders();
  return deleted ? "deleted" : "missing";
}

export async function deleteOrders(input: { ids: string[] | "all"; employeeId?: string | null }) {
  const result = await prisma.$transaction(async (tx) => {
    const orders = input.ids === "all"
      ? await tx.order.findMany({ select: { id: true } })
      : await tx.order.findMany({ where: { id: { in: input.ids } }, select: { id: true } });
    for (const order of orders) await eraseOrder(tx, order.id, input.employeeId);
    let resetTicket = false;
    if (input.ids === "all" && (await tx.order.count()) === 0) {
      await tx.counter.update({ where: { id: "ticket" }, data: { value: 0 } });
      resetTicket = true;
    }
    return { deleted: orders.length, resetTicket };
  });
  publishOrders();
  return result;
}

const OPEN_STATUSES = ["RECEIVED", "PREPARING", "READY"] as const;

export async function listOpenTickets(where: Prisma.OrderWhereInput) {
  const orders = await prisma.order.findMany({
    where: { AND: [where, { refunded: false, status: { in: [...OPEN_STATUSES] } }] },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return orders.map((order) => {
    const presented = presentOrder(order);
    return {
      id: presented.id,
      ticket: presented.ticket,
      status: presented.status,
      customerName: presented.customerName,
      totalCents: presented.totalCents,
      createdAt: presented.createdAt,
      items: presented.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        lineCents: item.lineCents,
        details: item.details,
      })),
    };
  });
}

export async function resetTicketCounter() {
  await prisma.counter.update({ where: { id: "ticket" }, data: { value: 0 } });
  return formatTicket(0);
}
