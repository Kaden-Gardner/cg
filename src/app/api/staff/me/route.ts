import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { twilioConfigured } from "@/lib/twilio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const employee = await prisma.employee.findUnique({ where: { id: crew.employeeDbId } });
  if (!employee?.active) return json({ error: "Crew sign-in required." }, 401);
  return json({
    me: {
      id: employee.id,
      employeeId: employee.employeeId,
      name: employee.name,
      email: employee.email,
      role: employee.role,
      notifyEmail: employee.notifyEmail,
      notifyPush: employee.notifyPush,
      phone: employee.phone ?? "",
      smsActive: twilioConfigured(),
    },
  });
}

export async function PATCH(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const body = await readJson(req, 2000);
  if (!body.ok) return body.response;
  const input = body.value as { notifyEmail?: unknown; notifyPush?: unknown };
  const data: { notifyEmail?: boolean; notifyPush?: boolean } = {};
  if (typeof input.notifyEmail === "boolean") data.notifyEmail = input.notifyEmail;
  if (typeof input.notifyPush === "boolean") data.notifyPush = input.notifyPush;
  const employee = await prisma.employee.update({ where: { id: crew.employeeDbId }, data });
  return json({ notifyEmail: employee.notifyEmail, notifyPush: employee.notifyPush });
}
