import bcrypt from "bcryptjs";
import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireManager } from "@/lib/guard";
import { normalizePhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager can see the crew list." }, 403);
  const employees = await prisma.employee.findMany({ orderBy: { name: "asc" } });
  return json({
    employees: employees.map((person) => ({
      id: person.id,
      employeeId: person.employeeId,
      name: person.name,
      email: person.email,
      role: person.role,
      active: person.active,
      phone: person.phone ?? "",
      notifyEmail: person.notifyEmail,
    })),
  });
}

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager adds crew." }, 403);
  const body = await readJson(req, 4000);
  if (!body.ok) return body.response;
  const input = body.value as { employeeId?: string; name?: string; email?: string; password?: string; role?: string; phone?: string };
  const employeeId = String(input.employeeId ?? "").trim().toUpperCase();
  const email = String(input.email ?? "").trim().toLowerCase();
  const name = String(input.name ?? "").trim();
  const password = String(input.password ?? "");
  const role = input.role === "MANAGER" ? "MANAGER" : "CREW";
  if (!/^[A-Z0-9]{2,20}$/.test(employeeId)) return json({ error: "Employee ID should be 2–20 letters or numbers." }, 400);
  if (!name || !email.includes("@")) return json({ error: "Name and email are required." }, 400);
  if (password.length < 8) return json({ error: "Use a password of at least 8 characters." }, 400);
  const phoneRaw = String(input.phone ?? "").trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  if (phoneRaw && !phone) return json({ error: "Use a 10-digit mobile number." }, 400);
  try {
    await prisma.employee.create({
      data: { employeeId, email, name, role, phone, passwordHash: await bcrypt.hash(password, 10) },
    });
    return json({ ok: true }, 201);
  } catch {
    return json({ error: "That Employee ID or email is already in use." }, 400);
  }
}
