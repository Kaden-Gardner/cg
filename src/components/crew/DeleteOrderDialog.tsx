"use client";

import { FormEvent, useState } from "react";
import { btnDanger, btnGhost } from "./ui";

export function orderHex(ticket: string): string {
  return ticket.replace(/^CG-/i, "");
}

export function DeleteOrderDialog({
  ticket,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  ticket: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  function submit(event: FormEvent) {
    event.preventDefault();
    onConfirm();
  }
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/50 p-4 sm:items-center">
      <form onSubmit={submit} data-testid="delete-order-confirm" className="deck-card w-full max-w-md space-y-4 p-6">
        <h2 className="font-serif text-3xl text-navy">Delete order #{orderHex(ticket)}?</h2>
        <p className="text-sm text-ink">This can&apos;t be undone.</p>
        {error && <p className="text-sm font-semibold text-fire">{error}</p>}
        <div className="flex gap-2">
          <button type="button" className={btnGhost} onClick={onCancel}>Keep it</button>
          <button type="submit" className={btnDanger} disabled={busy}>{busy ? "Deleting…" : "Delete order"}</button>
        </div>
      </form>
    </div>
  );
}

export function BulkDeleteDialog({
  mode,
  ids,
  onCancel,
  onDone,
}: {
  mode: "all" | "selected";
  ids: string[];
  onCancel: () => void;
  onDone: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const expected = mode === "all" ? "DELETE ALL" : "DELETE";
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/staff/orders/bulk-delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: mode === "all", ids, confirm: typed }),
    });
    const data = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Couldn't delete those orders.");
      return;
    }
    onDone();
  }
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/50 p-4 sm:items-center">
      <form onSubmit={submit} data-testid="bulk-delete-confirm" className="deck-card w-full max-w-md space-y-4 p-6">
        <h2 className="font-serif text-3xl text-navy">{mode === "all" ? "Delete all orders?" : `Delete ${ids.length} orders?`}</h2>
        <p className="text-sm text-ink">
          {mode === "all"
            ? "This removes every order, puts stock back when it was taken, and unwinds points. If the board is empty afterward, the next ticket number goes back to 0000. This can't be undone."
            : "This removes the selected orders, puts stock back when it was taken, and unwinds points. This can't be undone."}
        </p>
        <label className="block text-sm font-bold text-navy">Type {expected}
          <input value={typed} onChange={(event) => setTyped(event.target.value)} className="deck-input mt-1 font-mono" autoComplete="off" />
        </label>
        {error && <p className="text-sm font-semibold text-fire">{error}</p>}
        <div className="flex gap-2">
          <button type="button" className={btnGhost} onClick={onCancel}>Cancel</button>
          <button type="submit" className={btnDanger} disabled={busy || typed !== expected}>{busy ? "Deleting…" : "Delete"}</button>
        </div>
      </form>
    </div>
  );
}
