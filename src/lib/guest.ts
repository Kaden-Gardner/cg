import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { isHttps } from "./http";

export const GUEST_LIMIT = 100;
export const GUEST_MS = 12 * 60 * 60 * 1000;
const COOKIE = "cg_guest";
const LOCK = 872341;

const OPEN = ["RECEIVED", "PREPARING", "READY"] as const;

export function chooseGuestNumber(taken: Set<number>, reusableOldestFirst: number[]): number | null {
  for (let number = 1; number <= GUEST_LIMIT; number += 1) {
    if (!taken.has(number)) return number;
  }
  return reusableOldestFirst.find((number) => number >= 1 && number <= GUEST_LIMIT) ?? null;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readGuestToken(req: Request): string | null {
  const header = req.headers.get("cookie") ?? "";
  const row = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  if (!row) return null;
  try {
    return decodeURIComponent(row.slice(COOKIE.length + 1));
  } catch {
    return null;
  }
}

export function guestCookie(token: string, req: Request): string {
  const secure = isHttps(req) ? "; Secure" : "";
  return `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax${secure}`;
}

export function clearGuestCookie(req: Request): string {
  const secure = isHttps(req) ? "; Secure" : "";
  return `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export async function guestFromRequest(req: Request) {
  const token = readGuestToken(req);
  if (!token) return null;
  const visit = await prisma.guestVisit.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!visit || visit.expiresAt.getTime() <= Date.now()) return null;
  return visit;
}

export async function endGuestVisit(req: Request) {
  const token = readGuestToken(req);
  if (token) {
    await prisma.guestVisit.updateMany({
      where: { tokenHash: hashToken(token) },
      data: { expiresAt: new Date() },
    });
  }
  return clearGuestCookie(req);
}

async function occupiedNumbers(tx: Prisma.TransactionClient, now: Date): Promise<Set<number>> {
  const horizon = new Date(now.getTime() - GUEST_MS);
  const [visits, orders] = await Promise.all([
    tx.guestVisit.findMany({ where: { expiresAt: { gt: now } }, select: { number: true } }),
    tx.order.findMany({
      where: {
        guestNumber: { not: null },
        refunded: false,
        status: { in: [...OPEN] },
        createdAt: { gt: horizon },
      },
      select: { guestNumber: true },
    }),
  ]);
  return new Set<number>([
    ...visits.map((visit) => visit.number),
    ...orders.flatMap((order) => (order.guestNumber == null ? [] : [order.guestNumber])),
  ]);
}

export async function startGuestVisit(req: Request) {
  const now = new Date();
  const token = randomBytes(32).toString("base64url");
  const visit = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK})`;
    const taken = await occupiedNumbers(tx, now);
    const horizon = new Date(now.getTime() - GUEST_MS);
    const openRows = await tx.order.findMany({
      where: { guestNumber: { not: null }, refunded: false, status: { in: [...OPEN] }, createdAt: { gt: horizon } },
      select: { guestNumber: true },
    });
    const withOpen = new Set(openRows.map((row) => row.guestNumber));
    const idle = await tx.guestVisit.findMany({
      where: { expiresAt: { gt: now } },
      orderBy: { createdAt: "asc" },
      select: { number: true },
    });
    const reusable: number[] = [];
    for (const row of idle) {
      if (withOpen.has(row.number) || reusable.includes(row.number)) continue;
      reusable.push(row.number);
    }
    const number = chooseGuestNumber(taken, reusable);
    if (number == null) return null;
    if (taken.has(number)) {
      await tx.guestVisit.updateMany({
        where: { number, expiresAt: { gt: now } },
        data: { expiresAt: now },
      });
    }
    return tx.guestVisit.create({
      data: {
        number,
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + GUEST_MS),
      },
    });
  });
  if (!visit) return null;
  return { visit, cookie: guestCookie(token, req) };
}
