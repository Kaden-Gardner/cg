export const POINT_CENTS = 5;

const SIGNATURE_ITEM_IDS = new Set(["the-skipper", "the-captain-g"]);

export type PointsLine = {
  itemId: string;
  bermuda?: boolean;
};

export type PointsAction = "award" | "use" | "promo" | "none" | "conflict";

export function choosePointsAction(input: { award: boolean; use: boolean; promo: boolean }): PointsAction {
  const picked = Number(input.award) + Number(input.use) + Number(input.promo);
  if (picked > 1) return "conflict";
  if (input.promo) return "promo";
  if (input.award) return "award";
  if (input.use) return "use";
  return "none";
}

/** Highest tier only: Bermuda or the Presidential Suite is 10, a signature meal is 5, otherwise 1. */
export function awardPointsForLines(lines: PointsLine[], options?: { promo?: boolean; promoPoints?: number }): number {
  if (options?.promo) {
    const promo = options.promoPoints ?? 50;
    if (!Number.isFinite(promo) || promo < 1) return 50;
    return Math.min(500, Math.round(promo));
  }
  if (lines.some((line) => line.bermuda || line.itemId === "presidential-suite")) return 10;
  if (lines.some((line) => SIGNATURE_ITEM_IDS.has(line.itemId))) return 5;
  return 1;
}

export function pointsNeededForCents(totalCents: number): number {
  if (!Number.isFinite(totalCents) || totalCents <= 0) return 0;
  return Math.ceil(totalCents / POINT_CENTS);
}

export function redemptionPlan(balance: number, totalCents: number): {
  ok: boolean;
  needed: number;
  balance: number;
  shortfall: number;
  message: string;
} {
  const needed = pointsNeededForCents(totalCents);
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
