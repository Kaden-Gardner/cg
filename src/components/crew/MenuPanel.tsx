"use client";

import { useEffect, useState } from "react";
import { btnPrimary } from "./ui";

type MenuEdit = {
  id: string;
  name: string;
  description: string;
  priceCents: number | null;
  doubleDeckerCents: number | null;
  paradiseCents: number | null;
  miniMealCents: number | null;
  baconAddonCents: number | null;
  orderable: boolean;
};

function dollars(cents: number | null) { return cents == null ? "" : (cents / 100).toFixed(2); }
function cents(value: string) { if (!value.trim()) return null; return Math.round(Number(value) * 100); }

export function MenuPanel() {
  const [items, setItems] = useState<MenuEdit[]>([]);
  async function load() {
    const res = await fetch("/api/staff/menu");
    setItems(((await res.json()) as { items: MenuEdit[] }).items);
  }
  useEffect(() => { void load(); }, []);
  async function save(item: MenuEdit) {
    await fetch(`/api/staff/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: item.name,
        description: item.description,
        priceCents: item.priceCents,
        doubleDeckerCents: item.doubleDeckerCents,
        paradiseCents: item.paradiseCents,
        miniMealCents: item.miniMealCents,
        baconAddonCents: item.baconAddonCents,
        orderable: item.orderable,
      }),
    });
    await load();
  }
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <form key={item.id} onSubmit={(event) => { event.preventDefault(); void save(item); }} className="deck-card grid gap-2 p-4 text-sm md:grid-cols-3">
          <input value={item.name} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, name: event.target.value } : row))} className="deck-input font-bold" aria-label="Name" />
          <input value={dollars(item.priceCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, priceCents: cents(event.target.value) } : row))} className="deck-input" placeholder="Sale price" aria-label="Sale price" />
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={item.orderable} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, orderable: event.target.checked } : row))} />Orderable</label>
          <input value={dollars(item.doubleDeckerCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, doubleDeckerCents: cents(event.target.value) } : row))} className="deck-input" placeholder="Double Decker +" aria-label="Double Decker" />
          <input value={dollars(item.paradiseCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, paradiseCents: cents(event.target.value) } : row))} className="deck-input" placeholder="Paradise +" aria-label="Paradise" />
          <input value={dollars(item.miniMealCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, miniMealCents: cents(event.target.value) } : row))} className="deck-input" placeholder="Mini Meal price" aria-label="Mini Meal" />
          <input value={dollars(item.baconAddonCents)} onChange={(event) => setItems(items.map((row) => row.id === item.id ? { ...row, baconAddonCents: cents(event.target.value) } : row))} className="deck-input" placeholder="Bacon add-on +" aria-label="Bacon" />
          <button className={`${btnPrimary} md:col-span-3`}>Save {item.name}</button>
        </form>
      ))}
    </div>
  );
}
