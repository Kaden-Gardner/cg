"use client";

import { useEffect, useRef, useState } from "react";
import { channelLabel } from "@/lib/channels";
import { money, STATUS_LABEL, when } from "@/lib/format";
import type { OrderStatus, StaffOrder, StatusEvent } from "@/lib/types";
import { BulkDeleteDialog, DeleteOrderDialog } from "./DeleteOrderDialog";
import { earnLinesFromItems } from "@/lib/points";
import { FinishFields, emptyFinish, loyaltyPayload, type FinishDraft } from "./FinishFields";
import { btnDanger, btnGold, btnPrimary, btnRoyal, Empty, formatQty, LoadingBlock, StatusPill } from "./ui";

type Movement = { id: string; name: string; unit: string; delta: number; quantityAfter: number; reason: string; note: string; at: string };
type Detail = { order: StaffOrder; timeline: StatusEvent[]; movements: Movement[] };

const FILTERS: { id: string; label: string }[] = [
  { id: "", label: "All" },
  { id: "received", label: "Received" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
  { id: "refunded", label: "Refunded" },
];

export function History({ manager }: { manager: boolean }) {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [bulk, setBulk] = useState<"all" | "selected" | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(draft.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    let stop = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    fetch(`/api/staff/orders/history?${params}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("load");
        return (await res.json()) as { orders: StaffOrder[]; nextCursor: string | null };
      })
      .then((data) => {
        if (stop) return;
        setOrders(data.orders);
        setCursor(data.nextCursor);
        setError("");
      })
      .catch(() => {
        if (!stop) setError("Order history didn't load.");
      })
      .finally(() => {
        if (!stop) setLoading(false);
      });
    return () => {
      stop = true;
    };
  }, [query, status, from, to, revision]);

  async function loadMore() {
    if (!cursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const params = new URLSearchParams({ cursor });
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const res = await fetch(`/api/staff/orders/history?${params}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { orders: StaffOrder[]; nextCursor: string | null };
      setOrders((current) => [...current, ...data.orders]);
      setCursor(data.nextCursor);
    }
    loadingMoreRef.current = false;
    setLoadingMore(false);
  }

  useEffect(() => {
    if (!cursor || !sentinel.current) return;
    const node = sentinel.current;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore();
    });
    observer.observe(node);
    return () => observer.disconnect();
    // loadMore closes over the latest cursor via the effect deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor, query, status, from, to, loadingMore]);

  return (
    <div className="space-y-4" data-testid="order-history">
      <div className="deck-card space-y-3 p-4">
        <label className="block text-sm font-bold text-navy">
          Search
          <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Order number or customer ID" className="deck-input mt-1" />
        </label>
        <div className="flex gap-2 overflow-x-auto">
          {FILTERS.map((filter) => (
            <button key={filter.id || "all"} type="button" onClick={() => setStatus(filter.id)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${status === filter.id ? "bg-navy text-gold" : "bg-[#f4efe4] text-navy"}`}>
              {filter.label}
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm font-bold text-navy">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="deck-input mt-1" /></label>
          <label className="text-sm font-bold text-navy">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="deck-input mt-1" /></label>
        </div>
        {manager && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnDanger} disabled={picked.length === 0} onClick={() => setBulk("selected")}>Delete selected</button>
            <button type="button" className={btnDanger} onClick={() => setBulk("all")}>Delete all orders</button>
          </div>
        )}
      </div>
      {loading && <LoadingBlock label="Loading orders" />}
      {error && <Empty title="Couldn't load orders" body={error} />}
      {!loading && !error && orders.length === 0 && <Empty title="No orders" body="Nothing matches that search. Completed tickets stay here after they leave the live board." />}
      {!loading && orders.length > 0 && (
        <div className="deck-card overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th>Customer ID</th>
                <th>When</th>
                <th>Status</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-t border-navy/10">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {manager && (
                        <input
                          type="checkbox"
                          aria-label={`Select ${order.ticket}`}
                          checked={picked.includes(order.id)}
                          onChange={(event) => setPicked((current) => event.target.checked ? [...current, order.id] : current.filter((id) => id !== order.id))}
                        />
                      )}
                      <button type="button" className="font-serif text-lg font-bold text-royal" onClick={() => setSelected(order.id)}>
                        {order.ticket}
                      </button>
                    </div>
                  </td>
                  <td className="font-mono font-semibold text-navy">
                    {order.customerCode || "—"}
                    <p className="font-sans text-xs font-normal text-muted">
                      {`+${order.pointsAwarded} / −${order.pointsRedeemed}`}
                      {order.pointsReversed ? " · reversed" : ""}
                    </p>
                  </td>
                  <td className="text-muted">{order.businessDate}<br />{when(order.createdAt)}</td>
                  <td><StatusPill status={order.status} /></td>
                  <td className="pr-4 font-semibold">{money(order.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div ref={sentinel} />
      {cursor && (
        <button type="button" className="rounded-full bg-white px-4 py-2 text-sm font-bold text-navy" onClick={() => void loadMore()} disabled={loadingMore}>
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}
      {selected && <OrderDetail id={selected} onClose={() => setSelected(null)} onChanged={() => setRevision((value) => value + 1)} />}
      {bulk && (
        <BulkDeleteDialog
          mode={bulk}
          ids={picked}
          onCancel={() => setBulk(null)}
          onDone={() => { setBulk(null); setPicked([]); setRevision((value) => value + 1); }}
        />
      )}
    </div>
  );
}

function OrderDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<FinishDraft>(emptyFinish());
  const [promoEnabled, setPromoEnabled] = useState(false);
  const [promoPoints, setPromoPoints] = useState(50);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function load() {
    const res = await fetch(`/api/staff/orders/${id}`, { cache: "no-store" });
    if (!res.ok) {
      setError("That order couldn't be opened.");
      return;
    }
    setDetail((await res.json()) as Detail);
  }

  useEffect(() => {
    void load();
    fetch("/api/staff/settings", { cache: "no-store" }).then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as { settings?: { pointsPromoEnabled?: boolean; pointsPromo?: number } };
      setPromoEnabled(Boolean(data.settings?.pointsPromoEnabled));
      setPromoPoints(data.settings?.pointsPromo ?? 50);
    }).catch(() => undefined);
  }, [id]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function setStatus(status: OrderStatus) {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/staff/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, ...(status === "completed" ? loyaltyPayload(draft) : {}) }),
    });
    const data = (await res.json()) as { error?: string; balance?: number; shortfall?: number };
    setBusy(false);
    if (!res.ok) {
      const extra = typeof data.balance === "number" && typeof data.shortfall === "number" && data.shortfall > 0
        ? ` Balance ${data.balance}. Short ${data.shortfall}.`
        : "";
      setError((data.error || "That status didn't stick.") + extra);
      setDraft((current) => ({ ...current, message: data.error || "That status didn't stick.", balance: data.balance, shortfall: data.shortfall }));
      return;
    }
    await load();
    onChanged();
  }

  const order = detail?.order;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy/40">
      <button type="button" className="hidden flex-1 sm:block" aria-label="Close order" onClick={onClose} />
      <aside className="h-full w-full overflow-y-auto bg-page p-5 shadow-2xl sm:max-w-md" role="dialog" aria-modal="true" aria-label="Order detail">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Order</p>
            <h2 className="font-serif text-4xl text-navy">{order?.ticket ?? "…"}</h2>
          </div>
          <button type="button" className="rounded-full border border-navy/15 px-3 py-1.5 text-sm font-bold" onClick={onClose}>Close</button>
        </div>
        {!detail && !error && <p className="mt-6 text-sm text-muted">Loading order…</p>}
        {error && <p className="mt-4 text-sm font-semibold text-fire">{error}</p>}
        {order && detail && (
          <div className="mt-4 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={order.status} />
              <span className="text-sm text-muted">{channelLabel(order.channel ?? "TRUCK")}</span>
            </div>
            <div>
              {order.customerName ? <h3 className="font-serif text-2xl text-navy">{order.customerName}</h3> : <p className="text-sm text-muted">No name on this ticket.</p>}
              {order.phone && <p className="text-sm text-muted">{order.phone}</p>}
              <p className="mt-1 text-xs text-muted">Placed {when(order.createdAt)} · Updated {when(order.updatedAt)} · Business date {order.businessDate}</p>
            </div>
            <ul className="space-y-3 border-t border-navy/10 pt-3">
              {order.items.map((item, index) => (
                <li key={`${item.itemId}-${index}`}>
                  <div className="flex justify-between gap-3">
                    <p className="font-semibold text-navy">{item.quantity}× {item.name}{item.bermuda ? " △" : ""}</p>
                    <p>{money(item.lineCents)}</p>
                  </div>
                  {item.details.length > 0 && <p className="text-xs text-muted">{item.details.join(" · ")}</p>}
                  {item.usage?.length > 0 && <p className="text-xs text-muted">Recipe, for training: {item.usage.map((use) => `${use.quantity} ${use.unit} ${use.name}`).join(", ")}</p>}
                  {item.instructions && <p className="text-xs italic">“{item.instructions}”</p>}
                </li>
              ))}
            </ul>
            {order.pickupNote && <p className="rounded-2xl bg-white px-3 py-2 text-sm">Note: {order.pickupNote}</p>}
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-muted">Pre-tax</dt><dd className="font-semibold">{money(order.grossCents ?? 0)}</dd></div>
              <div><dt className="text-muted">Sales tax</dt><dd className="font-semibold">{money(order.taxCents ?? 0)}</dd></div>
              <div><dt className="text-muted">Fees</dt><dd className="font-semibold">{money(order.feeCents)}</dd></div>
              <div><dt className="text-muted">Total</dt><dd className="font-semibold">{money(order.totalCents)}</dd></div>
              <div><dt className="text-muted">Ingredient cost</dt><dd className="font-semibold">{money(order.costCents)}</dd></div>
              <div><dt className="text-muted">Net</dt><dd className="font-semibold">{money(order.netCents)}</dd></div>
              <div><dt className="text-muted">Customer code</dt><dd className="font-mono font-semibold">{order.customerCode || "—"}</dd></div>
              <div><dt className="text-muted">Points awarded</dt><dd className="font-semibold">{order.pointsAwarded}{order.pointsReversed ? " (reversed)" : ""}</dd></div>
              <div><dt className="text-muted">Points redeemed</dt><dd className="font-semibold">{order.pointsRedeemed}{order.pointsReversed && order.pointsRedeemed ? " (reversed)" : ""}</dd></div>
            </dl>
            <section>
              <h3 className="font-serif text-xl text-navy">Status timeline</h3>
              <ol className="mt-2 space-y-3 border-l-2 border-gold/50 pl-4">
                {detail.timeline.map((event, index) => (
                  <li key={`${event.at}-${index}`}>
                    <p className="font-bold text-navy">{event.note === "Refunded" ? "Refunded" : STATUS_LABEL[event.status]}</p>
                    <p className="text-xs text-muted">{when(event.at)}{event.employeeName ? ` · ${event.employeeName}` : ""}{event.note && event.note !== "Refunded" ? ` · ${event.note}` : ""}</p>
                  </li>
                ))}
              </ol>
            </section>
            <section>
              <h3 className="font-serif text-xl text-navy">Inventory</h3>
              {detail.movements.length === 0 ? <p className="mt-1 text-sm text-muted">No stock has moved for this order.</p> : (
                <ul className="mt-2 space-y-1 text-sm">
                  {detail.movements.map((row) => (
                    <li key={row.id}>{row.delta > 0 ? "+" : ""}{formatQty(row.delta)} {row.unit} {row.name} · {row.note || row.reason}</li>
                  ))}
                </ul>
              )}
            </section>
            {order.status === "ready" && (
              <FinishFields draft={draft} onChange={setDraft} promoEnabled={promoEnabled} promoPoints={promoPoints} lines={earnLinesFromItems(order.items)} />
            )}
            <div className="grid gap-2">
              {order.status === "received" && <button type="button" className={btnRoyal} disabled={busy} onClick={() => void setStatus("preparing")}>Start preparing</button>}
              {order.status === "preparing" && <button type="button" className={btnGold} disabled={busy} onClick={() => void setStatus("ready")}>Mark ready</button>}
              {order.status === "ready" && <button type="button" className={btnPrimary} disabled={busy} onClick={() => void setStatus("completed")}>Complete</button>}
              {order.status === "completed" && <button type="button" className={btnDanger} disabled={busy} onClick={() => void setStatus("refunded")}>Refund and restore stock</button>}
              {order.status !== "completed" && order.status !== "cancelled" && order.status !== "refunded" && (
                <button type="button" className={btnDanger} disabled={busy} onClick={() => void setStatus("cancelled")}>Cancel</button>
              )}
              {order.status === "completed" && <button type="button" className={btnDanger} disabled={busy} onClick={() => void setStatus("cancelled")}>Cancel and restore stock</button>}
              <button type="button" className={btnDanger} data-testid="delete-order" onClick={() => { setDeleteError(""); setConfirmDelete(true); }}>Delete</button>
            </div>
            {confirmDelete && (
              <DeleteOrderDialog
                ticket={order.ticket}
                busy={busy}
                error={deleteError}
                onCancel={() => setConfirmDelete(false)}
                onConfirm={() => {
                  setBusy(true);
                  setDeleteError("");
                  void fetch(`/api/staff/orders/${id}`, { method: "DELETE" }).then(async (res) => {
                    setBusy(false);
                    if (!res.ok) {
                      const data = (await res.json()) as { error?: string };
                      setDeleteError(data.error || "Couldn't delete that order.");
                      return;
                    }
                    setConfirmDelete(false);
                    onChanged();
                    onClose();
                  });
                }}
              />
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
