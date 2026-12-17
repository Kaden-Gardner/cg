"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { money, STATUS_LABEL, when } from "@/lib/format";
import { downloadReceipt, type ReceiptTicket } from "@/lib/receipt";
import { SiteFrame } from "./SiteFrame";
import type { OrderStatus } from "@/lib/types";

type OpenTicket = ReceiptTicket & { id: string; status: OrderStatus };
type Visitor =
  | { kind: "customer"; email: string; code: string; pointsBalance: number; tickets: OpenTicket[] }
  | { kind: "guest"; number: number; tickets: OpenTicket[] };

export function AccountPage() {
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [ready, setReady] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [toast, setToast] = useState("");
  const hold = useRef(false);

  async function load() {
    if (hold.current) return;
    const res = await fetch("/api/account/me", { cache: "no-store" });
    if (!res.ok) {
      setReady(true);
      return;
    }
    const data = (await res.json()) as { visitor: Visitor | null };
    setVisitor(data.visitor);
    setReady(true);
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("signup") === "1") setMode("signup");
    void load();
    const timer = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(timer);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (mode === "signup" && !agree) {
      setError("Agree to the Terms of Service and Privacy Policy to create an account.");
      return;
    }
    setBusy(true);
    setError("");
    const res = await fetch(mode === "signup" ? "/api/account/signup" : "/api/account/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, acceptTerms: agree }),
    });
    const data = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "That didn't work.");
      return;
    }
    setPassword("");
    hold.current = false;
    await load();
  }

  async function logout() {
    await fetch("/api/account/logout", { method: "POST" });
    setVisitor(null);
  }

  async function removeAccount(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/account/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: confirmText }),
    });
    const data = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Couldn't delete that account.");
      return;
    }
    setVisitor(null);
    setConfirmOpen(false);
    setDeleted(true);
  }

  async function saveReceipt(ticket: OpenTicket) {
    setToast("");
    try {
      const result = await downloadReceipt(ticket);
      setToast(result === "shared" ? "Receipt ready to save." : "Receipt downloaded.");
    } catch {
      setToast("Couldn't make that receipt. Try again.");
    }
    window.setTimeout(() => setToast(""), 3200);
  }

  const label = visitor ? "Account" : "Sign in";

  return (
    <SiteFrame accountLabel={label}>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {!ready && <p className="text-primary-warm">Opening your account…</p>}
        {ready && deleted && (
          <div className="cozy-card space-y-3 p-6" data-testid="account-deleted">
            <p className="font-handwritten text-3xl text-fire-warm">Account closed</p>
            <h1 className="text-3xl font-bold text-primary-warm">Your account has been deleted.</h1>
            <p className="text-sm text-muted-warm">Your email and login are gone. Orders and points history stay on your customer ID for the truck. That ID is closed and can&apos;t be used again.</p>
            <Link href="/" className="inline-flex rounded-full bg-navy-warm px-5 py-3 text-sm font-bold text-amber-300">Back to the menu</Link>
          </div>
        )}
        {ready && !deleted && !visitor && (
          <form onSubmit={submit} className="cozy-card mx-auto max-w-md space-y-4 p-6" data-testid="account-auth">
            <p className="font-handwritten text-3xl text-fire-warm">{mode === "signup" ? "Join the regulars" : "Welcome back"}</p>
            <h1 className="text-3xl font-bold text-primary-warm">{mode === "signup" ? "Create an account" : "Sign in"}</h1>
            <label className="block text-sm font-semibold">Email
              <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
            </label>
            <label className="block text-sm font-semibold">Password
              <input required type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
            </label>
            {mode === "signup" && (
              <label className="flex items-start gap-2 text-sm">
                <input data-testid="agree-terms" type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} className="mt-1" required />
                <span>I agree to the <Link href="/terms" className="font-bold text-royal-warm" target="_blank">Terms of Service and Privacy Policy</Link>. Completed visits stay counted on your customer ID, including after the account is closed. No name or email stays with that count.</span>
              </label>
            )}
            {error && <p className="text-sm font-semibold text-fire-warm">{error}</p>}
            <button disabled={busy || (mode === "signup" && !agree)} className="w-full rounded-full bg-fire-warm py-3 font-bold text-white disabled:opacity-50">{busy ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}</button>
            <button type="button" className="w-full text-sm font-semibold text-royal-warm" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); setAgree(false); }}>
              {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
            </button>
          </form>
        )}
        {ready && visitor?.kind === "customer" && (
          <div className="space-y-6">
            <NavyCard code={visitor.code} points={visitor.pointsBalance} />
            <p className="text-center text-sm text-muted-warm">{visitor.email}</p>
            <div className="text-center">
              <button type="button" data-testid="delete-account" className="text-sm font-bold text-fire-warm" onClick={() => { setConfirmOpen(true); setError(""); setConfirmText(""); }}>Delete account</button>
            </div>
            {confirmOpen && (
              <form onSubmit={removeAccount} data-testid="delete-account-confirm" className="cozy-card space-y-4 p-6">
                <h2 className="text-3xl font-bold text-primary-warm">Delete this account?</h2>
                <p className="text-sm text-muted-warm">This erases your email and login, including the password. Your name is removed from past tickets. Orders and the points ledger stay attached to customer ID {visitor.code} so the truck can keep its records. Your points are forfeited. The ID is closed: it can&apos;t sign in, earn, or spend points, and it can&apos;t be restored or reused.</p>
                <label className="block text-sm font-semibold">Type DELETE or re-enter your password
                  <input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" autoComplete="off" />
                </label>
                {error && <p className="text-sm font-semibold text-fire-warm">{error}</p>}
                <div className="flex gap-2">
                  <button type="button" className="rounded-full border border-amber-400/60 px-4 py-2 text-sm font-bold" onClick={() => setConfirmOpen(false)}>Keep account</button>
                  <button disabled={busy || confirmText.length === 0} className="rounded-full bg-fire-warm px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "Deleting…" : "Delete account"}</button>
                </div>
              </form>
            )}
            <OpenTickets tickets={visitor.tickets} onReceipt={saveReceipt} />
          </div>
        )}
        {ready && visitor?.kind === "guest" && (
          <div className="space-y-6" data-testid="guest-account">
            <section className="rounded-[28px] border border-[#c99636]/50 bg-[#0f2544] px-6 py-8 text-center text-white shadow-[0_24px_50px_-28px_rgba(15,37,68,0.85)]">
              <p className="font-handwritten text-3xl text-[#f2c86a]">This visit</p>
              <h1 className="mt-2 font-serif-warm text-5xl font-bold tracking-tight sm:text-6xl">Guest {visitor.number}</h1>
              <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-sky-100/85">This visit lives in this browser tab. If you close the site, this guest spot and these tickets won&apos;t be here when you come back. Save a receipt, and pick up at the trailer under the name on the ticket.</p>
            </section>
            <div className="cozy-card p-5 text-sm text-primary-warm">
              <p className="font-handwritten text-2xl text-fire-warm">Points are for accounts</p>
              <p className="mt-1 text-muted-warm">Guests can&apos;t earn or spend points. Create an account and you&apos;ll get a window code.</p>
              <button type="button" className="mt-3 rounded-full bg-navy-warm px-4 py-2 text-sm font-bold text-amber-300" onClick={() => { hold.current = true; setVisitor(null); setMode("signup"); }}>Create an account</button>
            </div>
            <OpenTickets tickets={visitor.tickets} onReceipt={saveReceipt} />
          </div>
        )}
        {toast && <p role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-navy-warm px-4 py-2 text-sm font-bold text-amber-300 shadow-lg">{toast}</p>}
        {ready && visitor && (
          <p className="mt-6 text-center"><button type="button" onClick={() => void logout()} className="text-sm font-bold text-primary-warm">Sign out</button></p>
        )}
      </main>
    </SiteFrame>
  );
}

function NavyCard({ code, points }: { code: string; points: number }) {
  return (
    <section className="rounded-[28px] border border-[#c99636]/50 bg-[#0f2544] px-6 py-9 text-center text-white shadow-[0_24px_50px_-28px_rgba(15,37,68,0.85)]" data-testid="account-code">
      <p className="font-handwritten text-3xl text-[#f2c86a]">Show this at the window</p>
      <p className="mt-3 font-mono text-5xl font-bold tracking-[0.18em] sm:text-7xl">{code}</p>
      <p className="mt-4 text-sm text-sky-100/80"><span data-testid="account-points" className="font-serif-warm text-3xl font-bold text-white">{points}</span> points · each point is $0.05, redeemed at the truck only</p>
    </section>
  );
}

function OpenTickets({ tickets, onReceipt }: { tickets: OpenTicket[]; onReceipt: (ticket: OpenTicket) => void }) {
  return (
    <section className="space-y-3" data-testid="open-tickets">
      <h2 className="text-2xl font-bold text-primary-warm">Open tickets</h2>
      {tickets.length === 0 && <p className="text-sm text-muted-warm">No open tickets. Completed orders leave this list.</p>}
      {tickets.map((ticket) => (
        <article key={ticket.id} className="cozy-card p-5" data-testid={`open-${ticket.ticket}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-serif-warm text-3xl font-bold text-primary-warm">{ticket.ticket}</p>
              <p className="text-sm font-semibold text-royal-warm">{STATUS_LABEL[ticket.status]}</p>
              <p className="text-sm text-muted-warm">{when(ticket.createdAt)}</p>
              {ticket.customerName && <p className="mt-1 text-sm text-muted-warm">Name on the ticket: {ticket.customerName}</p>}
            </div>
            <button type="button" aria-label={`Download receipt for ${ticket.ticket}`} className="rounded-full border border-[#c99636]/50 bg-white p-2.5 text-[#0f2544] shadow-sm" onClick={() => onReceipt(ticket)}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" strokeLinejoin="round" />
                <circle cx="12" cy="13" r="3.2" />
              </svg>
            </button>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {ticket.items.map((item, index) => (
              <li key={index} className="flex justify-between gap-3">
                <span>{item.quantity}× {item.name}{item.details.length ? ` · ${item.details.join(", ")}` : ""}</span>
                <span className="font-semibold text-gold-warm">{money(item.lineCents)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-right font-serif-warm text-xl font-bold text-primary-warm">{money(ticket.totalCents)}</p>
        </article>
      ))}
    </section>
  );
}
