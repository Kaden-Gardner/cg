import type { Prisma } from "@prisma/client";
import { normalizeCustomerCode } from "./customer-code";
import { isTrailerCode, TRAILER_NAME } from "./trailer";
import { awardPointsForLines, choosePointsAction, earnLinesFromItems, lineChargeCents, redemptionPlan, type EarnLine } from "./points";
import { formatTicket } from "./ticket";

type Tx = Prisma.TransactionClient;

export function pointsEffect(rows: { customerId: string; kind: string; points: number }[]): Map<string, number> {
  const nets = new Map<string, number>();
  for (const row of rows) {
    const earned = row.kind === "AWARD" || row.kind === "REDEEM_REVERSAL";
    const delta = earned ? row.points : -row.points;
    nets.set(row.customerId, (nets.get(row.customerId) ?? 0) + delta);
  }
  return nets;
}

export class PointsRejected extends Error {
  balance: number;
  needed: number;
  shortfall: number;

  constructor(message: string, balance = 0, needed = 0, shortfall = 0) {
    super(message);
    this.name = "PointsRejected";
    this.balance = balance;
    this.needed = needed;
    this.shortfall = shortfall;
  }
}

export type LoyaltyInput = {
  customerCode?: string;
  awardPoints?: boolean;
  usePoints?: boolean;
  promoPoints?: boolean;
};

function redemptionLines(lines: EarnLine[]) {
  return lines.map((line) => ({ lineCents: lineChargeCents(line) }));
}

export async function applyCompletionLoyalty(
  tx: Tx,
  order: { id: string; ticketNumber: number; totalCents: number; items: unknown },
  input: LoyaltyInput | undefined,
  employeeId?: string | null,
): Promise<string> {
  const action = choosePointsAction({
    award: Boolean(input?.awardPoints),
    use: Boolean(input?.usePoints),
    promo: Boolean(input?.promoPoints),
  });
  const raw = input?.customerCode?.trim() ?? "";
  if (action === "conflict") throw new PointsRejected("Award points and use points can't both be checked.");
  if (action === "none" && !raw) return "";

  const code = normalizeCustomerCode(raw);
  if (!code) throw new PointsRejected("Enter the 8-character customer code.");
  const customer = await tx.customer.findUnique({ where: { code } });
  if (!customer) throw new PointsRejected("That customer code isn't on file.");
  if (customer.deletedAt) throw new PointsRejected("This customer ID is closed.");
  if (isTrailerCode(code)) {
    if (action === "use" || action === "promo") throw new PointsRejected(`${TRAILER_NAME} · 0 pts (trailer account)`);
    await tx.order.update({
      where: { id: order.id },
      data: { customerCode: code, pointsAwarded: 0, pointsRedeemed: 0 },
    });
    return `${TRAILER_NAME} · 0 pts (trailer account)`;
  }

  const settings = await tx.settings.findUnique({ where: { id: 1 } });
  if (action === "promo" && !settings?.pointsPromoEnabled) {
    throw new PointsRejected("The points promo isn't turned on.");
  }

  let awarded = 0;
  let redeemed = 0;
  let note = `Customer code ${code}`;

  const lines = earnLinesFromItems(order.items);
  if (action === "use") {
    const plan = redemptionPlan(customer.pointsBalance, redemptionLines(lines));
    if (!plan.ok) throw new PointsRejected(plan.message, plan.balance, plan.needed, plan.shortfall);
    if (plan.needed > 0) {
      const claimed = await tx.customer.updateMany({
        where: { id: customer.id, pointsBalance: { gte: plan.needed } },
        data: { pointsBalance: { decrement: plan.needed } },
      });
      if (claimed.count !== 1) {
        const fresh = await tx.customer.findUnique({ where: { id: customer.id } });
        const again = redemptionPlan(fresh?.pointsBalance ?? 0, redemptionLines(lines));
        throw new PointsRejected(again.message || "Not enough points — charge the customer", again.balance, again.needed, again.shortfall);
      }
    }
    await tx.pointsLedger.create({
      data: {
        customerId: customer.id,
        orderId: order.id,
        employeeId: employeeId ?? null,
        kind: "REDEEM",
        points: plan.needed,
        note: `Redeemed on ${formatTicket(order.ticketNumber)}`,
      },
    });
    redeemed = plan.needed;
    note = `Used ${plan.needed} points · ${code}`;
  } else if (action === "award" || action === "promo") {
    const points = awardPointsForLines(lines, {
      promo: action === "promo",
      promoPoints: settings?.pointsPromo ?? 50,
    });
    await tx.customer.update({
      where: { id: customer.id },
      data: { pointsBalance: { increment: points } },
    });
    await tx.pointsLedger.create({
      data: {
        customerId: customer.id,
        orderId: order.id,
        employeeId: employeeId ?? null,
        kind: "AWARD",
        points,
        note: action === "promo" ? `Promo on ${formatTicket(order.ticketNumber)}` : `Awarded on ${formatTicket(order.ticketNumber)}`,
      },
    });
    awarded = points;
    note = action === "promo" ? `Promo ${points} points · ${code}` : `Awarded ${points} points · ${code}`;
  }

  await tx.order.update({
    where: { id: order.id },
    data: { customerCode: code, pointsAwarded: awarded, pointsRedeemed: redeemed },
  });
  return note;
}

export async function reverseOrderPoints(tx: Tx, orderId: string, employeeId?: string | null) {
  const rows = await tx.pointsLedger.findMany({
    where: { orderId, kind: { in: ["AWARD", "REDEEM"] } },
  });
  if (rows.length === 0) return false;
  for (const row of rows) {
    const kind = row.kind === "AWARD" ? "AWARD_REVERSAL" : "REDEEM_REVERSAL";
    const existing = await tx.pointsLedger.findUnique({
      where: { orderId_kind: { orderId, kind } },
    });
    if (existing) continue;
    await tx.pointsLedger.create({
      data: {
        customerId: row.customerId,
        orderId,
        employeeId: employeeId ?? null,
        kind,
        points: row.points,
        note: row.kind === "AWARD" ? "Award reversed" : "Redemption reversed",
      },
    });
    await tx.customer.update({
      where: { id: row.customerId },
      data: {
        pointsBalance: row.kind === "AWARD" ? { decrement: row.points } : { increment: row.points },
      },
    });
  }
  await tx.order.update({ where: { id: orderId }, data: { pointsReversed: true } });
  return true;
}
