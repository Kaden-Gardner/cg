"use client";

import { FormEvent, useEffect, useState } from "react";
import { businessDate, TRUCK_TIME_ZONE } from "@/lib/dates";
import { channelLabel } from "@/lib/channels";
import { money } from "@/lib/format";
import { formatMargin, formatRatio } from "@/lib/money";
import { btnDanger, btnPrimary, Kpi } from "./ui";

type ReportShape = {
  basisLabel: string;
  formula: string;
  total: {
    grossCents: number;
    taxCents: number;
    feeCents: number;
    netCents: number;
    costCents: number;
    revenueCents: number;
    profitCents: number;
    itemsSold: number;
    orderCount: number;
    averageTicketCents: number | null;
  };
  days: { businessDate: string; revenueCents: number; costCents: number; grossCents: number; netCents: number; profitCents: number; itemsSold: number }[];
  channels: { channel: string; grossCents: number; taxCents: number; feeCents: number; netCents: number }[];
  items: { itemId: string; name: string; itemsSold: number; grossCents: number; costCents: number; revenueCents: number }[];
};

export function ReportsPanel({ manager }: { manager: boolean }) {
  const [month, setMonth] = useState(() => businessDate(TRUCK_TIME_ZONE).slice(0, 7));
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input type="month" value={month} onChange={(event) => { setMonth(event.target.value); void load(basis, event.target.value); }} className="deck-input max-w-[12rem]" aria-label="Month" />
        <button type="button" className={`rounded-full px-4 py-2 text-sm font-bold ${basis === "net" ? "bg-gold text-navy" : "bg-white text-navy"}`} onClick={() => { setBasis("net"); void load("net"); }}>Net revenue</button>
        <button type="button" className={`rounded-full px-4 py-2 text-sm font-bold ${basis === "gross" ? "bg-gold text-navy" : "bg-white text-navy"}`} onClick={() => { setBasis("gross"); void load("gross"); }}>Gross sales</button>
        <a className="rounded-full bg-navy px-4 py-2 text-sm font-bold text-gold" href={`/api/staff/reports/pdf?month=${month}&basis=${basis}`}>Monthly PDF</a>
        <a className="rounded-full bg-white px-4 py-2 text-sm font-bold text-navy" href={`/api/staff/reports/pdf?date=${businessDate(TRUCK_TIME_ZONE)}&basis=${basis}`}>Today&apos;s PDF</a>
      </div>
      {report && (
        <section className="deck-card p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-royal">{report.basisLabel}</p>
          <p className="font-serif text-6xl text-navy" data-testid="profit-ratio">{formatRatio(report.total.revenueCents, report.total.costCents)}</p>
          <p className="max-w-2xl text-sm text-muted">{report.formula} Sales tax stays on its own line, including when it is $0.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Pre-tax sales" value={money(report.total.grossCents)} />
            <Kpi label="Sales tax" value={money(report.total.taxCents)} />
            <Kpi label="Fees" value={money(report.total.feeCents)} />
            <Kpi label="Net revenue" value={money(report.total.netCents)} />
            <Kpi label="Ingredient cost" value={money(report.total.costCents)} />
            <Kpi label="Profit" value={money(report.total.profitCents)} />
            <Kpi label="Margin" value={formatMargin(report.total.revenueCents, report.total.costCents)} />
            <Kpi label="Orders" value={String(report.total.orderCount)} hint={report.total.averageTicketCents == null ? `${report.total.itemsSold} items` : `Avg ${money(report.total.averageTicketCents)}`} />
          </div>
          <h3 className="mt-6 font-serif text-2xl text-navy">By channel</h3>
          {report.channels.length === 0 && <p className="text-sm text-muted">No completed sales this month.</p>}
          {report.channels.map((channel) => <p key={channel.channel} className="text-sm">{channelLabel(channel.channel)} · pre-tax {money(channel.grossCents)} · tax {money(channel.taxCents)} · fees {money(channel.feeCents)} · net {money(channel.netCents)}</p>)}
          <h3 className="mt-6 font-serif text-2xl text-navy">By item</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="text-xs uppercase text-muted"><th className="py-2">Item</th><th>Sold</th><th>Pre-tax</th><th>Cost</th><th>Profit ratio</th></tr></thead>
              <tbody>{report.items.map((item) => <tr key={item.itemId} className="border-t border-navy/10"><td className="py-2">{item.name}</td><td>{item.itemsSold}</td><td>{money(item.grossCents)}</td><td>{money(item.costCents)}</td><td className="font-bold">{formatRatio(item.revenueCents, item.costCents)}</td></tr>)}</tbody>
            </table>
          </div>
          <h3 className="mt-6 font-serif text-2xl text-navy">Inventory used</h3>
          {usage.length === 0 && <p className="text-sm text-muted">No stock was used or wasted in this month.</p>}
          {usage.map((row, index) => <p key={index} className="text-sm">{row.businessDate} · {row.name} · used {row.usedQty} {row.unit} · waste {row.wasteQty}</p>)}
        </section>
      )}
      {manager && <DeliveryAndExpenses onSaved={() => void load()} />}
    </div>
  );
}

function DeliveryAndExpenses({ onSaved }: { onSaved: () => void }) {
  const [channel, setChannel] = useState("DOORDASH");
  const [date, setDate] = useState(() => businessDate(TRUCK_TIME_ZONE));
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
      <form onSubmit={logSale} className="deck-card space-y-2 p-4">
        <h3 className="font-serif text-2xl text-navy">Log a delivery sale</h3>
        <select value={channel} onChange={(event) => setChannel(event.target.value)} className="deck-input">{["DOORDASH", "UBER_EATS", "GRUBHUB", "OTHER"].map((id) => <option key={id} value={id}>{channelLabel(id)}</option>)}</select>
        <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="deck-input" aria-label="Sale date" />
        <select value={itemId} onChange={(event) => setItemId(event.target.value)} className="deck-input" aria-label="Menu item">{menu.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <input type="number" min={1} value={qty} onChange={(event) => setQty(Number(event.target.value))} className="deck-input" aria-label="Quantity" />
        <input type="number" min={1} value={orders} onChange={(event) => setOrders(Number(event.target.value))} className="deck-input" aria-label="Order count for flat fees" />
        <button className={btnPrimary}>Add to sales</button>
      </form>
      <form onSubmit={logExpense} className="deck-card space-y-2 p-4">
        <h3 className="font-serif text-2xl text-navy">Other expense</h3>
        <input type="number" step="0.01" placeholder="Amount $" value={expense} onChange={(event) => setExpense(event.target.value)} className="deck-input" aria-label="Expense amount" />
        <button className={btnDanger}>Log expense on {date}</button>
      </form>
    </div>
  );
}
