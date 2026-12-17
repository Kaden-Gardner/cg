"use client";

import { useEffect, useState } from "react";
import type { ChannelCounts, Forecast, RushTimeline, VisitBuckets } from "@/lib/analytics";
import { LoadingBlock } from "./ui";

type Payload = {
  range: string;
  today: string;
  tomorrow: string;
  counts: ChannelCounts;
  visits: VisitBuckets;
  forecast: Forecast;
  rush: RushTimeline;
};

const RANGES = [
  ["today", "Today"],
  ["7", "7 days"],
  ["30", "30 days"],
  ["90", "90 days"],
  ["all", "All time"],
] as const;

export function CustomersPanel() {
  const [range, setRange] = useState<string>("30");
  const [data, setData] = useState<Payload | null>(null);

  useEffect(() => {
    let stop = false;
    setData(null);
    void fetch(`/api/staff/analytics?range=${range}`, { cache: "no-store" }).then(async (res) => {
      if (!res.ok || stop) return;
      setData((await res.json()) as Payload);
    });
    return () => { stop = true; };
  }, [range]);

  if (!data) return <LoadingBlock label="Loading customers" />;
  const maxVisit = Math.max(data.visits.once, data.visits.twice, data.visits.regular, 1);
  const maxHour = Math.max(...data.rush.hours.map((hour) => hour.count), 1);

  return (
    <div className="space-y-4" data-testid="customers-page">
      <div className="flex flex-wrap gap-2">
        {RANGES.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setRange(id)} className={`rounded-full px-4 py-2 text-sm font-bold ${range === id ? "bg-navy text-gold" : "bg-white text-navy"}`}>{label}</button>
        ))}
      </div>

      <section className="grid gap-3 sm:grid-cols-2" data-testid="channel-counts">
        <CountCard title="DoorDash / Grubhub" value={data.counts.doordash + data.counts.grubhub} detail={`DoorDash ${data.counts.doordash} · Grubhub ${data.counts.grubhub}${data.counts.otherDelivery ? ` · Other delivery ${data.counts.otherDelivery}` : ""}`} />
        <CountCard title="Online guests" value={data.counts.guests} detail="Completed guest tickets" />
        <CountCard title="Registered customers" value={data.counts.registered} detail="Completed tickets, not the trailer" />
        <CountCard title="SS Retirement" value={data.counts.trailer} detail="FFFFFFFF walk-up tickets" />
      </section>

      <section className="deck-card p-5" data-testid="visit-buckets">
        <p className="font-hand text-2xl text-fire">The 3-visit goal</p>
        <h2 className="font-serif text-3xl text-navy">How often registered customers come back</h2>
        <p className="mt-1 text-sm text-muted">{data.visits.customers} customers in this range. Deleted accounts stay with their original ID.</p>
        <div className="mt-4 space-y-3">
          <Bar label="Once" count={data.visits.once} max={maxVisit} />
          <Bar label="Twice" count={data.visits.twice} max={maxVisit} />
          <Bar label="3 or more" count={data.visits.regular} max={maxVisit} goal />
        </div>
      </section>

      <section className="deck-card p-5" data-testid="tomorrow-forecast">
        <p className="font-hand text-2xl text-fire">Tomorrow only</p>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-serif text-3xl text-navy">{data.forecast.weekday}</h2>
          {data.forecast.badge && <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-navy">{data.forecast.badge}</span>}
        </div>
        <p className="text-sm text-muted">{data.tomorrow}</p>
        {data.forecast.ready ? (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div><p className="text-xs font-bold uppercase text-muted">Total customers</p><p className="font-serif text-4xl text-navy">{data.forecast.total}</p></div>
            <div><p className="text-xs font-bold uppercase text-muted">Returning</p><p className="font-serif text-4xl text-navy">{data.forecast.returning}</p></div>
          </div>
        ) : (
          <p className="mt-4 font-serif text-2xl text-navy">Waiting for completed ticket history</p>
        )}
        <p className="mt-3 text-sm text-muted">{data.forecast.note}</p>
      </section>

      <section className="deck-card p-5" data-testid="rush-timeline">
        <p className="font-hand text-2xl text-fire">Open to close</p>
        <h2 className="font-serif text-3xl text-navy">Today's rush</h2>
        <p className="text-sm text-muted">{data.rush.openLabel} – {data.rush.closeLabel} · {data.today}</p>
        {data.rush.ready ? (
          <>
            <p className="mt-2 text-sm font-bold text-fire">{data.rush.peakLabel}</p>
            <div className="mt-4 space-y-2">
              {data.rush.hours.map((hour) => (
                <div key={hour.hour} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-2 text-sm">
                  <span className={`font-semibold ${hour.hour === data.rush.nowHour ? "text-royal" : "text-navy"}`}>{hour.label}{hour.hour === data.rush.nowHour ? " · now" : ""}</span>
                  <span className="h-3 overflow-hidden rounded-full bg-[#f4efe4]">
                    <span className={`block h-full rounded-full ${hour.rush ? "bg-fire" : "bg-gold"}`} style={{ width: `${Math.max(4, (hour.count / maxHour) * 100)}%` }} />
                  </span>
                  <span className="text-right font-bold text-navy">{hour.count}{hour.rush ? " Rush" : ""}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted">{data.rush.note}</p>
          </>
        ) : (
          <p className="mt-4 text-sm text-muted">{data.rush.note}</p>
        )}
      </section>
    </div>
  );
}

function CountCard({ title, value, detail }: { title: string; value: number; detail: string }) {
  return (
    <article className="deck-card p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{title}</p>
      <p className="font-serif text-4xl text-navy">{value}</p>
      <p className="text-sm text-muted">{detail}</p>
    </article>
  );
}

function Bar({ label, count, max, goal }: { label: string; count: number; max: number; goal?: boolean }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm font-bold text-navy"><span>{label}</span><span>{count}</span></div>
      <div className="h-3 overflow-hidden rounded-full bg-[#f4efe4]">
        <div className={`h-full rounded-full ${goal ? "bg-fire" : "bg-navy"}`} style={{ width: `${Math.max(count ? 6 : 0, (count / max) * 100)}%` }} />
      </div>
    </div>
  );
}
