import { STATUS_LABEL } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

export function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="deck-card px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="mt-1 font-serif text-3xl leading-none text-navy">{value}</p>
      {hint ? <p className="mt-2 text-xs text-muted">{hint}</p> : null}
    </article>
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="deck-card px-5 py-10 text-center">
      <p className="font-serif text-2xl text-navy">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{body}</p>
    </div>
  );
}

export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <p className="sr-only">{label}</p>
      <div className="h-28 animate-pulse rounded-[20px] bg-white" />
      <div className="h-28 animate-pulse rounded-[20px] bg-white" />
    </div>
  );
}

export function LowStockBanner({ items }: { items: { name: string; onHand: number; unit: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="rounded-2xl border border-fire/30 bg-fire/10 px-4 py-3 text-sm" role="status">
      <p className="font-bold text-fire">Low stock</p>
      <p className="mt-1 text-ink">{items.map((item) => `${item.name} (${formatQty(item.onHand)} ${item.unit})`).join(" · ")}</p>
    </div>
  );
}

export function formatQty(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function StatusPill({ status }: { status: OrderStatus }) {
  const tone: Record<OrderStatus, string> = {
    received: "bg-sky/25 text-royal",
    preparing: "bg-gold/20 text-navy",
    ready: "bg-royal/10 text-royal",
    completed: "bg-navy text-gold",
    cancelled: "bg-fire/15 text-fire",
    refunded: "bg-fire/15 text-fire",
  };
  const label = status === "ready" ? "Ready" : STATUS_LABEL[status];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${tone[status]}`}>{label}</span>;
}

export const btnPrimary = "rounded-full bg-navy px-4 py-2.5 text-sm font-bold text-gold disabled:opacity-50";
export const btnGold = "rounded-full bg-gold px-4 py-2.5 text-sm font-bold text-navy disabled:opacity-50";
export const btnRoyal = "rounded-full bg-royal px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50";
export const btnGhost = "rounded-full border border-navy/15 bg-white px-4 py-2.5 text-sm font-bold text-navy";
export const btnDanger = "rounded-full border border-fire/40 bg-white px-4 py-2.5 text-sm font-bold text-fire";
