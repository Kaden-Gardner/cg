"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { money } from "@/lib/format";
import { formatRatio } from "@/lib/money";
import type { SalesView } from "@/lib/sales-view";
import type { Tab } from "./Shell";
import { Empty, Kpi, LoadingBlock, LowStockBanner } from "./ui";

const RevenueChart = dynamic(() => import("./SalesCharts").then((mod) => mod.RevenueChart), {
  ssr: false,
  loading: () => <div className="h-[260px] animate-pulse rounded-2xl bg-[#f4efe4]" />,
});

type Tickets = { received: number; preparing: number; ready: number };
type Low = { name: string; onHand: number; unit: string };

export function Dashboard({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const [today, setToday] = useState<SalesView | null>(null);
  const [week, setWeek] = useState<SalesView | null>(null);
  const [tickets, setTickets] = useState<Tickets>({ received: 0, preparing: 0, ready: 0 });
  const [low, setLow] = useState<Low[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    fetch("/api/staff/dashboard", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("load");
        return (await res.json()) as { today: SalesView; week: SalesView; tickets: Tickets; lowStock: Low[] };
      })
      .then((data) => {
        if (stop) return;
        setToday(data.today);
        setWeek(data.week);
        setTickets(data.tickets);
        setLow(data.lowStock);
      })
      .catch(() => {
        if (!stop) setError("The dashboard didn't load. Try again in a moment.");
      });
    return () => {
      stop = true;
    };
  }, []);

  if (error) return <Empty title="Dashboard unavailable" body={error} />;
  if (!today || !week) return <LoadingBlock label="Loading dashboard" />;
  const open = tickets.received + tickets.preparing + tickets.ready;

  return (
    <div className="space-y-4" data-testid="crew-dashboard">
      <LowStockBanner items={low} />
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Today's sales" value={money(today.grossCents)} hint="Pre-tax. Tax is listed separately." />
        <Kpi label="Orders" value={String(today.orderCount)} hint={today.averageTicketCents == null ? "No tickets yet" : `Avg ticket ${money(today.averageTicketCents)}`} />
        <Kpi label="Ingredient cost" value={money(today.costCents)} hint={`Profit ${money(today.profitCents)}`} />
        <Kpi label="Profit ratio" value={formatRatio(today.basis === "gross" ? today.grossCents : today.netCents, today.costCents)} hint={today.basisLabel} />
      </section>
      <div className="grid gap-4 xl:grid-cols-3">
        <section className="deck-card min-w-0 p-4 xl:col-span-2">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl text-navy">Revenue, last 7 days</h2>
              <p className="text-sm text-muted">Navy is pre-tax sales. Gold is sales tax.</p>
            </div>
            <button type="button" className="text-sm font-bold text-royal" onClick={() => onOpen("sales")}>Open sales</button>
          </div>
          {week.orderCount === 0 ? <Empty title="No sales yet this week" body="Completed orders show up here as realized revenue." /> : <RevenueChart data={week.revenueByDay} />}
        </section>
        <section className="deck-card flex flex-col p-4">
          <h2 className="font-serif text-2xl text-navy">Open tickets</h2>
          <p className="font-serif text-6xl text-navy">{open}</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex justify-between"><span className="text-muted">Received</span><span className="font-bold">{tickets.received}</span></li>
            <li className="flex justify-between"><span className="text-muted">Preparing</span><span className="font-bold">{tickets.preparing}</span></li>
            <li className="flex justify-between"><span className="text-muted">Ready</span><span className="font-bold">{tickets.ready}</span></li>
          </ul>
          <button type="button" className="mt-auto rounded-full bg-navy px-4 py-2.5 text-sm font-bold text-gold" onClick={() => onOpen("board")}>Go to tickets</button>
          <p className="mt-4 text-xs text-muted">Sales tax {today.taxEnabled ? `is on at ${today.taxPercent}%` : "is off"}. Today's tax {money(today.taxCents)}.</p>
        </section>
      </div>
    </div>
  );
}
