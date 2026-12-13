import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const body = await readJson(req, 4000);
  if (!body.ok) return body.response;
  const token = String((body.value as { token?: unknown })?.token ?? "");
  const password = String((body.value as { password?: unknown })?.password ?? "");
  if (password.length < 8) return json({ error: "Use at least 8 characters." }, 400);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const reset = await prisma.passwordReset.findUnique({ where: { tokenHash } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
    return json({ error: "That reset link has expired. Ask for a new one." }, 400);
  }
  await prisma.employee.update({
    where: { id: reset.employeeId },
    data: { passwordHash: await bcrypt.hash(password, 10) },
  });
  await prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } });
  return json({ ok: true });
}
