export const POINT_CENTS = 5;
export const POINT_FLOOR_CENTS = 300;

const SIGNATURE_ITEM_IDS = new Set(["the-skipper", "the-captain-g"]);

export type EarnLine = {
  itemId: string;
  name: string;
  quantity: number;
  unitCents: number;
  bermuda?: boolean;
  paradise?: boolean;
  lineCents?: number;
};

export function earnLinesFromItems(value: unknown): EarnLine[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as {
      itemId?: unknown;
      name?: unknown;
      quantity?: unknown;
      unitCents?: unknown;
      lineCents?: unknown;
      bermuda?: unknown;
      details?: unknown;
    };
    if (typeof item.itemId !== "string") return [];
    const quantity = typeof item.quantity === "number" && item.quantity > 0 ? item.quantity : 1;
    const lineCents = typeof item.lineCents === "number" ? item.lineCents : 0;
    const unitCents = typeof item.unitCents === "number" ? item.unitCents : Math.round(lineCents / quantity);
    const details = Array.isArray(item.details) ? item.details.filter((detail): detail is string => typeof detail === "string") : [];
    return [{
      itemId: item.itemId,
      name: typeof item.name === "string" && item.name ? item.name : "Item",
      quantity,
      unitCents,
      bermuda: item.bermuda === true,
      paradise: details.includes("Paradise Combo"),
      lineCents,
    }];
  });
}

export function lineChargeCents(line: EarnLine): number {
  if (typeof line.lineCents === "number" && Number.isFinite(line.lineCents)) return line.lineCents;
  const quantity = Number.isFinite(line.quantity) ? Math.max(0, Math.round(line.quantity)) : 0;
  return Math.round(line.unitCents * quantity);
}

export type EarnRow = { label: string; points: number };

export type PointsAction = "award" | "use" | "promo" | "none" | "conflict";

export function choosePointsAction(input: { award: boolean; use: boolean; promo: boolean }): PointsAction {
  const picked = Number(input.award) + Number(input.use) + Number(input.promo);
  if (picked > 1) return "conflict";
  if (input.promo) return "promo";
  if (input.award) return "award";
  if (input.use) return "use";
  return "none";
}

function perUnit(line: EarnLine): number {
  const base = line.unitCents >= POINT_FLOOR_CENTS ? 1 : 0;
  const tiers = [base];
  if (line.paradise) tiers.push(5);
  if (SIGNATURE_ITEM_IDS.has(line.itemId)) tiers.push(5);
  if (line.bermuda || line.itemId === "presidential-suite") tiers.push(10);
  return Math.max(...tiers);
}

function rowLabel(line: EarnLine, per: number, points: number): string {
  const quantity = Math.max(0, Math.round(line.quantity) || 0);
  const name = line.name || "Item";
  if (per === 0 && line.unitCents < POINT_FLOOR_CENTS) {
    return quantity > 1 ? `${quantity} × ${name} (<$3) = 0` : `${name} (<$3) = 0`;
  }
  return `${quantity} × ${name} = ${points}`;
}

/** Points for one ticket: each line takes its highest tier, then quantity multiplies, then the lines add. */
export function earnPoints(lines: EarnLine[]): { points: number; rows: EarnRow[] } {
  const rows = lines.map((line) => {
    const quantity = Number.isFinite(line.quantity) ? Math.max(0, Math.round(line.quantity)) : 0;
    const per = perUnit({ ...line, quantity });
    const points = per * quantity;
    return { label: rowLabel({ ...line, quantity }, per, points), points };
  });
  return { points: rows.reduce((sum, row) => sum + row.points, 0), rows };
}

export function awardPointsForLines(lines: EarnLine[], options?: { promo?: boolean; promoPoints?: number }): number {
  if (options?.promo) {
    const promo = options.promoPoints ?? 50;
    if (!Number.isFinite(promo) || promo < 1) return 50;
    return Math.min(500, Math.round(promo));
  }
  return earnPoints(lines).points;
}

/** Nearest nickel, half up. $8.49 → $8.50, and $8.225 → $8.25. */
export function roundToNickel(cents: number): number {
  if (!Number.isFinite(cents) || cents <= 0) return 0;
  return Math.round(cents / POINT_CENTS) * POINT_CENTS;
}

export function pointsNeededForLines(lines: { lineCents: number }[]): number {
  const rounded = lines.reduce((sum, line) => sum + roundToNickel(line.lineCents), 0);
  return rounded / POINT_CENTS;
}

export function redemptionPlan(balance: number, lines: { lineCents: number }[]): {
  ok: boolean;
  needed: number;
  balance: number;
  shortfall: number;
  message: string;
} {
  const needed = pointsNeededForLines(lines);
  const safeBalance = Number.isFinite(balance) ? Math.floor(balance) : 0;
  if (safeBalance >= needed) {
    return { ok: true, needed, balance: safeBalance, shortfall: 0, message: "" };
  }
  return {
    ok: false,
    needed,
    balance: safeBalance,
    shortfall: needed - safeBalance,
    message: "Not enough points — charge the customer",
  };
}
