"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";

export type Tab =
  | "dashboard"
  | "board"
  | "history"
  | "sales"
  | "inventory"
  | "recipes"
  | "reports"
  | "gallery"
  | "customers"
  | "menu"
  | "team"
  | "settings";

type Me = { name: string; role: string };

const NAV: { id: Tab; label: string; manager?: boolean; icon: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: "M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" },
  { id: "board", label: "Tickets", icon: "M5 6h14M5 12h14M5 18h9" },
  { id: "history", label: "Orders", icon: "M8 7V5m8 2V5M5 9h14v10H5z" },
  { id: "sales", label: "Sales", icon: "M4 16l5-5 3 3 7-8" },
  { id: "inventory", label: "Inventory", icon: "M4 8l8-4 8 4-8 4zM4 12l8 4 8-4M4 16l8 4 8-4" },
  { id: "recipes", label: "Recipes", icon: "M6 4h9a3 3 0 0 1 3 3v13H9a3 3 0 0 0-3 3z" },
  { id: "reports", label: "Reports", icon: "M7 3h7l5 5v13H7zM14 3v5h5" },
  { id: "gallery", label: "Photos", icon: "M4 7h16v12H4zM8 15l2.5-3 2 2.5L16 10l4 5" },
  { id: "customers", label: "Customers", icon: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 19c.4-2.2 2.2-3.5 5-3.5s4.6 1.3 5 3.5" },
  { id: "menu", label: "Menu", manager: true, icon: "M5 7h14M5 12h14M5 17h8" },
  { id: "team", label: "Team", manager: true, icon: "M8 13a3 3 0 1 0-2-5.2A3 3 0 0 0 8 13zm8 0a3 3 0 1 0-2-5.2A3 3 0 0 0 16 13zM4 19c.6-2 2.2-3 4-3s3.4 1 4 3m0 0c.6-2 2.2-3 4-3s3.4 1 4 3" },
  { id: "settings", label: "Settings", manager: true, icon: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 12h2m12 0h2M12 4v2m0 12v2" },
];

const TITLES: Record<Tab, string> = {
  dashboard: "Dashboard",
  board: "Live tickets",
  history: "Order history",
  sales: "Sales",
  inventory: "Inventory",
  recipes: "Recipes",
  reports: "Reports",
  gallery: "Photos",
  customers: "Customers",
  menu: "Menu",
  team: "Team",
  settings: "Settings",
};

export function Shell({
  tab,
  onTab,
  me,
  onSignOut,
  children,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  me: Me;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const items = NAV.filter((item) => !item.manager || me.role === "MANAGER");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function choose(next: Tab) {
    onTab(next);
    setOpen(false);
  }

  return (
    <div className="min-h-dvh bg-page text-ink">
      {open ? (
        <button type="button" className="fixed inset-0 z-30 bg-navy/50 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} />
      ) : null}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy text-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-3 px-4 py-4">
          <img src="/logo.png" alt="" className="h-12 w-auto" />
          <div>
            <p className="font-hand text-xl leading-none text-gold">SS Retirement</p>
            <p className="font-serif text-lg leading-tight">Crew deck</p>
          </div>
        </div>
        <nav id="crew-nav" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Crew deck">
          {items.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => choose(item.id)}
                className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold ${active ? "bg-white/10 text-gold" : "text-white/80 hover:bg-white/5"}`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path d={item.icon} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="border-t border-white/10 px-4 py-4">
          <p className="truncate text-sm font-semibold">{me.name}</p>
          <p className="text-xs text-sky">{me.role === "MANAGER" ? "Manager" : "Crew"}</p>
        </div>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-navy/10 bg-page/95 px-4 py-3 backdrop-blur">
          <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold text-navy lg:hidden" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="crew-nav">
            Menu
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Captain G&apos;s</p>
            <h1 className="truncate font-serif text-2xl text-navy">{TITLES[tab]}</h1>
          </div>
          <button type="button" onClick={onSignOut} className="rounded-full border border-navy/15 px-4 py-2 text-sm font-bold text-navy">
            Sign out
          </button>
        </header>
        <div className="px-4 py-5 sm:px-6 lg:px-8">{children}</div>
      </div>
    </div>
  );
}
