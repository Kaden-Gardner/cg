import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { isIsoDate } from "@/lib/dates";
import { prisma, dec } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const date = new URL(req.url).searchParams.get("date") ?? "";
  if (!isIsoDate(date)) return json({ error: "Choose a date." }, 400);
  const rows = await prisma.inventoryDayUse.findMany({
    where: { businessDate: date },
    include: { employee: true },
  });
  return json({
    entries: rows.map((row) => ({
      id: row.id,
      itemId: row.inventoryItemId,
      containers: dec(row.containers),
      employeeName: row.employee?.name ?? "",
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}

export async function PUT(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const body = await readJson(req, 80000);
  if (!body.ok) return body.response;
  const input = body.value as { date?: string; entries?: { itemId?: string; containers?: number | null }[] };
  if (!input.date || !isIsoDate(input.date)) return json({ error: "Choose a date." }, 400);
  if (!Array.isArray(input.entries)) return json({ error: "Send the day's containers." }, 400);
  const items = await prisma.inventoryItem.findMany({ where: { active: true }, select: { id: true } });
  const known = new Set(items.map((item) => item.id));
  for (const entry of input.entries) {
    const itemId = String(entry.itemId ?? "");
    if (!known.has(itemId)) continue;
    const containers = entry.containers;
    if (typeof containers !== "number" || Number.isNaN(containers)) {
      await prisma.inventoryDayUse.deleteMany({ where: { inventoryItemId: itemId, businessDate: input.date } });
      continue;
    }
    const amount = Number(containers);
    if (!(amount >= 0)) return json({ error: "Containers can't be negative." }, 400);
    await prisma.inventoryDayUse.upsert({
      where: { inventoryItemId_businessDate: { inventoryItemId: itemId, businessDate: input.date } },
      update: { containers: amount, employeeId: crew.employeeDbId },
      create: { inventoryItemId: itemId, businessDate: input.date, containers: amount, employeeId: crew.employeeDbId },
    });
  }
  return json({ ok: true });
}
