"use client";

import { FormEvent, useEffect, useState } from "react";
import { money, when } from "@/lib/format";
import { btnDanger, btnGold, btnPrimary, btnRoyal, Empty, formatQty, LoadingBlock, LowStockBanner } from "./ui";

type InventoryRow = {
  id: string;
  name: string;
  unit: string;
  onHand: number;
  packSize: number;
  packPriceCents: number;
  unitCostCents: number;
  lowStockThreshold: number;
  low: boolean;
  history: { packPriceCents: number; packSize: number; quantityAdded: number; note: string }[];
};

type Movement = {
  id: string;
  name: string;
  unit: string;
  delta: number;
  quantityAfter: number;
  reason: string;
  note: string;
  ticket: string;
  employeeName: string;
  at: string;
};

const REASON: Record<string, string> = {
  RESTOCK: "Restock",
  COUNT: "Count",
  WASTE: "Waste",
  ORDER: "Order",
  CANCEL: "Restored",
};

export function InventoryPanel({ manager }: { manager: boolean }) {
  const [items, setItems] = useState<InventoryRow[] | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [form, setForm] = useState({ name: "", unit: "each", packSize: "1", packPrice: "", onHand: "0", low: "0" });
  const [adjust, setAdjust] = useState<{ id: string; action: "restock" | "count" | "waste" } | null>(null);
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [size, setSize] = useState("");

  async function load() {
    const [itemRes, moveRes] = await Promise.all([
      fetch("/api/staff/inventory"),
      fetch("/api/staff/inventory/movements"),
    ]);
    if (itemRes.ok) setItems(((await itemRes.json()) as { items: InventoryRow[] }).items);
    if (moveRes.ok) setMovements(((await moveRes.json()) as { movements: Movement[] }).movements);
  }

  useEffect(() => { void load(); }, []);

  async function add(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/staff/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        unit: form.unit,
        packSize: Number(form.packSize),
        packPriceCents: Math.round(Number(form.packPrice) * 100),
        onHand: Number(form.onHand),
        lowStockThreshold: Number(form.low),
      }),
    });
    setForm({ name: "", unit: "each", packSize: "1", packPrice: "", onHand: "0", low: "0" });
    await load();
  }

  async function saveAdjust(event: FormEvent) {
    event.preventDefault();
    if (!adjust) return;
    await fetch(`/api/staff/inventory/${adjust.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: adjust.action,
        quantity: Number(qty),
        packPriceCents: adjust.action === "restock" && price ? Math.round(Number(price) * 100) : undefined,
        packSize: adjust.action === "restock" && size ? Number(size) : undefined,
      }),
    });
    setAdjust(null);
    setQty("");
    setPrice("");
    setSize("");
    await load();
  }

  if (!items) return <LoadingBlock label="Loading inventory" />;
  const low = items.filter((item) => item.low).map((item) => ({ name: item.name, onHand: item.onHand, unit: item.unit }));

  return (
    <div className="space-y-4">
      <LowStockBanner items={low} />
      {items.length === 0 && <Empty title="No inventory yet" body="Add an ingredient to start tracking stock and recipe cost." />}
      <div className="grid gap-3 lg:grid-cols-2">
        {items.map((item) => (
          <article key={item.id} className={`deck-card p-4 ${item.low ? "ring-2 ring-fire" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-serif text-2xl text-navy">{item.name}</h2>
              <p className="text-right font-bold text-navy">{formatQty(item.onHand)} {item.unit}</p>
            </div>
            <p className="text-sm text-muted">Pack {money(item.packPriceCents)} / {item.packSize} → {money(Math.round(item.unitCostCents))} per {item.unit}</p>
            {item.low && <p className="text-sm font-bold text-fire">Low — threshold {formatQty(item.lowStockThreshold)}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} onClick={() => setAdjust({ id: item.id, action: "restock" })}>Restock</button>
              <button type="button" className={btnRoyal} onClick={() => setAdjust({ id: item.id, action: "count" })}>Count</button>
              <button type="button" className={btnDanger} onClick={() => setAdjust({ id: item.id, action: "waste" })}>Waste</button>
              {manager && <button type="button" className={btnGhostSafe()} onClick={() => void fetch(`/api/staff/inventory/${item.id}`, { method: "DELETE" }).then(load)}>Remove</button>}
            </div>
            {adjust?.id === item.id && (
              <form onSubmit={saveAdjust} className="mt-3 grid gap-2 rounded-2xl bg-[#f4efe4] p-3 sm:grid-cols-2">
                <label className="text-xs font-bold text-navy sm:col-span-2">{adjust.action === "count" ? "Quantity on hand now" : adjust.action === "waste" ? "Quantity wasted" : "Quantity received"}
                  <input required value={qty} onChange={(event) => setQty(event.target.value)} className="deck-input mt-1" inputMode="decimal" />
                </label>
                {adjust.action === "restock" && (
                  <>
                    <label className="text-xs font-bold text-navy">Pack price $<input value={price} onChange={(event) => setPrice(event.target.value)} className="deck-input mt-1" inputMode="decimal" /></label>
                    <label className="text-xs font-bold text-navy">Units in the pack<input value={size} onChange={(event) => setSize(event.target.value)} className="deck-input mt-1" inputMode="decimal" /></label>
                  </>
                )}
                <button className={`${btnGold} sm:col-span-2`}>Save {adjust.action}</button>
              </form>
            )}
            {item.history[0] && <p className="mt-2 text-xs text-muted">Last cost: pack {money(item.history[0].packPriceCents)} / {item.history[0].packSize}, added {item.history[0].quantityAdded}. {item.history[0].note}</p>}
          </article>
        ))}
      </div>
      {manager && (
        <form onSubmit={add} className="deck-card grid gap-2 p-4 md:grid-cols-3">
          <h2 className="font-serif text-2xl text-navy md:col-span-3">Add an ingredient</h2>
          <input required placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="deck-input" />
          <select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} className="deck-input">{["each", "lb", "oz", "slice", "bun"].map((unit) => <option key={unit}>{unit}</option>)}</select>
          <input placeholder="Pack size" value={form.packSize} onChange={(event) => setForm({ ...form, packSize: event.target.value })} className="deck-input" />
          <input placeholder="Pack price $" value={form.packPrice} onChange={(event) => setForm({ ...form, packPrice: event.target.value })} className="deck-input" />
          <input placeholder="On hand" value={form.onHand} onChange={(event) => setForm({ ...form, onHand: event.target.value })} className="deck-input" />
          <input placeholder="Low-stock threshold" value={form.low} onChange={(event) => setForm({ ...form, low: event.target.value })} className="deck-input" />
          <button className={`${btnPrimary} md:col-span-3`}>Add inventory item</button>
        </form>
      )}
      <section className="deck-card overflow-x-auto p-4">
        <h2 className="font-serif text-2xl text-navy">Why stock changed</h2>
        <p className="mb-3 text-sm text-muted">Orders deduct from recipes. Cancels and refunds put it back. Restocks, counts, and waste are logged here too.</p>
        {movements.length === 0 ? <p className="text-sm text-muted">No movements yet.</p> : (
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted"><tr><th className="py-2">When</th><th>Item</th><th>Change</th><th>After</th><th>Why</th></tr></thead>
            <tbody>
              {movements.map((row) => (
                <tr key={row.id} className="border-t border-navy/10">
                  <td className="py-2 text-muted">{when(row.at)}</td>
                  <td className="font-semibold text-navy">{row.name}</td>
                  <td>{row.delta > 0 ? "+" : ""}{formatQty(row.delta)} {row.unit}</td>
                  <td>{formatQty(row.quantityAfter)}</td>
                  <td>{REASON[row.reason] ?? row.reason}{row.ticket ? ` · ${row.ticket}` : ""}{row.note ? ` · ${row.note}` : ""}{row.employeeName ? ` · ${row.employeeName}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function btnGhostSafe() {
  return "rounded-full border border-navy/15 bg-white px-4 py-2.5 text-sm font-bold text-navy";
}
