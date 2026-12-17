"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Customer = { email: string; code: string; pointsBalance: number };

export function AccountPage() {
  const [customer, setCustomer] = useState<Customer | null>(null);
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

  async function load() {
    const res = await fetch("/api/account/me", { cache: "no-store" });
    if (!res.ok) {
      setCustomer(null);
      setReady(true);
      return;
    }
    const data = (await res.json()) as { customer: Customer };
    setCustomer(data.customer);
    setReady(true);
  }

  useEffect(() => {
    void load();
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
    await load();
  }

  async function logout() {
    await fetch("/api/account/logout", { method: "POST" });
    setCustomer(null);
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
    setCustomer(null);
    setConfirmOpen(false);
    setDeleted(true);
  }

  if (!ready) {
    return <main className="mx-auto max-w-3xl px-4 py-16 text-primary-warm">Loading your account…</main>;
  }

  if (deleted) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-12" data-testid="account-deleted">
        <Link href="/" className="mb-6 font-serif-warm text-2xl font-bold text-primary-warm">CAPTAIN G&apos;S</Link>
        <div className="cozy-card space-y-3 p-6">
          <p className="font-handwritten text-3xl text-fire-warm">Account closed</p>
          <h1 className="font-serif-warm text-3xl font-bold text-primary-warm">Your account has been deleted.</h1>
          <p className="text-sm text-muted-warm">Your email and login are gone. Orders and points history stay on your customer ID for the truck. That ID is closed and can&apos;t be used again.</p>
          <Link href="/" className="inline-flex rounded-full bg-navy-warm px-5 py-3 text-sm font-bold text-amber-300">Back to the menu</Link>
        </div>
      </main>
    );
  }

  if (!customer) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
        <Link href="/" className="mb-6 font-serif-warm text-2xl font-bold text-primary-warm">CAPTAIN G&apos;S</Link>
        <form onSubmit={submit} className="cozy-card space-y-4 p-6" data-testid="account-auth">
          <p className="font-handwritten text-3xl text-fire-warm">{mode === "signup" ? "Join the regulars" : "Welcome back"}</p>
          <h1 className="font-serif-warm text-3xl font-bold text-primary-warm">{mode === "signup" ? "Create an account" : "Sign in"}</h1>
          <label className="block text-sm font-semibold">Email
            <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
          </label>
          <label className="block text-sm font-semibold">Password
            <input required type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
          </label>
          {mode === "signup" && (
            <label className="flex items-start gap-2 text-sm">
              <input data-testid="agree-terms" type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} className="mt-1" required />
              <span>I agree to the <Link href="/terms" className="font-bold text-royal-warm" target="_blank">Terms of Service and Privacy Policy</Link></span>
            </label>
          )}
          {error && <p className="text-sm font-semibold text-fire-warm">{error}</p>}
          <button disabled={busy || (mode === "signup" && !agree)} className="w-full rounded-full bg-fire-warm py-3 font-bold text-white disabled:opacity-50">{busy ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}</button>
          <button type="button" className="w-full text-sm font-semibold text-royal-warm" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); setAgree(false); }}>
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
        <p className="font-handwritten text-3xl text-amber-300">Your points</p>
        <p data-testid="account-points" className="mt-2 font-serif-warm text-7xl font-bold sm:text-8xl">{customer.pointsBalance}</p>
        <p className="mt-6 font-handwritten text-3xl text-amber-300">Show this code at the window</p>
        <p className="mt-2 font-mono text-5xl font-bold tracking-[0.18em] sm:text-7xl">{customer.code}</p>
        <p className="mt-4 text-sm text-sky-100/80">Each point is $0.05, redeemed at the truck only</p>
      </section>
      <p className="text-center text-sm text-muted-warm">{customer.email}</p>
      <div className="text-center">
        <button type="button" data-testid="delete-account" className="text-sm font-bold text-fire-warm" onClick={() => { setConfirmOpen(true); setError(""); setConfirmText(""); }}>Delete account</button>
      </div>
      {confirmOpen && (
        <form onSubmit={removeAccount} data-testid="delete-account-confirm" className="cozy-card space-y-4 p-6">
          <h2 className="font-serif-warm text-3xl font-bold text-primary-warm">Delete this account?</h2>
          <p className="text-sm text-muted-warm">This erases your email and login, including the password. Your name is removed from past tickets. Orders and the points ledger stay attached to customer ID {customer.code} so the truck can keep its records. Your points are forfeited. The ID is closed: it can&apos;t sign in, earn, or spend points, and it can&apos;t be restored or reused.</p>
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
    </main>
  );
}
