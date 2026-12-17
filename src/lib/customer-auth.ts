import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { randomCustomerCode } from "./customer-code";
import { isTrailerCode } from "./trailer";
import { TERMS_VERSION } from "./terms";
import { isHttps } from "./http";

const COOKIE = "cg_customer";
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

export class AccountError extends Error {}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readCustomerToken(req: Request): string | null {
  const header = req.headers.get("cookie") ?? "";
  const parts = header.split(";").map((part) => part.trim());
  const row = parts.find((part) => part.startsWith(`${COOKIE}=`));
  if (!row) return null;
  const value = row.slice(COOKIE.length + 1);
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function customerCookie(token: string, req: Request): string {
  const secure = isHttps(req) ? "; Secure" : "";
  return `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${THIRTY_DAYS_SECONDS}${secure}`;
}

export function clearCustomerCookie(req: Request): string {
  const secure = isHttps(req) ? "; Secure" : "";
  return `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export async function customerFromRequest(req: Request) {
  const token = readCustomerToken(req);
  if (!token) return null;
  const session = await prisma.customerSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { customer: true },
  });
  if (!session || session.expiresAt.getTime() <= Date.now() || session.customer.deletedAt) {
    if (session) await prisma.customerSession.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return session.customer;
}

export async function openCustomerSession(customerId: string, req: Request) {
  const token = randomBytes(32).toString("base64url");
  await prisma.customerSession.create({
    data: {
      customerId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + THIRTY_DAYS_SECONDS * 1000),
    },
  });
  return customerCookie(token, req);
}

export async function endCustomerSession(req: Request) {
  const token = readCustomerToken(req);
  if (token) {
    await prisma.customerSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  return clearCustomerCookie(req);
}

function uniqueTarget(error: unknown): string {
  if (!error || typeof error !== "object" || !("code" in error)) return "";
  if ((error as { code?: string }).code !== "P2002") return "";
  const meta = (error as { meta?: { target?: unknown } }).meta;
  return JSON.stringify(meta?.target ?? "").toLowerCase();
}

export async function registerCustomer(input: { email: string; password: string; acceptTerms: boolean }) {
  const email = input.email.trim().toLowerCase();
  if (!input.acceptTerms) throw new AccountError("Agree to the Terms of Service and Privacy Policy to create an account.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AccountError("That email doesn't look right.");
  if (input.password.length < 8) throw new AccountError("Use a password of at least 8 characters.");
  const passwordHash = await bcrypt.hash(input.password, 10);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await prisma.customer.create({
        data: {
          email,
          passwordHash,
          code: randomCustomerCode(),
          termsAcceptedAt: new Date(),
          termsVersion: TERMS_VERSION,
        },
      });
    } catch (error) {
      const target = uniqueTarget(error);
      if (target.includes("email")) throw new AccountError("That email already has an account. Sign in instead.");
      if (target.includes("code")) continue;
      throw error;
    }
  }
  throw new AccountError("Couldn't create that account. Try again.");
}

export function publicCustomer(customer: { email: string | null; code: string; pointsBalance: number }) {
  return { email: customer.email ?? "", code: customer.code, pointsBalance: customer.pointsBalance };
}

export async function deleteOwnAccount(customer: { id: string; code?: string; passwordHash: string; deletedAt: Date | null }, confirm: string) {
  if (customer.code && isTrailerCode(customer.code)) throw new AccountError("The trailer account can't be deleted.");
  if (customer.deletedAt) throw new AccountError("This account is already closed.");
  const typed = confirm === "DELETE";
  const passwordOk = !typed && confirm.length > 0 && customer.passwordHash.length > 0 && (await bcrypt.compare(confirm, customer.passwordHash));
  if (!typed && !passwordOk) throw new AccountError("Type DELETE or re-enter your password.");
  await prisma.$transaction(async (tx) => {
    await tx.customerSession.deleteMany({ where: { customerId: customer.id } });
    await tx.order.updateMany({ where: { customerId: customer.id }, data: { customerName: "" } });
    await tx.customer.update({
      where: { id: customer.id },
      data: { email: null, passwordHash: "", pointsBalance: 0, deletedAt: new Date() },
    });
  });
}

export async function loginCustomer(emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase();
  const customer = email ? await prisma.customer.findUnique({ where: { email } }) : null;
  if (!customer || customer.deletedAt || !customer.passwordHash || isTrailerCode(customer.code)) {
    throw new AccountError("Email or password is incorrect.");
  }
  const matches = await bcrypt.compare(password, customer.passwordHash);
  if (!matches) throw new AccountError("Email or password is incorrect.");
  return customer;
}
