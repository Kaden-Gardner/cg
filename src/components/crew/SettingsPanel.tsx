"use client";

import { FormEvent, useEffect, useState } from "react";
import { btnDanger, btnPrimary } from "./ui";

type Fee = { channel: string; label: string; commissionPercent: number; flatFeeCents: number; processingPercent: number; processingFlatCents: number };
type SettingsForm = {
  salesTaxPercent: number;
  salesTaxEnabled: boolean;
  stockDeductOn: string;
  doordashUrl: string;
  uberEatsUrl: string;
  grubhubUrl: string;
  otherDeliveryName: string;
  otherDeliveryUrl: string;
  pointsPromoEnabled: boolean;
  pointsPromo: number;
};

export function SettingsPanel() {
  const [settings, setSettings] = useState<SettingsForm | null>(null);
  const [fees, setFees] = useState<Fee[]>([]);
  const [saved, setSaved] = useState("");
  useEffect(() => {
    void fetch("/api/staff/settings").then(async (res) => {
      const data = (await res.json()) as { settings: SettingsForm; fees: Fee[] };
      setSettings(data.settings);
      setFees(data.fees);
    });
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    await fetch("/api/staff/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings, fees }) });
    setSaved("Settings saved.");
  }
  if (!settings) return <p className="text-sm text-muted">Loading settings…</p>;
  return (
    <form onSubmit={save} className="deck-card max-w-3xl space-y-4 p-5">
      <fieldset className="rounded-2xl border border-navy/10 p-4">
        <legend className="px-1 font-serif text-xl text-navy">Sales tax</legend>
        <p className="text-sm text-muted">Off by default. Reports always keep pre-tax sales and sales tax on separate lines. While this is off, new orders record $0 tax.</p>
        <label className="mt-3 flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={settings.salesTaxEnabled} onChange={(event) => setSettings({ ...settings, salesTaxEnabled: event.target.checked })} />
          Charge sales tax
        </label>
        <label className="mt-3 block text-sm font-bold">Rate %
          <input value={settings.salesTaxPercent} onChange={(event) => setSettings({ ...settings, salesTaxPercent: Number(event.target.value) })} disabled={!settings.salesTaxEnabled} className="deck-input mt-1 disabled:bg-[#f4efe4]" inputMode="decimal" />
        </label>
      </fieldset>
      <label className="block text-sm font-bold">Deduct stock when
        <select value={settings.stockDeductOn} onChange={(event) => setSettings({ ...settings, stockDeductOn: event.target.value })} className="deck-input mt-1 font-normal">
          <option value="COMPLETED">Order is completed</option>
          <option value="PREPARING">Order is accepted (Start preparing)</option>
        </select>
      </label>
      <p className="text-sm text-muted">Completing an order still deducts if stock was not taken earlier. Cancelling or refunding a completed order puts the ingredients back. A ticket is never deducted twice.</p>
      <fieldset className="rounded-2xl border border-navy/10 p-4">
        <legend className="px-1 font-serif text-xl text-navy">Points promo</legend>
        <p className="text-sm text-muted">Off by default. When it&apos;s on, a ready ticket can award this many points instead of the points the items would earn. It can&apos;t be combined with using points.</p>
        <label className="mt-3 flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={settings.pointsPromoEnabled} onChange={(event) => setSettings({ ...settings, pointsPromoEnabled: event.target.checked })} />
          Allow the promo on tickets
        </label>
        <label className="mt-3 block text-sm font-bold">Promo points
          <input type="number" min={1} max={500} value={settings.pointsPromo} onChange={(event) => setSettings({ ...settings, pointsPromo: Number(event.target.value) })} className="deck-input mt-1 font-normal" />
        </label>
      </fieldset>
      <label className="block text-sm font-bold">DoorDash URL<input value={settings.doordashUrl} onChange={(event) => setSettings({ ...settings, doordashUrl: event.target.value })} className="deck-input mt-1 font-normal" /></label>
      <label className="block text-sm font-bold">Uber Eats URL<input value={settings.uberEatsUrl} onChange={(event) => setSettings({ ...settings, uberEatsUrl: event.target.value })} className="deck-input mt-1 font-normal" /></label>
      <label className="block text-sm font-bold">Grubhub URL<input value={settings.grubhubUrl} onChange={(event) => setSettings({ ...settings, grubhubUrl: event.target.value })} className="deck-input mt-1 font-normal" /></label>
      <label className="block text-sm font-bold">Other delivery name<input value={settings.otherDeliveryName} onChange={(event) => setSettings({ ...settings, otherDeliveryName: event.target.value })} className="deck-input mt-1 font-normal" /></label>
      <label className="block text-sm font-bold">Other delivery URL<input value={settings.otherDeliveryUrl} onChange={(event) => setSettings({ ...settings, otherDeliveryUrl: event.target.value })} className="deck-input mt-1 font-normal" /></label>
      {fees.map((fee) => (
        <div key={fee.channel} className="grid gap-2 rounded-2xl bg-[#f4efe4] p-3 md:grid-cols-4">
          <p className="font-bold md:col-span-4">{fee.label}</p>
          <input type="number" step="0.1" value={fee.commissionPercent} onChange={(event) => setFees(fees.map((row) => row.channel === fee.channel ? { ...row, commissionPercent: Number(event.target.value) } : row))} className="deck-input" aria-label={`${fee.label} commission percent`} />
          <input type="number" value={fee.flatFeeCents} onChange={(event) => setFees(fees.map((row) => row.channel === fee.channel ? { ...row, flatFeeCents: Number(event.target.value) } : row))} className="deck-input" aria-label={`${fee.label} flat fee cents`} />
          <input type="number" step="0.1" value={fee.processingPercent} onChange={(event) => setFees(fees.map((row) => row.channel === fee.channel ? { ...row, processingPercent: Number(event.target.value) } : row))} className="deck-input" aria-label={`${fee.label} processing percent`} />
          <input type="number" value={fee.processingFlatCents} onChange={(event) => setFees(fees.map((row) => row.channel === fee.channel ? { ...row, processingFlatCents: Number(event.target.value) } : row))} className="deck-input" aria-label={`${fee.label} processing flat cents`} />
        </div>
      ))}
      {saved && <p className="text-sm font-semibold text-navy">{saved}</p>}
      <button className={btnPrimary}>Save settings</button>
      <TicketNumbers />
    </form>
  );
}

function TicketNumbers() {
  const [nextTicket, setNextTicket] = useState("");
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    void fetch("/api/staff/ticket-counter", { cache: "no-store" }).then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as { nextTicket?: string };
      setNextTicket(data.nextTicket ?? "");
    });
  }, [note]);
  async function reset() {
    setNote("");
    const res = await fetch("/api/staff/ticket-counter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: typed }),
    });
    const data = (await res.json()) as { error?: string; nextTicket?: string };
    if (!res.ok) {
      setNote(data.error || "Couldn't reset ticket numbers.");
      return;
    }
    setTyped("");
    setNextTicket(data.nextTicket ?? "0000");
    setNote("The next ticket number is 0000.");
  }
  return (
    <fieldset className="rounded-2xl border border-navy/10 p-4">
      <legend className="px-1 font-serif text-xl text-navy">Ticket numbers</legend>
      <p className="text-sm text-muted">Orders are numbered in hex from 0000 through FFFF, then they wrap. The next number is {nextTicket || "…"}.</p>
      <label className="mt-3 block text-sm font-bold">Type 0000 to reset
        <input value={typed} onChange={(event) => setTyped(event.target.value)} className="deck-input mt-1 font-mono" />
      </label>
      <button type="button" className={`${btnDanger} mt-3`} onClick={() => void reset()}>Reset next ticket to 0000</button>
      {note && <p className="mt-2 text-sm font-semibold text-navy">{note}</p>}
    </fieldset>
  );
}
