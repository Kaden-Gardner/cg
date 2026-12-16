"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { money } from "@/lib/format";
import { formatRatio } from "@/lib/money";
import type { SalesView } from "@/lib/sales-view";
import { Empty, Kpi, LoadingBlock } from "./ui";

const RevenueChart = dynamic(() => import("./SalesCharts").then((mod) => mod.RevenueChart), { ssr: false, loading: () => <div className="h-[260px] animate-pulse rounded-2xl bg-[#f4efe4]" /> });
const HourChart = dynamic(() => import("./SalesCharts").then((mod) => mod.HourChart), { ssr: false, loading: () => <div className="h-[260px] animate-pulse rounded-2xl bg-[#f4efe4]" /> });
const WeekdayChart = dynamic(() => import("./SalesCharts").then((mod) => mod.WeekdayChart), { ssr: false, loading: () => <div className="h-[260px] animate-pulse rounded-2xl bg-[#f4efe4]" /> });
const ItemChart = dynamic(() => import("./SalesCharts").then((mod) => mod.ItemChart), { ssr: false, loading: () => <div className="h-[260px] animate-pulse rounded-2xl bg-[#f4efe4]" /> });
const CategoryChart = dynamic(() => import("./SalesCharts").then((mod) => mod.CategoryChart), { ssr: false, loading: () => <div className="h-[260px] animate-pulse rounded-2xl bg-[#f4efe4]" /> });

type Range = "today" | "week" | "month" | "custom";

export function SalesPanel() {
  const [range, setRange] = useState<Range>("week");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [basis, setBasis] = useState<"net" | "gross">("net");
  const [sales, setSales] = useState<SalesView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (range === "custom" && (!from || !to || from > to)) return;
    let stop = false;
    setLoading(true);
    const params = new URLSearchParams({ basis });
    if (range === "custom") {
      params.set("from", from);
      params.set("to", to);
    } else {
      params.set("range", range);
    }
    fetch(`/api/staff/sales?${params}`, { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as { sales?: SalesView; error?: string };
        if (!res.ok || !data.sales) throw new Error(data.error || "load");
        return data.sales;
      })
      .then((next) => {
        if (!stop) {
          setSales(next);
          setError("");
        }
      })
      .catch(() => {
        if (!stop) setError("Sales didn't load.");
      })
      .finally(() => {
        if (!stop) setLoading(false);
      });
    return () => {
      stop = true;
    };
  }, [range, from, to, basis]);

  const exportHref = range === "custom"
    ? `/api/staff/sales/export?from=${from}&to=${to}`
    : `/api/staff/sales/export?range=${range}`;

  return (
    <div className="space-y-4" data-testid="sales-page">
      <div className="flex flex-wrap items-center gap-2">
        {(["today", "week", "month", "custom"] as Range[]).map((id) => (
          <button key={id} type="button" onClick={() => setRange(id)} className={`rounded-full px-4 py-2 text-sm font-bold capitalize ${range === id ? "bg-navy text-gold" : "bg-white text-navy"}`}>
            {id === "week" ? "7 days" : id}
          </button>
        ))}
        <button type="button" onClick={() => setBasis("net")} className={`rounded-full px-4 py-2 text-sm font-bold ${basis === "net" ? "bg-gold text-navy" : "bg-white text-navy"}`}>Net revenue</button>
        <button type="button" onClick={() => setBasis("gross")} className={`rounded-full px-4 py-2 text-sm font-bold ${basis === "gross" ? "bg-gold text-navy" : "bg-white text-navy"}`}>Gross sales</button>
        <a className={`${from && to || range !== "custom" ? "bg-royal text-white" : "pointer-events-none bg-white text-muted"} rounded-full px-4 py-2 text-sm font-bold`} href={exportHref}>Export CSV</a>
      </div>
      {range === "custom" && (
        <div className="flex flex-wrap gap-2">
          <label className="text-sm font-bold text-navy">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="deck-input mt-1" /></label>
          <label className="text-sm font-bold text-navy">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="deck-input mt-1" /></label>
        </div>
      )}
      {sales && (
        <p className="max-w-3xl text-sm text-muted">
          {sales.taxEnabled
            ? `Sales tax is on at ${sales.taxPercent}%. Pre-tax sales and tax are kept on separate lines.`
            : "Sales tax is off, so the tax line stays at $0. Turn it on in Settings when you want reports to split pre-tax and tax."}{" "}
          {sales.formula}
        </p>
      )}
      {loading && <LoadingBlock label="Loading sales" />}
      {error && <Empty title="Sales unavailable" body={error} />}
      {!loading && sales && sales.orderCount === 0 && <Empty title="No realized sales in this range" body="Completed and delivered orders count. Open tickets stay off this page until they're completed." />}
      {!loading && sales && sales.orderCount > 0 && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="sales-kpis">
            <Kpi label="Pre-tax sales" value={money(sales.grossCents)} hint={sales.label} />
            <Kpi label="Sales tax" value={money(sales.taxCents)} hint={sales.taxEnabled ? `${sales.taxPercent}% of pre-tax` : "Off"} />
            <Kpi label="Orders" value={String(sales.orderCount)} hint={sales.averageTicketCents == null ? "" : `Average ticket ${money(sales.averageTicketCents)}`} />
            <Kpi label="Ingredient cost" value={money(sales.costCents)} />
            <Kpi label="Profit" value={money(sales.profitCents)} hint={`Net revenue ${money(sales.netCents)}`} />
            <Kpi label="Profit ratio" value={formatRatio(sales.basis === "gross" ? sales.grossCents : sales.netCents, sales.costCents)} hint={sales.basisLabel} />
          </section>
          <section className="deck-card min-w-0 p-4">
            <h2 className="font-serif text-2xl text-navy">Revenue over time</h2>
            <p className="mb-3 text-sm text-muted">Pre-tax sales stacked with sales tax.</p>
            <RevenueChart data={sales.revenueByDay} />
          </section>
          <div className="grid gap-4 xl:grid-cols-2">
            <section className="deck-card min-w-0 p-4">
              <h2 className="mb-3 font-serif text-2xl text-navy">Orders by hour</h2>
              <HourChart data={sales.ordersByHour} />
            </section>
            <section className="deck-card min-w-0 p-4">
              <h2 className="mb-3 font-serif text-2xl text-navy">Sales by day</h2>
              <WeekdayChart data={sales.ordersByWeekday} />
            </section>
            <section className="deck-card min-w-0 p-4">
              <h2 className="mb-3 font-serif text-2xl text-navy">Top items</h2>
              {sales.topItems.length === 0 ? <p className="text-sm text-muted">No items in this range.</p> : <ItemChart data={sales.topItems} />}
            </section>
            <section className="deck-card min-w-0 p-4">
              <h2 className="mb-3 font-serif text-2xl text-navy">Sales by category</h2>
              {sales.byCategory.length === 0 ? <p className="text-sm text-muted">No categories in this range.</p> : <CategoryChart data={sales.byCategory} />}
            </section>
          </div>
          <section className="deck-card overflow-x-auto p-4">
            <h2 className="mb-3 font-serif text-2xl text-navy">Top items</h2>
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr><th className="py-2">Item</th><th>Sold</th><th>Pre-tax</th><th>Cost</th></tr>
              </thead>
              <tbody>
                {sales.topItems.map((item) => (
                  <tr key={item.itemId} className="border-t border-navy/10">
                    <td className="py-2 font-semibold text-navy">{item.name}</td>
                    <td>{item.quantity}</td>
                    <td>{money(item.preTaxCents)}</td>
                    <td>{money(item.costCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
