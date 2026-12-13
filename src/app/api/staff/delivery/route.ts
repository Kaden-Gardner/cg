import type { Channel } from "@prisma/client";
import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireManager } from "@/lib/guard";
import { createManualSale, OrderError } from "@/lib/orders";

const CHANNELS = new Set(["DOORDASH", "UBER_EATS", "GRUBHUB", "OTHER"]);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager logs delivery sales." }, 403);
  const body = await readJson(req, 20000);
  if (!body.ok) return body.response;
  const input = body.value as {
    channel?: string;
    businessDate?: string;
    customerName?: string;
    orderCount?: number;
    note?: string;
    items?: unknown[];
  };
  if (!input.channel || !CHANNELS.has(input.channel)) return json({ error: "Choose a delivery channel." }, 400);
  if (!input.businessDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.businessDate)) return json({ error: "Choose the date." }, 400);
  try {
    const order = await createManualSale({
      channel: input.channel as Channel,
      customerName: String(input.customerName || "Delivery sales").slice(0, 60),
      businessDate: input.businessDate,
      orderCount: Math.max(1, Number(input.orderCount) || 1),
      items: Array.isArray(input.items) ? input.items : [],
      note: String(input.note ?? "").slice(0, 240),
      employeeId: manager.employeeDbId,
    });
    return json({ order }, 201);
  } catch (error) {
    if (error instanceof OrderError) return json({ error: error.message }, 400);
    return json({ error: "Couldn't log that sale." }, 500);
  }
}
