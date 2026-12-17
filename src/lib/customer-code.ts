import { randomBytes } from "node:crypto";
import { TRAILER_CODE } from "./trailer";

export { TRAILER_CODE, TRAILER_NAME, isTrailerCode } from "./trailer";

export function randomCustomerCode(): string {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = randomBytes(4).toString("hex").toUpperCase();
    if (code !== TRAILER_CODE) return code;
  }
  return "00000001";
}

export function normalizeCustomerCode(raw: string): string | null {
  const code = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  if (!/^[0-9A-F]{8}$/.test(code)) return null;
  return code;
}

export async function allocateCustomerCode(
  isTaken: (code: string) => Promise<boolean>,
  next: () => string = randomCustomerCode,
): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = next();
    if (!/^[0-9A-F]{8}$/.test(code) || code === TRAILER_CODE) continue;
    if (!(await isTaken(code))) return code;
  }
  throw new Error("Could not generate a customer code.");
}
