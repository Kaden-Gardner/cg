"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { money } from "@/lib/format";
import type { CategoryPoint, HourPoint, ItemPoint, SalesPoint, WeekdayPoint } from "@/lib/sales-view";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";

const axis = { fill: "#5a6b80", fontSize: 12 };

function dollars(cents: number) {
  if (Math.abs(cents) >= 100000) return `$${Math.round(cents / 100)}`;
  return money(cents);
}

function useChartWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const next = Math.floor(node.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

function Frame({ children }: { children: (width: number) => ReactNode }) {
  const { ref, width } = useChartWidth();
  return (
    <div ref={ref} className="h-[260px] w-full min-w-0">
      {width > 0 ? children(width) : null}
    </div>
  );
}

export function RevenueChart({ data }: { data: SalesPoint[] }) {
  const rows = data.map((point) => ({ ...point, preTax: point.preTaxCents, tax: point.taxCents }));
  return (
    <Frame>
      {(width) => (
        <AreaChart width={width} height={260} data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(15,37,68,0.08)" vertical={false} />
          <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={axis} axisLine={false} tickLine={false} width={56} tickFormatter={(value) => dollars(Number(value))} />
          <Tooltip formatter={(value, name) => [money(Number(value)), name === "tax" ? "Sales tax" : "Pre-tax"]} />
          <Area type="monotone" dataKey="preTax" name="preTax" stackId="sales" stroke="#0f2544" fill="#1e4b8f" fillOpacity={0.85} />
          <Area type="monotone" dataKey="tax" name="tax" stackId="sales" stroke="#c99636" fill="#c99636" fillOpacity={0.9} />
        </AreaChart>
      )}
    </Frame>
  );
}

export function HourChart({ data }: { data: HourPoint[] }) {
  return (
    <Frame>
      {(width) => (
        <BarChart width={width} height={260} data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(15,37,68,0.08)" vertical={false} />
          <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} interval={1} />
          <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} width={32} />
          <Tooltip formatter={(value) => [Number(value), "Orders"]} />
          <Bar dataKey="orders" fill="#1e4b8f" radius={[6, 6, 0, 0]} />
        </BarChart>
      )}
    </Frame>
  );
}

export function WeekdayChart({ data }: { data: WeekdayPoint[] }) {
  return (
    <Frame>
      {(width) => (
        <BarChart width={width} height={260} data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(15,37,68,0.08)" vertical={false} />
          <XAxis dataKey="weekday" tick={axis} axisLine={false} tickLine={false} />
          <YAxis tick={axis} axisLine={false} tickLine={false} width={56} tickFormatter={(value) => dollars(Number(value))} />
          <Tooltip formatter={(value) => [money(Number(value)), "Pre-tax"]} />
          <Bar dataKey="preTaxCents" fill="#6cb4e8" radius={[6, 6, 0, 0]} />
        </BarChart>
      )}
    </Frame>
  );
}

export function ItemChart({ data }: { data: ItemPoint[] }) {
  const rows = data.map((item) => ({ ...item, name: item.name.length > 18 ? `${item.name.slice(0, 17)}…` : item.name }));
  return (
    <Frame>
      {(width) => (
        <BarChart width={width} height={260} data={rows} layout="vertical" margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={120} tick={{ ...axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(value) => [money(Number(value)), "Pre-tax"]} />
          <Bar dataKey="preTaxCents" fill="#0f2544" radius={[0, 6, 6, 0]} />
        </BarChart>
      )}
    </Frame>
  );
}

export function CategoryChart({ data }: { data: CategoryPoint[] }) {
  return (
    <Frame>
      {(width) => (
        <BarChart width={width} height={260} data={data} layout="vertical" margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="category" width={120} tick={{ ...axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(value) => [money(Number(value)), "Pre-tax"]} />
          <Bar dataKey="preTaxCents" fill="#c99636" radius={[0, 6, 6, 0]} />
        </BarChart>
      )}
    </Frame>
  );
}
