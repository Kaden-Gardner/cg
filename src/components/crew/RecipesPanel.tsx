"use client";

import { useEffect, useState } from "react";
import { btnGold, btnPrimary } from "./ui";

type InventoryRow = { id: string; name: string };
type Line = { inventoryItemId: string; optionKey: string; quantity: number };

export function RecipesPanel({ manager }: { manager: boolean }) {
  const [menu, setMenu] = useState<{ id: string; name: string }[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [itemId, setItemId] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [saved, setSaved] = useState("");

  useEffect(() => {
    void Promise.all([
      fetch("/api/staff/menu").then(async (res) => setMenu(((await res.json()) as { items: { id: string; name: string }[] }).items)),
      fetch("/api/staff/inventory").then(async (res) => setInventory(((await res.json()) as { items: InventoryRow[] }).items)),
    ]);
  }, []);

  async function open(id: string) {
    setItemId(id);
    setSaved("");
    if (!id) {
      setLines([]);
      return;
    }
    const res = await fetch(`/api/staff/recipes/${id}`);
    const data = (await res.json()) as { lines: Line[] };
    setLines(data.lines);
  }

  async function save() {
    await fetch(`/api/staff/recipes/${itemId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines }) });
    setSaved("Recipe saved. Crew can read these amounts on the ticket. Stock is not changed.");
  }

  return (
    <div className="space-y-3">
      <p className="max-w-3xl text-sm text-muted" data-testid="recipe-note">A recipe is a training card. Each line is how much of an ingredient goes into one menu item. It is not taken out of inventory. Option keys cover the base recipe and upgrades: base, mini, double, bacon, pocket, drink, mini-drink, side:beach-stix, mini-side:beach-stix, meat:sausage, meat:ham. Mini replaces base. Double Decker adds the double lines.</p>
      <select value={itemId} onChange={(event) => void open(event.target.value)} className="deck-input max-w-md">
        <option value="">Choose a menu item</option>
        {menu.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      {itemId && lines.length === 0 && <p className="text-sm text-muted">This item has no recipe lines yet.</p>}
      {lines.map((line, index) => (
        <div key={`${line.inventoryItemId}-${index}`} className="deck-card grid gap-2 p-3 md:grid-cols-4">
          <select value={line.inventoryItemId} onChange={(event) => setLines(lines.map((row, i) => i === index ? { ...row, inventoryItemId: event.target.value } : row))} className="deck-input" aria-label="Ingredient">
            {inventory.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <input value={line.optionKey} onChange={(event) => setLines(lines.map((row, i) => i === index ? { ...row, optionKey: event.target.value } : row))} className="deck-input" aria-label="Option key" />
          <input type="number" step="0.25" value={line.quantity} onChange={(event) => setLines(lines.map((row, i) => i === index ? { ...row, quantity: Number(event.target.value) } : row))} className="deck-input" aria-label="Quantity" />
          {manager && <button type="button" className="text-sm font-bold text-fire" onClick={() => setLines(lines.filter((_, i) => i !== index))}>Remove</button>}
        </div>
      ))}
      {itemId && manager && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} onClick={() => setLines([...lines, { inventoryItemId: inventory[0]?.id ?? "", optionKey: "base", quantity: 1 }])}>Add ingredient</button>
          <button type="button" className={btnGold} onClick={() => void save()}>Save recipe</button>
        </div>
      )}
      {saved && <p className="text-sm font-semibold text-navy">{saved}</p>}
    </div>
  );
}
