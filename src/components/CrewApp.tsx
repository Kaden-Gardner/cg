"use client";

import { FormEvent, useEffect, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import { clearCrewVisit, hasCrewVisit, markCrewVisit } from "@/lib/crew-visit";
import { Board } from "./crew/Board";
import { Dashboard } from "./crew/Dashboard";
import { GalleryPanel } from "./crew/GalleryPanel";
import { History } from "./crew/History";
import { InventoryPanel } from "./crew/InventoryPanel";
import { MenuPanel } from "./crew/MenuPanel";
import { RecipesPanel } from "./crew/RecipesPanel";
import { ReportsPanel } from "./crew/ReportsPanel";
import { SalesPanel } from "./crew/SalesPanel";
import { SettingsPanel } from "./crew/SettingsPanel";
import { Shell, type Tab } from "./crew/Shell";
import { TeamPanel } from "./crew/TeamPanel";

type Me = { id: string; employeeId: string; name: string; email: string; role: string; notifyEmail: boolean; notifyPush: boolean };

type VisitGate = "checking" | "in" | "out";

export function CrewApp() {
  const { status } = useSession();
  const [gate, setGate] = useState<VisitGate>("checking");
  const [me, setMe] = useState<Me | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    fetch("/api/auth/providers").then(async (res) => {
      const data = (await res.json()) as Record<string, unknown>;
      setGoogle(Boolean(data.google));
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    if (hasCrewVisit(window.sessionStorage)) {
      setGate("in");
      return;
    }
    // Revoke the JWT, then clear the cookie. A new tab does not share sessionStorage.
    void endRememberedSession().finally(() => {
      if (active) setGate("out");
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (gate !== "out" || status !== "authenticated") return;
    // A session read that was already in flight can set the cookie again after sign-out.
    void signOut({ redirect: false });
  }, [gate, status]);

  useEffect(() => {
    if (gate !== "in" || status !== "authenticated") {
      setMe(null);
      return;
    }
    let active = true;
    fetch("/api/staff/me").then(async (res) => {
      if (!active) return;
      if (!res.ok) {
        setMe(null);
        return;
      }
      const data = (await res.json()) as { me: Me };
      setMe(data.me);
    });
    return () => {
      active = false;
    };
  }, [status, gate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const result = await signIn("credentials", { employeeId, password, redirect: false });
    if (result?.error || !result?.ok) {
      setError("Employee ID or password is incorrect.");
      return;
    }
    markCrewVisit(window.sessionStorage);
    setGate("in");
  }

  async function sendReset(event: FormEvent) {
    event.preventDefault();
    const res = await fetch("/api/auth/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const data = (await res.json()) as { message?: string; error?: string };
    setNote(data.message || data.error || "Check with a manager.");
  }

  if (gate === "checking" || (gate === "in" && (status === "loading" || (status === "authenticated" && !me)))) {
    return <main className="flex min-h-dvh items-center justify-center bg-page text-navy">Opening the crew deck…</main>;
  }

  if (gate !== "in" || !me) {
    return (
      <main className="grid min-h-dvh bg-page lg:grid-cols-[22rem_1fr]">
        <section className="flex flex-col justify-between bg-navy px-8 py-10 text-white">
          <img src="/logo.png" alt="Captain G's" className="w-48" />
          <div>
            <p className="font-hand text-4xl text-gold">SS Retirement galley</p>
            <h1 className="font-serif text-4xl">Crew deck</h1>
            <p className="mt-3 max-w-xs text-sm text-sky">Tickets, stock, recipes, and sales for the truck.</p>
          </div>
          <p className="text-xs text-white/60">Managers and crew only.</p>
        </section>
        <section className="flex items-center justify-center px-4 py-12">
          <form onSubmit={forgot ? sendReset : submit} data-testid="crew-login" className="deck-card w-full max-w-md p-8">
            <p className="font-hand text-3xl text-fire">{forgot ? "Reset" : "Sign in"}</p>
            <h2 className="font-serif text-3xl text-navy">{forgot ? "Reset password" : "Employee sign-in"}</h2>
            {forgot ? (
              <label className="mt-6 block text-sm font-bold text-navy">Email<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" className="deck-input mt-1 font-normal" /></label>
            ) : (
              <>
                <label className="mt-6 block text-sm font-bold text-navy">Employee ID<input data-testid="employee-id" value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} autoComplete="username" className="deck-input mt-1 font-normal" /></label>
                <label className="mt-4 block text-sm font-bold text-navy">Password<input data-testid="employee-pin" value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" className="deck-input mt-1 font-normal" /></label>
              </>
            )}
            {(error || note) && <p className="mt-3 text-sm font-semibold text-navy">{error || note}</p>}
            <button type="submit" className="mt-5 w-full rounded-full bg-navy py-3 font-bold text-gold">{forgot ? "Send reset link" : "Sign in"}</button>
            <button type="button" className="mt-3 w-full text-sm font-semibold text-royal" onClick={() => { setForgot((value) => !value); setError(""); setNote(""); }}>{forgot ? "Back to sign-in" : "Forgot password"}</button>
            {google && !forgot && <button type="button" className="mt-2 w-full rounded-full border border-navy py-3 text-sm font-bold text-navy" onClick={() => { markCrewVisit(window.sessionStorage); void signIn("google", { callbackUrl: "/staff" }); }}>Sign in with Google</button>}
          </form>
        </section>
      </main>
    );
  }

  return <Deck me={me} onSignOut={() => { void leaveCrew(); }} />;
}

async function endRememberedSession() {
  await fetch("/api/staff/session/end", { method: "POST" }).catch(() => undefined);
  await signOut({ redirect: false });
}

async function leaveCrew() {
  clearCrewVisit(window.sessionStorage);
  await fetch("/api/staff/session/end", { method: "POST" }).catch(() => undefined);
  await signOut({ callbackUrl: "/staff" });
}

function Deck({ me, onSignOut }: { me: Me; onSignOut: () => void }) {
  const manager = me.role === "MANAGER";
  const [tab, setTab] = useState<Tab>("dashboard");
  return (
    <Shell tab={tab} onTab={setTab} me={me} onSignOut={onSignOut}>
      {tab === "dashboard" && <Dashboard onOpen={setTab} />}
      {tab === "board" && <Board me={me} />}
      {tab === "history" && <History />}
      {tab === "sales" && <SalesPanel />}
      {tab === "inventory" && <InventoryPanel manager={manager} />}
      {tab === "recipes" && <RecipesPanel manager={manager} />}
      {tab === "reports" && <ReportsPanel manager={manager} />}
      {tab === "gallery" && <GalleryPanel />}
      {tab === "menu" && manager && <MenuPanel />}
      {tab === "team" && manager && <TeamPanel />}
      {tab === "settings" && manager && <SettingsPanel />}
    </Shell>
  );
}
