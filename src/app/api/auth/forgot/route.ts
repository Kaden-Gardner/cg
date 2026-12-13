import { createHash, randomBytes } from "node:crypto";
import { assertWriteOrigin, json, rateLimit, readJson, clientIp } from "@/lib/http";
import { sendEmail } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  if (!rateLimit(`forgot:${clientIp(req)}`, 8, 15 * 60 * 1000)) {
    return json({ error: "Wait a few minutes and try again." }, 429);
  }
  const body = await readJson(req, 2000);
  if (!body.ok) return body.response;
  const email = String((body.value as { email?: unknown })?.email ?? "").trim().toLowerCase();
  const configured = Boolean((process.env.RESEND_API_KEY || process.env.SMTP_HOST) && (process.env.EMAIL_FROM || process.env.SMTP_FROM));
  if (!configured || !process.env.AUTH_URL) {
    return json({
      ok: false,
      message: "Password email isn't set up yet. A manager can reset your password from the crew deck.",
    });
  }
  const employee = email ? await prisma.employee.findUnique({ where: { email } }) : null;
  if (employee?.active) {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await prisma.passwordReset.create({
      data: { employeeId: employee.id, tokenHash, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    });
    await sendEmail(
      employee.email,
      "Reset your Captain G's crew password",
      `Open this link within an hour to choose a new password:\n${process.env.AUTH_URL}/staff/reset?token=${token}`,
    );
  }
  return json({ ok: true, message: "If that email is on the crew list, a reset link is on its way." });
}
