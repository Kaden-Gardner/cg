"use client";

import { TokenMark } from "../TokenMark";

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
}: {
  draft: FinishDraft;
  onChange: (next: FinishDraft) => void;
  promoEnabled: boolean;
  promoPoints: number;
}) {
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
      <label className="flex items-center gap-2 text-sm font-semibold text-navy">
        <input
          type="checkbox"
          checked={draft.award}
          data-testid="award-points"
          onChange={(event) => set({ award: event.target.checked, use: false, promo: false })}
        />
        <TokenMark value={1} className="h-7 w-7" />
        Award points
      </label>
      {promoEnabled && (
        <label className="flex items-center gap-2 text-sm font-semibold text-navy">
          <input
            type="checkbox"
            checked={draft.promo}
            data-testid="promo-points"
            onChange={(event) => set({ promo: event.target.checked, award: false, use: false })}
          />
          <TokenMark value={50} className="h-7 w-7" />
          Award {promoPoints}-point promo
        </label>
      )}
      <label className="flex items-center gap-2 text-sm font-semibold text-navy">
        <input
          type="checkbox"
          checked={draft.use}
          data-testid="use-points"
          onChange={(event) => set({ use: event.target.checked, award: false, promo: false })}
        />
        <TokenMark value={10} className="h-7 w-7" />
        Use points
      </label>
      <p className="text-xs text-muted">Award and use points can&apos;t both be checked. Points are only moved at the truck.</p>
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
