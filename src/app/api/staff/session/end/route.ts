import { assertWriteOrigin, json, logSafe } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const crew = await requireCrew();
  if (!crew) return json({ ok: false }, 401);
  try {
    await prisma.employee.update({
      where: { id: crew.employeeDbId },
      data: { sessionVersion: { increment: 1 } },
    });
    return json({ ok: true });
  } catch (error) {
    logSafe(error);
    return json({ error: "Couldn't end that sign-in." }, 500);
  }
}
