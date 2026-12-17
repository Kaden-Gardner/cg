"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { money, STATUS_LABEL } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

type Customer = { name: string; email: string; code: string; pointsBalance: number };
type AccountOrder = {
  ticket: string;
  status: OrderStatus;
  createdAt: string;
  totalCents: number;
  items: { name: string; quantity: number; lineCents: number; details: string[] }[];
  customerCode: string;
  pointsAwarded: number;
  pointsRedeemed: number;
  pointsReversed: boolean;
};
type LedgerRow = { id: string; kind: string; points: number; note: string; ticket: string; createdAt: string };

const KIND: Record<string, string> = {
  AWARD: "Awarded",
  REDEEM: "Used",
  AWARD_REVERSAL: "Award reversed",
  REDEEM_REVERSAL: "Use reversed",
};

export function AccountPage() {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/account/me", { cache: "no-store" });
    if (!res.ok) {
      setCustomer(null);
      setReady(true);
      return;
    }
    const data = (await res.json()) as { customer: Customer; orders: AccountOrder[]; ledger: LedgerRow[] };
    setCustomer(data.customer);
    setOrders(data.orders);
    setLedger(data.ledger);
    setReady(true);
  }

  useEffect(() => {
    void load();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch(mode === "signup" ? "/api/account/signup" : "/api/account/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "That didn't work.");
      return;
    }
    setPassword("");
    await load();
  }

  async function logout() {
    await fetch("/api/account/logout", { method: "POST" });
    setCustomer(null);
    setOrders([]);
    setLedger([]);
  }

  if (!ready) {
    return <main className="mx-auto max-w-3xl px-4 py-16 text-primary-warm">Loading your account…</main>;
  }

  if (!customer) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
        <Link href="/" className="mb-6 font-serif-warm text-2xl font-bold text-primary-warm">CAPTAIN G&apos;S</Link>
        <form onSubmit={submit} className="cozy-card space-y-4 p-6" data-testid="account-auth">
          <p className="font-handwritten text-3xl text-fire-warm">{mode === "signup" ? "Join the crew of regulars" : "Welcome back"}</p>
          <h1 className="font-serif-warm text-3xl font-bold text-primary-warm">{mode === "signup" ? "Create an account" : "Sign in"}</h1>
          {mode === "signup" && (
            <label className="block text-sm font-semibold">Name
              <input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
            </label>
          )}
          <label className="block text-sm font-semibold">Email
            <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
          </label>
          <label className="block text-sm font-semibold">Password
            <input required type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
          </label>
          {error && <p className="text-sm font-semibold text-fire-warm">{error}</p>}
          <button disabled={busy} className="w-full rounded-full bg-fire-warm py-3 font-bold text-white disabled:opacity-50">{busy ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}</button>
          <button type="button" className="w-full text-sm font-semibold text-royal-warm" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); }}>
            {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="font-serif-warm text-2xl font-bold text-primary-warm">CAPTAIN G&apos;S</Link>
        <button type="button" onClick={() => void logout()} className="rounded-full border border-amber-400/60 bg-white px-4 py-2 text-sm font-bold text-primary-warm">Sign out</button>
      </div>
      <section className="rounded-[28px] bg-navy-warm px-6 py-8 text-center text-white shadow-xl" data-testid="account-code">
        <p className="font-handwritten text-3xl text-amber-300">Show this at the window</p>
        <p className="mt-3 font-mono text-5xl font-bold tracking-[0.18em] sm:text-7xl">{customer.code}</p>
        <p className="mt-4 text-sm text-sky-100/80">{customer.pointsBalance} points · each point is $0.05, redeemed at the truck only</p>
      </section>
      <section className="cozy-card p-6">
        <h1 className="font-serif-warm text-3xl font-bold text-primary-warm">{customer.name}</h1>
        <p className="text-sm text-muted-warm">{customer.email}</p>
      </section>
      <section className="space-y-3">
        <h2 className="font-serif-warm text-2xl font-bold text-primary-warm">Points history</h2>
        {ledger.length === 0 && <p className="text-sm text-muted-warm">No points yet. Show your code when you pick up an order.</p>}
        {ledger.map((row) => (
          <div key={row.id} className="cozy-card flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-semibold text-primary-warm">{KIND[row.kind] ?? row.kind} · {row.ticket}</p>
              <p className="text-xs text-muted-warm">{row.note}</p>
            </div>
            <p className="font-bold text-gold-warm">{row.kind === "REDEEM" || row.kind === "AWARD_REVERSAL" ? "−" : "+"}{row.points}</p>
          </div>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="font-serif-warm text-2xl font-bold text-primary-warm">Order history</h2>
        {orders.length === 0 && <p className="text-sm text-muted-warm">You haven&apos;t sent a pickup order yet.</p>}
        {orders.map((order) => (
          <article key={order.ticket} className="cozy-card p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-serif-warm text-xl font-bold text-primary-warm">{order.ticket}</h3>
              <p className="font-bold text-gold-warm">{money(order.totalCents)}</p>
            </div>
            <p className="text-xs text-muted-warm">{STATUS_LABEL[order.status]} · {new Date(order.createdAt).toLocaleString()}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {order.items.map((item, index) => (
                <li key={index}>{item.quantity}× {item.name}{item.details.length ? ` · ${item.details.join(", ")}` : ""}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs font-semibold text-primary-warm">
              Code {order.customerCode || "—"} · Awarded {order.pointsAwarded}{order.pointsReversed ? " (reversed)" : ""} · Used {order.pointsRedeemed}
            </p>
          </article>
        ))}
      </section>
    </main>
  );
}
