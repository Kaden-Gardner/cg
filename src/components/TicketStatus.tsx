"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money, STATUS_LABEL } from "@/lib/format";
import type { OrderStatus, PublicOrder } from "@/lib/types";

const STEPS: OrderStatus[] = ["received", "preparing", "ready", "completed"];

export function TicketStatus({ token }: { token: string }) {
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let stop = false;
    let timer = 0;
    const pull = async () => {
      const res = await fetch(`/api/orders/${encodeURIComponent(token)}`, { cache: "no-store" });
      if (stop) return;
      if (res.status === 404) {
        setMissing(true);
        return;
      }
      if (!res.ok) {
        timer = window.setTimeout(pull, 3000);
        return;
      }
      const data = (await res.json()) as PublicOrder;
      setOrder(data);
      if (data.status === "completed" || data.status === "cancelled" || data.status === "refunded") return;
      timer = window.setTimeout(pull, 2000);
    };
    void pull();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [token]);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col px-4 py-8 sm:py-12">
      <Link href="/" className="mb-6 flex items-center gap-3">
        <img src="/logo.png" alt="Captain G's" className="h-14 w-auto" />
        <span className="font-serif text-xl font-bold text-navy">CAPTAIN G&apos;S</span>
      </Link>
      {missing && (
        <div className="cozy-card p-8 text-center">
          <h1 className="text-3xl font-bold text-navy">Ticket not found</h1>
          <p className="mt-2 text-muted">That link doesn&apos;t match an order on the board.</p>
        </div>
      )}
      {!missing && !order && <p className="font-hand text-3xl text-fire">Pulling up your ticket…</p>}
      {order && (
        <div className="space-y-5">
          <div className="cozy-card p-6 sm:p-8">
            <p className="font-hand text-3xl text-fire">Order ticket</p>
            <h1 data-testid="ticket-number" className="font-serif text-5xl font-bold text-navy">{order.ticket}</h1>
            <p className="mt-2 text-muted">Name on the ticket: {order.customerName}</p>
            <p data-testid="ticket-status" className="mt-4 inline-flex rounded-full bg-navy px-4 py-1.5 text-sm font-bold text-amber-300">
              {STATUS_LABEL[order.status]}
            </p>
            {order.status !== "cancelled" && order.status !== "refunded" ? (
              <ol className="mt-6 grid grid-cols-4 gap-2">
                {STEPS.map((step, index) => {
                  const current = STEPS.indexOf(order.status);
                  const done = current >= index;
                  return (
                    <li key={step} className="text-center">
                      <div className={`mx-auto mb-2 h-2.5 rounded-full ${done ? "bg-gold" : "bg-amber-100"}`} />
                      <span className={`text-[11px] font-bold ${done ? "text-navy" : "text-muted"}`}>{STATUS_LABEL[step]}</span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-fire">
                {order.status === "refunded"
                  ? "This ticket was refunded. Ask the crew if you still need it."
                  : "This ticket was cancelled. Ask the crew if you still want it made."}
              </p>
            )}
            {order.status === "ready" && <p className="mt-4 font-semibold text-navy">Head to the SS Retirement window — this one is ready for pickup.</p>}
            {order.status === "completed" && <p className="mt-4 font-semibold text-navy">Picked up. Fair winds.</p>}
          </div>
          <div className="rounded-3xl border border-gold/40 bg-amber-50 px-4 py-3 text-sm">
            <p className="font-bold text-navy">Pick up at the truck, pay at the truck</p>
            <p className="mt-1 text-muted">Food {money(order.grossCents ?? order.totalCents)}{order.taxCents ? ` · tax ${money(order.taxCents)}` : ""}. Pay {money(order.totalCents)} at the window. No card was charged.</p>
          </div>
          <div className="cozy-card space-y-3 p-5">
            {order.items.map((item, index) => (
              <div key={`${item.itemId}-${index}`}>
                <div className="flex justify-between gap-3">
                  <p className="font-semibold text-navy">{item.quantity}× {item.name}</p>
                  <p className="font-serif text-gold">{money(item.lineCents)}</p>
                </div>
                {item.details.length > 0 && <p className="text-xs text-muted">{item.details.join(" · ")}</p>}
                {item.instructions && <p className="text-xs italic text-ink">“{item.instructions}”</p>}
              </div>
            ))}
            {order.pickupNote && <p className="border-t border-amber-200/70 pt-3 text-sm text-ink">Note: {order.pickupNote}</p>}
          </div>
          <Link href="/#menu" className="inline-flex rounded-full bg-navy px-5 py-3 text-sm font-bold text-amber-300">Order something else</Link>
        </div>
      )}
    </main>
  );
}
