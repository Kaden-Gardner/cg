import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const body = await readJson(req, 8000);
  if (!body.ok) return body.response;
  const sub = body.value as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys.auth) return json({ error: "That push subscription is incomplete." }, 400);
  await prisma.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    update: { employeeId: crew.employeeDbId, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    create: { employeeId: crew.employeeDbId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
  });
  await prisma.employee.update({ where: { id: crew.employeeDbId }, data: { notifyPush: true } });
  return json({ ok: true });
}
