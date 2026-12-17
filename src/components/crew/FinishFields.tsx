"use client";

import { isTrailerCode, TRAILER_CODE } from "@/lib/trailer";
import { earnPoints, lineChargeCents, pointsNeededForLines, type EarnLine } from "@/lib/points";

export type FinishDraft = {
  code: string;
  award: boolean;
  use: boolean;
  promo: boolean;
  message: string;
  balance?: number;
  shortfall?: number;
};

export const emptyFinish = (): FinishDraft => ({ code: "", award: false, use: false, promo: false, message: "" });

export function loyaltyPayload(draft: FinishDraft) {
  return {
    customerCode: draft.code.trim(),
    awardPoints: draft.award,
    usePoints: draft.use,
    promoPoints: draft.promo,
  };
}

export function FinishFields({
  draft,
  onChange,
  promoEnabled,
  promoPoints,
  lines = [],
}: {
  draft: FinishDraft;
  onChange: (next: FinishDraft) => void;
  promoEnabled: boolean;
  promoPoints: number;
  lines?: EarnLine[];
}) {
  const earned = earnPoints(lines);
  const needed = pointsNeededForLines(lines.map((line) => ({ lineCents: lineChargeCents(line) })));
  const trailer = isTrailerCode(draft.code);
  function set(partial: Partial<FinishDraft>) {
    onChange({ ...draft, message: "", balance: undefined, shortfall: undefined, ...partial });
  }
  return (
    <div className="space-y-2 rounded-2xl bg-[#f4efe4] p-3" data-testid="points-finish">
      <label className="block text-sm font-bold text-navy">
        Customer code
        <input
          value={draft.code}
          onChange={(event) => set({ code: event.target.value.toUpperCase() })}
          placeholder="3FA9C01B"
          maxLength={12}
          autoComplete="off"
          spellCheck={false}
          data-testid="customer-code-input"
          className="deck-input mt-1 font-mono text-lg uppercase tracking-[0.18em]"
        />
      </label>
      <button type="button" data-testid="trailer-account" className="rounded-full bg-navy px-3 py-1.5 text-xs font-bold text-gold" onClick={() => set({ code: TRAILER_CODE, award: false, use: false, promo: false })}>SS Retirement (FFFFFFFF)</button>
      {trailer && <p data-testid="trailer-note" className="text-sm font-semibold text-navy">SS Retirement · 0 pts (trailer account)</p>}
      <label className={`flex items-center gap-2 text-sm font-semibold text-navy ${trailer ? "opacity-40" : ""}`}>
        <input
          type="checkbox"
          checked={draft.award && !trailer}
          disabled={trailer}
          data-testid="award-points"
          onChange={(event) => set({ award: event.target.checked, use: false, promo: false })}
        />
        Award points
      </label>
      {promoEnabled && (
        <label className="flex items-center gap-2 text-sm font-semibold text-navy">
          <input
            type="checkbox"
            checked={draft.promo && !trailer}
            disabled={trailer}
            data-testid="promo-points"
            onChange={(event) => set({ promo: event.target.checked, award: false, use: false })}
          />
          Award {promoPoints}-point promo
        </label>
      )}
      <label className="flex items-center gap-2 text-sm font-semibold text-navy">
        <input
          type="checkbox"
          checked={draft.use && !trailer}
          disabled={trailer}
          data-testid="use-points"
          onChange={(event) => set({ use: event.target.checked, award: false, promo: false })}
        />
        Use points
      </label>
      <p className="text-xs text-muted">Award and use points can&apos;t both be checked. Points are only moved at the truck.</p>
      {draft.award && (
        <p data-testid="points-breakdown" className="text-sm text-navy">
          {earned.rows.length ? earned.rows.map((row) => row.label).join(", ") : "No items on this ticket"}
          {" · "}{earned.points} {earned.points === 1 ? "point" : "points"}
        </p>
      )}
      {draft.use && <p className="text-sm text-navy">Needs {needed} points, after each line rounds to the nearest nickel.</p>}
      {draft.message && (
        <p data-testid="points-message" className="text-sm font-semibold text-navy">
          {draft.message}
          {typeof draft.balance === "number" && typeof draft.shortfall === "number" && draft.shortfall > 0
            ? ` Balance ${draft.balance}. Short ${draft.shortfall}.`
            : ""}
        </p>
      )}
    </div>
  );
}
