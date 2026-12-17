import { randomBytes } from "node:crypto";

export function randomCustomerCode(): string {
  return randomBytes(4).toString("hex").toUpperCase();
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
    if (!/^[0-9A-F]{8}$/.test(code)) continue;
    if (!(await isTaken(code))) return code;
  }
  throw new Error("Could not generate a customer code.");
}
