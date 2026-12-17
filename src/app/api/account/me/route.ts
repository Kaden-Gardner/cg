import { customerFromRequest } from "@/lib/customer-auth";
import { json, logSafe } from "@/lib/http";
import { presentOrder } from "@/lib/orders";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const customer = await customerFromRequest(req);
    if (!customer) return json({ error: "Sign in to see your account." }, 401);
    const [orders, ledger] = await Promise.all([
      prisma.order.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.pointsLedger.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { order: { select: { ticketNumber: true } } },
      }),
    ]);
    return json({
      customer: {
        name: customer.name,
        email: customer.email,
        code: customer.code,
        pointsBalance: customer.pointsBalance,
      },
      orders: orders.map((order) => {
        const presented = presentOrder(order);
        return {
          ticket: presented.ticket,
          status: presented.status,
          createdAt: presented.createdAt,
          totalCents: presented.totalCents,
          items: presented.items.map((item) => ({
            name: item.name,
            quantity: item.quantity,
            lineCents: item.lineCents,
            details: item.details,
          })),
          customerCode: presented.customerCode,
          pointsAwarded: presented.pointsAwarded,
          pointsRedeemed: presented.pointsRedeemed,
          pointsReversed: presented.pointsReversed,
        };
      }),
      ledger: ledger.map((row) => ({
        id: row.id,
        kind: row.kind,
        points: row.points,
        note: row.note,
        ticket: `CG-${row.order.ticketNumber}`,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't load your account." }, 500);
  }
}
