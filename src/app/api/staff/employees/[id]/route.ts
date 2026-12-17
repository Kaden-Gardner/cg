import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireManager } from "@/lib/guard";
import { normalizePhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager updates crew." }, 403);
  const body = await readJson(req, 4000);
  if (!body.ok) return body.response;
  const { id } = await context.params;
  const input = body.value as { name?: string; email?: string; role?: string; active?: boolean; resetPassword?: boolean; phone?: string };
  const person = await prisma.employee.findUnique({ where: { id } });
  if (!person) return json({ error: "That person isn't on the crew list." }, 404);
  if (input.active === false && person.role === "MANAGER") {
    const managers = await prisma.employee.count({ where: { role: "MANAGER", active: true } });
    if (managers <= 1) return json({ error: "Keep at least one active manager." }, 400);
  }
  const data: { name?: string; email?: string; role?: "MANAGER" | "CREW"; active?: boolean; passwordHash?: string; phone?: string | null } = {};
  if (typeof input.name === "string" && input.name.trim()) data.name = input.name.trim();
  if (typeof input.email === "string" && input.email.includes("@")) data.email = input.email.trim().toLowerCase();
  if (input.role === "MANAGER" || input.role === "CREW") data.role = input.role;
  if (typeof input.active === "boolean") data.active = input.active;
  if (typeof input.phone === "string") {
    const trimmed = input.phone.trim();
    if (!trimmed) data.phone = null;
    else {
      const phone = normalizePhone(trimmed);
      if (!phone) return json({ error: "Use a 10-digit mobile number." }, 400);
      data.phone = phone;
    }
  }
  let temporaryPassword: string | undefined;
  if (input.resetPassword) {
    temporaryPassword = randomBytes(9).toString("base64url");
    data.passwordHash = await bcrypt.hash(temporaryPassword, 10);
  }
  await prisma.employee.update({ where: { id }, data });
  return json({ ok: true, temporaryPassword });
}
