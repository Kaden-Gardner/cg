"use client";

import { useEffect, useRef, useState } from "react";
import { channelLabel } from "@/lib/channels";
import { elapsedLabel, money, STATUS_LABEL } from "@/lib/format";
import type { OrderStatus, StaffOrder } from "@/lib/types";
import { btnDanger, btnGold, btnPrimary, btnRoyal, Empty, LowStockBanner } from "./ui";

type Me = { notifyEmail: boolean };
type Column = { status: OrderStatus; title: string; hint: string };

const COLUMNS: Column[] = [
  { status: "received", title: "Received", hint: "New tickets" },
  { status: "preparing", title: "Preparing", hint: "On the line" },
  { status: "ready", title: "Ready", hint: "At the window" },
];

export function Board({ me }: { me: Me }) {
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [low, setLow] = useState<{ name: string; onHand: number; unit: string }[]>([]);
  const [sound, setSound] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [emailOn, setEmailOn] = useState(me.notifyEmail);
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

  async function setStatus(id: string, status: OrderStatus) {
    await fetch(`/api/staff/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
  }

  return (
    <div className="space-y-4">
      <LowStockBanner items={low} />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { const next = !sound; setSound(next); if (next) chime(); }} className={`rounded-full px-4 py-2 text-sm font-bold ${sound ? "bg-gold text-navy" : "bg-white text-navy"}`}>{sound ? "Chime on" : "Chime off"}</button>
        <button type="button" className="rounded-full bg-white px-4 py-2 text-sm font-bold text-navy" onClick={() => { const next = !emailOn; setEmailOn(next); void fetch("/api/staff/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notifyEmail: next }) }); }}>Email alerts {emailOn ? "on" : "off"}</button>
        <button type="button" className="rounded-full bg-white px-4 py-2 text-sm font-bold text-navy" onClick={() => void enablePush()}>Phone alerts</button>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        {COLUMNS.map((column) => {
          const items = orders.filter((order) => order.status === column.status);
          return (
            <section key={column.status} className="space-y-3">
              <header className="flex items-baseline justify-between">
                <div>
                  <h2 className="font-serif text-2xl text-navy">{column.title}</h2>
                  <p className="text-xs text-muted">{column.hint}</p>
                </div>
                <span className="rounded-full bg-navy px-2.5 py-1 text-xs font-bold text-gold">{items.length}</span>
              </header>
              {items.length === 0 && <Empty title="Clear" body={`No ${column.title.toLowerCase()} tickets.`} />}
              {items.map((order) => (
                <article key={order.id} data-testid={`ticket-${order.ticket}`} className="deck-card p-4">
                  <div className="flex justify-between gap-3">
                    <div>
                      <p className="font-serif text-2xl text-gold">{order.ticket}</p>
                      <h3 className="font-serif text-2xl text-navy">{order.customerName}</h3>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{elapsedLabel(order.createdAt, now)}</p>
                      <p className="text-xs uppercase text-muted">{STATUS_LABEL[order.status]}</p>
                    </div>
                  </div>
                  <p className="mt-1 text-xs font-bold uppercase text-royal">{channelLabel(order.channel ?? "TRUCK")}</p>
                  <ul className="mt-3 space-y-2 border-t border-navy/10 pt-3">
                    {order.items.map((item, index) => (
                      <li key={index}>
                        <p className="font-semibold">{item.quantity}× {item.name}{item.bermuda ? " △" : ""}</p>
                        {item.details.length > 0 && <p className="text-xs text-muted">{item.details.join(" · ")}</p>}
                        {item.instructions && <p className="text-xs italic">“{item.instructions}”</p>}
                      </li>
                    ))}
                  </ul>
                  {order.pickupNote && <p className="mt-2 rounded-2xl bg-[#f4efe4] px-3 py-2 text-sm">Note: {order.pickupNote}</p>}
                  <p className="mt-2 text-right font-serif text-xl font-bold text-navy">{money(order.totalCents)}</p>
                  <div className="mt-3 grid gap-2">
                    {order.status === "received" && <button type="button" onClick={() => order.id && void setStatus(order.id, "preparing")} className={btnRoyal}>Start preparing</button>}
                    {order.status === "preparing" && <button type="button" onClick={() => order.id && void setStatus(order.id, "ready")} className={btnGold}>Mark ready</button>}
                    {order.status === "ready" && <button type="button" onClick={() => order.id && void setStatus(order.id, "completed")} className={btnPrimary}>Complete</button>}
                    <button type="button" onClick={() => order.id && void setStatus(order.id, "cancelled")} className={btnDanger}>Cancel</button>
                  </div>
                </article>
              ))}
            </section>
          );
        })}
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
