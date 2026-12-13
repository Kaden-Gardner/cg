"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import { channelLabel } from "@/lib/channels";
import { elapsedLabel, money, STATUS_LABEL } from "@/lib/format";
import { formatMargin, formatRatio } from "@/lib/money";
import type { OrderStatus, StaffOrder } from "@/lib/types";

type Tab = "board" | "inventory" | "recipes" | "reports" | "gallery" | "menu" | "team" | "settings";
type Me = { id: string; employeeId: string; name: string; email: string; role: string; notifyEmail: boolean; notifyPush: boolean };

export function CrewApp() {
  const { status } = useSession();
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
    if (status !== "authenticated") return;
    fetch("/api/staff/me").then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as { me: Me };
      setMe(data.me);
    });
  }, [status]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const result = await signIn("credentials", { employeeId, password, redirect: false });
    if (result?.error) setError("Employee ID or password is incorrect.");
  }

  async function sendReset(event: FormEvent) {
    event.preventDefault();
    const res = await fetch("/api/auth/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const data = (await res.json()) as { message?: string; error?: string };
    setNote(data.message || data.error || "Check with a manager.");
  }

  if (status === "loading") {
    return <main className="flex min-h-dvh items-center justify-center bg-[#0c1c33] text-amber-200">Opening the crew deck…</main>;
  }

  if (!me) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#0c1c33] px-4">
        <form onSubmit={forgot ? sendReset : submit} data-testid="crew-login" className="w-full max-w-md rounded-[28px] bg-page p-8">
          <img src="/logo.png" alt="Captain G's" className="mx-auto mb-2 w-52" />
          <p className="font-hand text-center text-3xl text-fire">Crew deck</p>
          <h1 className="text-center font-serif text-3xl font-bold text-navy">{forgot ? "Reset password" : "Employee sign-in"}</h1>
          {forgot ? (
            <label className="mt-6 block text-sm font-bold text-navy">Email<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" /></label>
          ) : (
            <>
              <label className="mt-6 block text-sm font-bold text-navy">Employee ID<input data-testid="employee-id" value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} autoComplete="username" className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" /></label>
              <label className="mt-4 block text-sm font-bold text-navy">Password<input data-testid="employee-pin" value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" /></label>
            </>
          )}
          {(error || note) && <p className="mt-3 text-sm font-semibold text-navy">{error || note}</p>}
          <button className="mt-5 w-full rounded-full bg-navy py-3 font-bold text-amber-300">{forgot ? "Send reset link" : "Sign in"}</button>
          <button type="button" className="mt-3 w-full text-sm font-semibold text-royal" onClick={() => { setForgot((value) => !value); setError(""); setNote(""); }}>{forgot ? "Back to sign-in" : "Forgot password"}</button>
          {google && !forgot && <button type="button" className="mt-2 w-full rounded-full border border-navy py-3 text-sm font-bold text-navy" onClick={() => void signIn("google", { callbackUrl: "/staff" })}>Sign in with Google</button>}
        </form>
      </main>
    );
  }

  return <Deck me={me} onSignOut={() => void signOut({ callbackUrl: "/staff" })} />;
}

function Deck({ me, onSignOut }: { me: Me; onSignOut: () => void }) {
  const manager = me.role === "MANAGER";
  const tabs: Tab[] = ["board", "inventory", "recipes", "reports", "gallery", ...(manager ? (["menu", "team", "settings"] as Tab[]) : [])];
  const [tab, setTab] = useState<Tab>("board");
  return (
    <main className="min-h-dvh bg-[#0c1c33] text-white">
      <header className="flex flex-wrap items-center gap-3 border-b border-white/10 px-4 py-3">
        <img src="/logo.png" alt="" className="h-12 w-auto" />
        <div className="min-w-0 flex-1"><p className="font-hand text-2xl leading-none text-amber-200">SS Retirement galley</p><h1 className="font-serif text-2xl">Crew deck</h1></div>
        <p className="text-sm text-sky-100/80">{me.name} · {me.role === "MANAGER" ? "Manager" : "Crew"}</p>
        <button type="button" onClick={onSignOut} className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold">Sign out</button>
      </header>
      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {tabs.map((id) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold capitalize ${tab === id ? "bg-amber-300 text-navy" : "bg-white/10"}`}>{id}</button>
        ))}
      </div>
      <div className="px-4 pb-10">
        {tab === "board" && <Board me={me} />}
        {tab === "inventory" && <Inventory manager={manager} />}
        {tab === "recipes" && <Recipes manager={manager} />}
        {tab === "reports" && <Reports manager={manager} />}
        {tab === "gallery" && <Gallery />}
        {tab === "menu" && manager && <MenuEditor />}
        {tab === "team" && manager && <Team />}
        {tab === "settings" && manager && <SettingsPanel />}
      </div>
    </main>
  );
}

function Board({ me }: { me: Me }) {
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [low, setLow] = useState<{ name: string; onHand: number; unit: string }[]>([]);
  const [sound, setSound] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const seen = useRef<Set<string> | null>(null);
  const soundRef = useRef(false);
  useEffect(() => { soundRef.current = sound; }, [sound]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let stop = false;
    const pull = async () => {
      const res = await fetch("/api/staff/orders", { cache: "no-store" });
      if (!res.ok || stop) return;
      const data = (await res.json()) as { orders: StaffOrder[]; lowStock: { name: string; onHand: number; unit: string }[] };
      if (seen.current) {
        const fresh = data.orders.filter((order) => !seen.current?.has(order.id ?? ""));
        for (const order of data.orders) if (order.id) seen.current.add(order.id);
        if (fresh.length && soundRef.current) chime();
      } else {
        seen.current = new Set(data.orders.map((order) => order.id ?? ""));
      }
      setOrders(data.orders);
      setLow(data.lowStock);
    };
    void pull();
    const poll = window.setInterval(() => void pull(), 2000);
    const events = new EventSource("/api/staff/events");
    events.onmessage = () => void pull();
    return () => { stop = true; window.clearInterval(poll); events.close(); };
  }, []);
  const active = orders.filter((order) => order.status === "received" || order.status === "preparing");
  async function setStatus(id: string, status: OrderStatus) {
    await fetch(`/api/staff/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
  }
  async function alerts(patch: Partial<Me>) {
    await fetch("/api/staff/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
  }
  return (
    <div>
      {low.length > 0 && <p className="mb-3 rounded-2xl bg-fire/20 px-4 py-2 text-sm">Low stock: {low.map((item) => `${item.name} (${item.onHand} ${item.unit})`).join(", ")}</p>}
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => { const next = !sound; setSound(next); if (next) chime(); }} className={`rounded-full px-4 py-2 text-sm font-bold ${sound ? "bg-amber-300 text-navy" : "bg-white/10"}`}>{sound ? "Chime on" : "Chime off"}</button>
        <button type="button" className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold" onClick={() => void alerts({ notifyEmail: !me.notifyEmail })}>Email alerts {me.notifyEmail ? "on" : "off"}</button>
        <button type="button" className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold" onClick={() => void enablePush()}>Phone alerts</button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {active.map((order) => (
          <article key={order.id} data-testid={`ticket-${order.ticket}`} className="rounded-[24px] bg-page p-4 text-ink">
            <div className="flex justify-between"><div><p className="font-serif text-2xl text-gold">{order.ticket}</p><h2 className="font-serif text-2xl text-navy">{order.customerName}</h2></div><div className="text-right"><p className="font-bold">{elapsedLabel(order.createdAt, now)}</p><p className="text-xs uppercase text-muted">{STATUS_LABEL[order.status]}</p></div></div>
            <p className="mt-1 text-xs font-bold uppercase text-royal">{channelLabel(order.channel ?? "TRUCK")}</p>
            <ul className="mt-3 space-y-2 border-t border-amber-200 pt-3">
              {order.items.map((item, index) => <li key={index}><p className="font-semibold">{item.quantity}× {item.name}{item.bermuda ? " △" : ""}</p><p className="text-xs text-muted">{item.details.join(" · ")}</p>{item.instructions && <p className="text-xs italic">“{item.instructions}”</p>}</li>)}
            </ul>
            {order.pickupNote && <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm">Note: {order.pickupNote}</p>}
            <p className="mt-2 text-right font-serif font-bold">{money(order.totalCents)}</p>
            <div className="mt-3 grid gap-2">
              {order.status === "received" && <button type="button" onClick={() => order.id && void setStatus(order.id, "preparing")} className="rounded-2xl bg-royal py-3 font-bold text-white">Start Preparing</button>}
              {order.status === "preparing" && <button type="button" onClick={() => order.id && void setStatus(order.id, "ready")} className="rounded-2xl bg-gold py-3 font-bold text-navy">Mark Ready</button>}
              {order.status === "ready" && <button type="button" onClick={() => order.id && void setStatus(order.id, "completed")} className="rounded-2xl bg-emerald-600 py-3 font-bold text-white">Complete</button>}
              {order.status !== "completed" && order.status !== "cancelled" && <button type="button" onClick={() => order.id && void setStatus(order.id, "cancelled")} className="rounded-2xl border border-fire py-2 text-sm font-bold text-fire">Cancel</button>}
            </div>
          </article>
        ))}
        {active.length === 0 && <p className="text-sky-100/70">No active tickets. New orders show up here on their own.</p>}
      </div>
    </div>
  );
}

async function enablePush() {
  const keyRes = await fetch("/api/push/vapid");
  const key = (await keyRes.json()) as { publicKey: string | null };
  if (!key.publicKey || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    window.alert("Phone alerts need VAPID keys in the host settings, and a browser that allows notifications.");
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key.publicKey) });
  await fetch("/api/staff/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(subscription) });
}

function Inventory({ manager }: { manager: boolean }) {
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [form, setForm] = useState({ name: "", unit: "each", packSize: "1", packPrice: "", onHand: "0", low: "0" });
  async function load() {
    const res = await fetch("/api/staff/inventory");
    if (res.ok) setItems(((await res.json()) as { items: InventoryRow[] }).items);
  }
  useEffect(() => { void load(); }, []);
  async function add(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/staff/inventory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: form.name, unit: form.unit, packSize: Number(form.packSize), packPriceCents: Math.round(Number(form.packPrice) * 100), onHand: Number(form.onHand), lowStockThreshold: Number(form.low) }) });
    await load();
  }
  async function adjust(id: string, action: string, extra?: Record<string, unknown>) {
    const quantity = window.prompt(action === "count" ? "Quantity on hand now" : action === "waste" ? "Quantity wasted" : "Quantity received");
    if (!quantity) return;
    let packPriceCents: number | undefined;
    let packSize: number | undefined;
    if (action === "restock") {
      const price = window.prompt("Pack price in dollars (what you paid)");
      const size = window.prompt("How many units in that pack?");
      if (price && size) {
        packPriceCents = Math.round(Number(price) * 100);
        packSize = Number(size);
      }
    }
    await fetch(`/api/staff/inventory/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, quantity: Number(quantity), packPriceCents, packSize, ...extra }) });
    await load();
  }
  return (
    <div className="space-y-4 text-ink">
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((item) => (
          <article key={item.id} className={`rounded-3xl bg-page p-4 ${item.low ? "ring-2 ring-fire" : ""}`}>
            <div className="flex justify-between"><h2 className="font-serif text-2xl text-navy">{item.name}</h2><p className="font-bold">{item.onHand} {item.unit}</p></div>
            <p className="text-sm text-muted">Pack {money(item.packPriceCents)} / {item.packSize} → {money(Math.round(item.unitCostCents))} per {item.unit}</p>
            {item.low && <p className="text-sm font-bold text-fire">Low — threshold {item.lowStockThreshold}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="rounded-full bg-navy px-3 py-2 text-xs font-bold text-amber-300" onClick={() => void adjust(item.id, "restock")}>Restock</button>
              <button type="button" className="rounded-full bg-royal px-3 py-2 text-xs font-bold text-white" onClick={() => void adjust(item.id, "count")}>Count</button>
              <button type="button" className="rounded-full bg-fire px-3 py-2 text-xs font-bold text-white" onClick={() => void adjust(item.id, "waste")}>Waste</button>
              {manager && <button type="button" className="rounded-full border px-3 py-2 text-xs font-bold" onClick={() => void fetch(`/api/staff/inventory/${item.id}`, { method: "DELETE" }).then(load)}>Remove</button>}
            </div>
            {item.history[0] && <p className="mt-2 text-xs text-muted">Last cost: pack {money(item.history[0].packPriceCents)} / {item.history[0].packSize}, added {item.history[0].quantityAdded}. {item.history[0].note}</p>}
          </article>
        ))}
      </div>
      {manager && (
        <form onSubmit={add} className="grid gap-2 rounded-3xl bg-page p-4 text-ink md:grid-cols-3">
          <input required placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="rounded-2xl border px-3 py-2" />
          <select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} className="rounded-2xl border px-3 py-2">{["each", "lb", "oz", "slice", "bun"].map((unit) => <option key={unit}>{unit}</option>)}</select>
          <input placeholder="Pack size" value={form.packSize} onChange={(event) => setForm({ ...form, packSize: event.target.value })} className="rounded-2xl border px-3 py-2" />
          <input placeholder="Pack price $" value={form.packPrice} onChange={(event) => setForm({ ...form, packPrice: event.target.value })} className="rounded-2xl border px-3 py-2" />
          <input placeholder="On hand" value={form.onHand} onChange={(event) => setForm({ ...form, onHand: event.target.value })} className="rounded-2xl border px-3 py-2" />
          <input placeholder="Low-stock threshold" value={form.low} onChange={(event) => setForm({ ...form, low: event.target.value })} className="rounded-2xl border px-3 py-2" />
          <button className="rounded-full bg-navy py-2 font-bold text-amber-300 md:col-span-3">Add inventory item</button>
        </form>
      )}
    </div>
  );
}

type InventoryRow = { id: string; name: string; unit: string; onHand: number; packSize: number; packPriceCents: number; unitCostCents: number; lowStockThreshold: number; low: boolean; history: { packPriceCents: number; packSize: number; quantityAdded: number; note: string }[] };

function Recipes({ manager }: { manager: boolean }) {
  const [menu, setMenu] = useState<{ id: string; name: string }[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [itemId, setItemId] = useState("");
  const [lines, setLines] = useState<{ inventoryItemId: string; optionKey: string; quantity: number }[]>([]);
  useEffect(() => {
    void fetch("/api/staff/menu").then(async (res) => setMenu(((await res.json()) as { items: { id: string; name: string }[] }).items));
    void fetch("/api/staff/inventory").then(async (res) => setInventory(((await res.json()) as { items: InventoryRow[] }).items));
  }, []);
  async function open(id: string) {
    setItemId(id);
    const res = await fetch(`/api/staff/recipes/${id}`);
    const data = (await res.json()) as { lines: { inventoryItemId: string; optionKey: string; quantity: number }[] };
    setLines(data.lines);
  }
  async function save() {
    await fetch(`/api/staff/recipes/${itemId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines }) });
  }
  return (
    <div className="space-y-3 text-ink">
      <select value={itemId} onChange={(event) => void open(event.target.value)} className="rounded-2xl border bg-white px-3 py-2"><option value="">Choose a menu item</option>{menu.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      {lines.map((line, index) => (
        <div key={index} className="grid gap-2 rounded-2xl bg-page p-3 md:grid-cols-4">
          <select value={line.inventoryItemId} onChange={(event) => setLines(lines.map((row, i) => i === index ? { ...row, inventoryItemId: event.target.value } : row))} className="rounded-xl border px-2 py-2">{inventory.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <input value={line.optionKey} onChange={(event) => setLines(lines.map((row, i) => i === index ? { ...row, optionKey: event.target.value } : row))} className="rounded-xl border px-2 py-2" />
          <input type="number" step="0.25" value={line.quantity} onChange={(event) => setLines(lines.map((row, i) => i === index ? { ...row, quantity: Number(event.target.value) } : row))} className="rounded-xl border px-2 py-2" />
          {manager && <button type="button" className="text-sm font-bold text-fire" onClick={() => setLines(lines.filter((_, i) => i !== index))}>Remove</button>}
        </div>
      ))}
      {itemId && manager && (
        <div className="flex gap-2">
          <button type="button" className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-white" onClick={() => setLines([...lines, { inventoryItemId: inventory[0]?.id ?? "", optionKey: "base", quantity: 1 }])}>Add ingredient</button>
          <button type="button" className="rounded-full bg-amber-300 px-4 py-2 text-sm font-bold text-navy" onClick={() => void save()}>Save recipe</button>
        </div>
      )}
      <p className="text-sm text-sky-100/80">Option keys: base, mini, double, bacon, pocket, drink, mini-drink, side:beach-stix, mini-side:beach-stix, meat:sausage, meat:ham. Mini replaces base. Double Decker adds the double lines.</p>
    </div>
  );
}

function Reports({ manager }: { manager: boolean }) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [basis, setBasis] = useState<"net" | "gross">("net");
  const [report, setReport] = useState<ReportShape | null>(null);
  const [usage, setUsage] = useState<{ businessDate: string; name: string; unit: string; usedQty: number; wasteQty: number }[]>([]);
  async function load(nextBasis = basis, nextMonth = month) {
    const res = await fetch(`/api/staff/reports?month=${nextMonth}&basis=${nextBasis}`);
    if (!res.ok) return;
    const data = (await res.json()) as { report: ReportShape; usage: typeof usage };
    setReport(data.report);
    setUsage(data.usage);
  }
  useEffect(() => { void load(); }, []);
  const max = Math.max(1, ...(report?.days.map((day) => Math.abs(day.revenueCents)) ?? [1]));
  return (
    <div className="space-y-4 text-ink">
      <div className="flex flex-wrap gap-2">
        <input type="month" value={month} onChange={(event) => { setMonth(event.target.value); void load(basis, event.target.value); }} className="rounded-full px-3 py-2" />
        <button type="button" className={`rounded-full px-4 py-2 text-sm font-bold ${basis === "net" ? "bg-amber-300 text-navy" : "bg-white"}`} onClick={() => { setBasis("net"); void load("net"); }}>Net revenue</button>
        <button type="button" className={`rounded-full px-4 py-2 text-sm font-bold ${basis === "gross" ? "bg-amber-300 text-navy" : "bg-white"}`} onClick={() => { setBasis("gross"); void load("gross"); }}>Gross sales</button>
        <a className="rounded-full bg-navy px-4 py-2 text-sm font-bold text-amber-300" href={`/api/staff/reports/pdf?month=${month}&basis=${basis}`}>Monthly PDF</a>
        <a className="rounded-full bg-white px-4 py-2 text-sm font-bold text-navy" href={`/api/staff/reports/pdf?date=${new Date().toISOString().slice(0, 10)}&basis=${basis}`}>Today&apos;s PDF</a>
      </div>
      {report && (
        <section className="rounded-[28px] bg-page p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-royal">{report.basisLabel}</p>
          <p className="font-serif text-6xl text-navy" data-testid="profit-ratio">{formatRatio(report.total.revenueCents, report.total.costCents)}</p>
          <p className="max-w-2xl text-sm text-muted">{report.formula}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Gross sales" value={money(report.total.grossCents)} />
            <Stat label="Tax" value={money(report.total.taxCents)} />
            <Stat label="Fees" value={money(report.total.feeCents)} />
            <Stat label="Net revenue" value={money(report.total.netCents)} />
            <Stat label="Cost" value={money(report.total.costCents)} />
            <Stat label="Profit" value={money(report.total.profitCents)} />
            <Stat label="Margin" value={formatMargin(report.total.revenueCents, report.total.costCents)} />
            <Stat label="Items sold" value={String(report.total.itemsSold)} />
          </div>
          <div className="mt-6 flex items-end gap-2 overflow-x-auto">
            {report.days.map((day) => (
              <div key={day.businessDate} className="flex w-12 flex-col items-center">
                <div className="w-8 rounded-t bg-navy" style={{ height: `${Math.max(8, (Math.abs(day.revenueCents) / max) * 120)}px` }} />
                <span className="mt-1 text-[10px] text-muted">{day.businessDate.slice(8)}</span>
                <span className="text-[10px] font-bold">{formatRatio(day.revenueCents, day.costCents)}</span>
              </div>
            ))}
          </div>
          <h3 className="mt-6 font-serif text-2xl text-navy">By channel</h3>
          {report.channels.map((channel) => <p key={channel.channel} className="text-sm">{channelLabel(channel.channel)} · gross {money(channel.grossCents)} · tax {money(channel.taxCents)} · fees {money(channel.feeCents)} · net {money(channel.netCents)}</p>)}
          <h3 className="mt-6 font-serif text-2xl text-navy">By item</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="text-muted"><th>Item</th><th>Sold</th><th>Sales</th><th>Cost</th><th>Profit ratio</th></tr></thead>
              <tbody>{report.items.map((item) => <tr key={item.itemId}><td>{item.name}</td><td>{item.itemsSold}</td><td>{money(item.grossCents)}</td><td>{money(item.costCents)}</td><td className="font-bold">{formatRatio(item.revenueCents, item.costCents)}</td></tr>)}</tbody>
            </table>
          </div>
          <h3 className="mt-6 font-serif text-2xl text-navy">Inventory used</h3>
          {usage.map((row, index) => <p key={index} className="text-sm">{row.businessDate} · {row.name} · used {row.usedQty} {row.unit} · waste {row.wasteQty}</p>)}
        </section>
      )}
      {manager && <DeliveryAndExpenses onSaved={() => void load()} />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-accent px-3 py-2"><p className="text-xs font-bold uppercase text-muted">{label}</p><p className="font-serif text-xl text-navy">{value}</p></div>;
}

type ReportShape = {
  basisLabel: string;
  formula: string;
  total: { grossCents: number; taxCents: number; feeCents: number; netCents: number; costCents: number; revenueCents: number; profitCents: number; itemsSold: number };
  days: { businessDate: string; revenueCents: number; costCents: number; grossCents: number; netCents: number; profitCents: number; itemsSold: number }[];
  channels: { channel: string; grossCents: number; taxCents: number; feeCents: number; netCents: number }[];
  items: { itemId: string; name: string; itemsSold: number; grossCents: number; costCents: number; revenueCents: number }[];
};

function DeliveryAndExpenses({ onSaved }: { onSaved: () => void }) {
  const [channel, setChannel] = useState("DOORDASH");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [itemId, setItemId] = useState("commodore-burger");
  const [qty, setQty] = useState(1);
  const [orders, setOrders] = useState(1);
  const [expense, setExpense] = useState("");
  const [menu, setMenu] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { void fetch("/api/staff/menu").then(async (res) => setMenu(((await res.json()) as { items: { id: string; name: string }[] }).items.filter((item) => item.id !== "the-captain-g"))); }, []);
  async function logSale(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/staff/delivery", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel, businessDate: date, orderCount: orders, customerName: `${channelLabel(channel)} sales`, items: [{ itemId, quantity: qty, doubleDecker: false, paradise: false, miniMeal: false, bacon: false, meat: null, pocketStyle: false, side: null, drink: null, instructions: "" }] }) });
    onSaved();
  }
  async function logExpense(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/staff/expenses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessDate: date, amountCents: Math.round(Number(expense) * 100), note: "Other expense" }) });
    setExpense("");
    onSaved();
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form onSubmit={logSale} className="space-y-2 rounded-3xl bg-page p-4 text-ink">
        <h3 className="font-serif text-2xl text-navy">Log a delivery sale</h3>
        <select value={channel} onChange={(event) => setChannel(event.target.value)} className="w-full rounded-2xl border px-3 py-2">{["DOORDASH", "UBER_EATS", "GRUBHUB", "OTHER"].map((id) => <option key={id} value={id}>{channelLabel(id)}</option>)}</select>
        <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-full rounded-2xl border px-3 py-2" />
        <select value={itemId} onChange={(event) => setItemId(event.target.value)} className="w-full rounded-2xl border px-3 py-2">{menu.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <input type="number" min={1} value={qty} onChange={(event) => setQty(Number(event.target.value))} className="w-full rounded-2xl border px-3 py-2" />
        <input type="number" min={1} value={orders} onChange={(event) => setOrders(Number(event.target.value))} className="w-full rounded-2xl border px-3 py-2" placeholder="Order count for flat fees" />
        <button className="rounded-full bg-navy px-4 py-2 font-bold text-amber-300">Add to sales</button>
      </form>
      <form onSubmit={logExpense} className="space-y-2 rounded-3xl bg-page p-4 text-ink">
        <h3 className="font-serif text-2xl text-navy">Other expense</h3>
        <input type="number" step="0.01" placeholder="Amount $" value={expense} onChange={(event) => setExpense(event.target.value)} className="w-full rounded-2xl border px-3 py-2" />
        <button className="rounded-full bg-fire px-4 py-2 font-bold text-white">Log expense on {date}</button>
      </form>
    </div>
  );
}

function Gallery() {
  const slots = [
    ["heroPhoto", "Hero"], ["homeGallery1", "Home 1"], ["homeGallery2", "Home 2"], ["homeGallery3", "Home 3"], ["homeGallery4", "Home 4"],
    ["truckPhoto", "Truck"], ["aboutPhoto1", "About 1"], ["aboutPhoto2", "About 2"], ["aboutPhoto3", "About 3"],
  ];
  const [menu, setMenu] = useState<{ id: string; name: string; photoUrl?: string | null }[]>([]);
  useEffect(() => { void fetch("/api/staff/menu").then(async (res) => setMenu(((await res.json()) as { items: { id: string; name: string; photoUrl?: string | null }[] }).items)); }, []);
  async function upload(key: string, file: File) {
    const body = new FormData();
    body.set("key", key);
    body.set("file", file);
    await fetch("/api/staff/photos", { method: "POST", body });
    window.location.reload();
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {slots.map(([key, label]) => (
        <label key={key} className="rounded-3xl bg-page p-4 text-ink">
          <span className="font-serif text-xl text-navy">{label}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block text-sm" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(key, file); }} />
        </label>
      ))}
      {menu.map((item) => (
        <label key={item.id} className="rounded-3xl bg-page p-4 text-ink">
          <span className="font-serif text-xl text-navy">{item.name}</span>
          {item.photoUrl && <img src={item.photoUrl} alt="" className="mt-2 h-24 w-full rounded-2xl object-cover" />}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block text-sm" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(`menu:${item.id}`, file); }} />
        </label>
      ))}
    </div>
  );
}

function MenuEditor() {
  const [items, setItems] = useState<MenuEdit[]>([]);
  async function load() {
    const res = await fetch("/api/staff/menu");
    setItems(((await res.json()) as { items: MenuEdit[] }).items);
  }
  useEffect(() => { void load(); }, []);
  async function save(item: MenuEdit) {
    await fetch(`/api/staff/menu/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: item.name, description: item.description, priceCents: item.priceCents, doubleDeckerCents: item.doubleDeckerCents, paradiseCents: item.paradiseCents, miniMealCents: item.miniMealCents, baconAddonCents: item.baconAddonCents, orderable: item.orderable }) });
    await load();
  }
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <form key={item.id} onSubmit={(event) => { event.preventDefault(); void save(item); }} className="grid gap-2 rounded-3xl bg-page p-4 text-sm text-ink md:grid-cols-3">
          <input value={item.name} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, name: event.target.value } : row))} className="rounded-xl border px-2 py-2 font-bold" />
          <input value={dollars(item.priceCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, priceCents: cents(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Sale price" />
          <label className="flex items-center gap-2"><input type="checkbox" checked={item.orderable} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, orderable: event.target.checked } : row))} />Orderable</label>
          <input value={dollars(item.doubleDeckerCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, doubleDeckerCents: cents(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Double Decker +" />
          <input value={dollars(item.paradiseCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, paradiseCents: cents(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Paradise +" />
          <input value={dollars(item.miniMealCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, miniMealCents: cents(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Mini Meal price" />
          <input value={dollars(item.baconAddonCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, baconAddonCents: cents(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Bacon add-on +" />
          <button className="rounded-full bg-navy py-2 font-bold text-amber-300 md:col-span-3">Save {item.name}</button>
        </form>
      ))}
    </div>
  );
}

type MenuEdit = { id: string; name: string; description: string; priceCents: number | null; doubleDeckerCents: number | null; paradiseCents: number | null; miniMealCents: number | null; baconAddonCents: number | null; orderable: boolean };

function dollars(cents: number | null) { return cents == null ? "" : (cents / 100).toFixed(2); }
function cents(value: string) { if (!value.trim()) return null; return Math.round(Number(value) * 100); }

function Team() {
  const [people, setPeople] = useState<{ id: string; employeeId: string; name: string; email: string; role: string; active: boolean }[]>([]);
  const [form, setForm] = useState({ employeeId: "", name: "", email: "", password: "", role: "CREW" });
  const [temp, setTemp] = useState("");
  async function load() { const res = await fetch("/api/staff/employees"); if (res.ok) setPeople(((await res.json()) as { employees: typeof people }).employees); }
  useEffect(() => { void load(); }, []);
  async function add(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/staff/employees", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    setForm({ employeeId: "", name: "", email: "", password: "", role: "CREW" });
    await load();
  }
  async function reset(id: string) {
    const res = await fetch(`/api/staff/employees/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resetPassword: true }) });
    const data = (await res.json()) as { temporaryPassword?: string };
    setTemp(data.temporaryPassword ?? "");
  }
  return (
    <div className="space-y-3 text-ink">
      {temp && <p className="rounded-2xl bg-amber-300 px-4 py-3 font-bold text-navy">Temporary password: {temp}</p>}
      {people.map((person) => (
        <div key={person.id} className="flex flex-wrap items-center justify-between gap-2 rounded-3xl bg-page px-4 py-3">
          <div><p className="font-bold text-navy">{person.name} · {person.employeeId}</p><p className="text-sm text-muted">{person.email} · {person.role} · {person.active ? "Active" : "Inactive"}</p></div>
          <div className="flex gap-2">
            <button type="button" className="rounded-full bg-navy px-3 py-2 text-xs font-bold text-amber-300" onClick={() => void reset(person.id)}>Reset password</button>
            <button type="button" className="rounded-full border px-3 py-2 text-xs font-bold" onClick={() => void fetch(`/api/staff/employees/${person.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !person.active }) }).then(load)}>{person.active ? "Deactivate" : "Activate"}</button>
          </div>
        </div>
      ))}
      <form onSubmit={add} className="grid gap-2 rounded-3xl bg-page p-4 md:grid-cols-2">
        <input required placeholder="Employee ID" value={form.employeeId} onChange={(event) => setForm({ ...form, employeeId: event.target.value })} className="rounded-xl border px-3 py-2" />
        <input required placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="rounded-xl border px-3 py-2" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="rounded-xl border px-3 py-2" />
        <input required type="password" placeholder="Password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="rounded-xl border px-3 py-2" />
        <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="rounded-xl border px-3 py-2"><option value="CREW">Crew</option><option value="MANAGER">Manager</option></select>
        <button className="rounded-full bg-navy py-2 font-bold text-amber-300">Add employee</button>
      </form>
    </div>
  );
}

function SettingsPanel() {
  const [settings, setSettings] = useState<Record<string, string | number>>({});
  const [fees, setFees] = useState<{ channel: string; label: string; commissionPercent: number; flatFeeCents: number; processingPercent: number; processingFlatCents: number }[]>([]);
  useEffect(() => {
    void fetch("/api/staff/settings").then(async (res) => {
      const data = (await res.json()) as { settings: Record<string, string | number>; fees: typeof fees };
      setSettings(data.settings);
      setFees(data.fees);
    });
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/staff/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings, fees }) });
  }
  return (
    <form onSubmit={save} className="space-y-3 rounded-3xl bg-page p-4 text-ink">
      <label className="block text-sm font-bold">Sales tax %<input value={settings.salesTaxPercent ?? ""} onChange={(event) => setSettings({ ...settings, salesTaxPercent: Number(event.target.value) })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" /></label>
      <label className="block text-sm font-bold">Deduct stock when
        <select value={String(settings.stockDeductOn ?? "COMPLETED")} onChange={(event) => setSettings({ ...settings, stockDeductOn: event.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal"><option value="COMPLETED">Order is completed</option><option value="PREPARING">Order is accepted (Start Preparing)</option></select>
      </label>
      <label className="block text-sm font-bold">DoorDash URL<input value={String(settings.doordashUrl ?? "")} onChange={(event) => setSettings({ ...settings, doordashUrl: event.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" /></label>
      <label className="block text-sm font-bold">Uber Eats URL<input value={String(settings.uberEatsUrl ?? "")} onChange={(event) => setSettings({ ...settings, uberEatsUrl: event.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" /></label>
      <label className="block text-sm font-bold">Grubhub URL<input value={String(settings.grubhubUrl ?? "")} onChange={(event) => setSettings({ ...settings, grubhubUrl: event.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" /></label>
      <label className="block text-sm font-bold">Other delivery name<input value={String(settings.otherDeliveryName ?? "")} onChange={(event) => setSettings({ ...settings, otherDeliveryName: event.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" /></label>
      <label className="block text-sm font-bold">Other delivery URL<input value={String(settings.otherDeliveryUrl ?? "")} onChange={(event) => setSettings({ ...settings, otherDeliveryUrl: event.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" /></label>
      {fees.map((fee) => (
        <div key={fee.channel} className="grid gap-2 rounded-2xl bg-accent p-3 md:grid-cols-4">
          <p className="font-bold md:col-span-4">{fee.label}</p>
          <input type="number" step="0.1" value={fee.commissionPercent} onChange={(event) => setFees(fees.map((row) => row.channel === fee.channel ? { ...row, commissionPercent: Number(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Commission %" />
          <input type="number" value={fee.flatFeeCents} onChange={(event) => setFees(fees.map((row) => row.channel === fee.channel ? { ...row, flatFeeCents: Number(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Flat fee cents" />
          <input type="number" step="0.1" value={fee.processingPercent} onChange={(event) => setFees(fees.map((row) => row.channel === fee.channel ? { ...row, processingPercent: Number(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Processing %" />
          <input type="number" value={fee.processingFlatCents} onChange={(event) => setFees(fees.map((row) => row.channel === fee.channel ? { ...row, processingFlatCents: Number(event.target.value) } : row))} className="rounded-xl border px-2 py-2" placeholder="Processing flat cents" />
        </div>
      ))}
      <button className="rounded-full bg-navy px-5 py-3 font-bold text-amber-300">Save settings</button>
    </form>
  );
}

function chime() {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  [523.25, 659.25].forEach((freq, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + index * 0.08);
    osc.stop(now + 0.3);
  });
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}
