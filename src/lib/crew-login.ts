import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { maskPhone } from "./phone";
import { checkVerifyCode, sendVerifyCode, twilioConfigured } from "./twilio";

const TEN_MINUTES = 10 * 60 * 1000;
const MAX_SENDS = 3;
const MAX_ATTEMPTS = 5;

export function hashProof(proof: string): string {
  return createHash("sha256").update(proof).digest("hex");
}

export async function findActiveCrew(raw: string) {
  const value = raw.trim();
  if (!value) return null;
  return prisma.employee.findFirst({
    where: {
      active: true,
      OR: [{ employeeId: value.toUpperCase() }, { email: value.toLowerCase() }],
    },
  });
}

export type CrewChallenge =
  | { ok: true; next: "session"; warning?: string; proof?: string }
  | { ok: true; next: "code"; challengeId: string; phoneMask: string }
  | { ok: false; status: number; error: string };

export async function startCrewChallenge(employeeIdRaw: string, password: string): Promise<CrewChallenge> {
  const employee = await findActiveCrew(employeeIdRaw);
  const matches = employee ? await bcrypt.compare(password, employee.passwordHash) : false;
  if (!employee || !matches) {
    return { ok: false, status: 401, error: "Employee ID or password is incorrect." };
  }
  if (!twilioConfigured()) return { ok: true, next: "session" };
  if (!employee.phone) {
    if (employee.role === "MANAGER") {
      return {
        ok: true,
        next: "session",
        warning: "SMS verification is on, but your phone isn't on file. Sign-in used your password only. Add your number in Team.",
      };
    }
    return { ok: false, status: 403, error: "Ask a manager to add your phone number before you can sign in." };
  }

  const recent = await prisma.crewLoginChallenge.count({
    where: { employeeId: employee.id, createdAt: { gte: new Date(Date.now() - TEN_MINUTES) } },
  });
  if (recent >= MAX_SENDS) {
    return { ok: false, status: 429, error: "Too many codes were sent. Wait 10 minutes and try again." };
  }

  const sent = await sendVerifyCode(employee.phone);
  if (!sent.ok) return { ok: false, status: 503, error: "The text message didn't send. Try again in a minute." };

  const challenge = await prisma.crewLoginChallenge.create({
    data: { employeeId: employee.id, expiresAt: new Date(Date.now() + TEN_MINUTES) },
  });
  return { ok: true, next: "code", challengeId: challenge.id, phoneMask: maskPhone(employee.phone) };
}

export async function verifyCrewChallenge(challengeId: string, code: string): Promise<CrewChallenge> {
  if (!/^[a-z0-9]{8,40}$/i.test(challengeId)) {
    return { ok: false, status: 400, error: "That code expired. Request a new one." };
  }
  const challenge = await prisma.crewLoginChallenge.findUnique({
    where: { id: challengeId },
    include: { employee: true },
  });
  if (!challenge || challenge.consumedAt || challenge.approvedAt || challenge.expiresAt.getTime() <= Date.now()) {
    return { ok: false, status: 400, error: "That code expired. Request a new one." };
  }
  if (!challenge.employee.active) {
    return { ok: false, status: 401, error: "Employee ID or password is incorrect." };
  }
  const trimmed = code.trim();
  if (!/^\d{6}$/.test(trimmed)) return { ok: false, status: 400, error: "Enter the 6-digit code from the text." };

  const updated = await prisma.crewLoginChallenge.update({
    where: { id: challenge.id },
    data: { attempts: { increment: 1 } },
  });
  if (updated.attempts > MAX_ATTEMPTS) {
    return { ok: false, status: 429, error: "Too many tries. Request a new code." };
  }
  if (!challenge.employee.phone) {
    return { ok: false, status: 403, error: "Ask a manager to add your phone number before you can sign in." };
  }
  const checked = await checkVerifyCode(challenge.employee.phone, trimmed);
  if (!checked.ok) return { ok: false, status: 401, error: "That code isn't right." };

  const proof = randomBytes(32).toString("base64url");
  await prisma.crewLoginChallenge.update({
    where: { id: challenge.id },
    data: { approvedAt: new Date(), proofHash: hashProof(proof) },
  });
  return { ok: true, next: "session", proof };
}

export async function consumeLoginProof(employeeDbId: string, proof: string): Promise<boolean> {
  if (!proof || proof.length < 20) return false;
  const claim = await prisma.crewLoginChallenge.updateMany({
    where: {
      employeeId: employeeDbId,
      proofHash: hashProof(proof),
      consumedAt: null,
      approvedAt: { not: null },
      expiresAt: { gt: new Date() },
    },
    data: { consumedAt: new Date() },
  });
  return claim.count === 1;
}
