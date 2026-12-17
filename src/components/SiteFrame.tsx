"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";

const LINKS = [
  ["/#home", "Home"],
  ["/#menu", "See Our Menu"],
  ["/#truck", "SS Retirement"],
  ["/#order", "Order Online"],
  ["/#about", "About Us"],
  ["/#reviews", "Reviews"],
] as const;

export function SiteFrame({
  children,
  accountLabel = "Account",
  orderCount = 0,
  onOrder,
  hashNav = false,
  onLogoClick,
}: {
  children: ReactNode;
  accountLabel?: string;
  orderCount?: number;
  onOrder?: () => void;
  hashNav?: boolean;
  onLogoClick?: (event: React.MouseEvent) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const href = (path: string) => (hashNav ? path.replace("/#", "#") : path);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-amber-300/30 bg-white/90 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href={hashNav ? "#home" : "/"} onClick={onLogoClick} className="flex min-w-0 items-center gap-3">
            <img src="/logo.png" alt="Captain G's — SS Retirement Logo" className="h-10 w-auto shrink-0 object-contain min-[400px]:h-11 sm:h-16" />
            <span className="min-w-0">
              <span className="font-serif-warm block truncate text-[15px] font-bold leading-tight text-primary-warm min-[400px]:text-lg sm:text-2xl">CAPTAIN G&apos;S</span>
              <span className="font-handwritten block truncate text-[13px] leading-none text-fire-warm min-[400px]:text-sm sm:text-lg">Breakfast, Lunch & Good Vibes</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-primary-warm md:flex">
            {LINKS.map(([path, label]) => (
              label === "Order Online" && onOrder ? (
                <button key={path} type="button" onClick={onOrder} className="whitespace-nowrap hover:text-amber-600">{label}</button>
              ) : (
                <a key={path} href={href(path)} className="whitespace-nowrap hover:text-amber-600">{label}</a>
              )
            ))}
            <Link href="/account" className="whitespace-nowrap hover:text-amber-600">{accountLabel}</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/account" className="rounded-full border border-amber-400/60 px-2.5 py-2 text-sm font-bold text-primary-warm md:hidden">{accountLabel}</Link>
            {onOrder ? (
              <button type="button" data-testid="order-online" onClick={onOrder} className="hidden items-center gap-1.5 rounded-full bg-fire-warm px-5 py-2.5 text-sm font-bold text-white shadow-md sm:inline-flex">
                Order Online{orderCount > 0 ? ` · ${orderCount}` : ""}
              </button>
            ) : (
              <a href="/#order" className="hidden items-center gap-1.5 rounded-full bg-fire-warm px-5 py-2.5 text-sm font-bold text-white shadow-md sm:inline-flex">Order Online</a>
            )}
            <button type="button" aria-label="Toggle Menu" onClick={() => setMenuOpen((open) => !open)} className="rounded-2xl bg-accent-soft p-2.5 font-bold text-primary-warm md:hidden">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24"><path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="space-y-2 border-t border-amber-200/50 bg-white/95 px-5 py-4 text-sm font-semibold text-primary-warm md:hidden">
            {LINKS.map(([path, label]) => (
              label === "Order Online" && onOrder ? (
                <button key={path} type="button" onClick={() => { setMenuOpen(false); onOrder(); }} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-amber-50">{label}</button>
              ) : (
                <a key={path} href={href(path)} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2 hover:bg-amber-50">{label}</a>
              )
            ))}
            <Link href="/account" onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2 hover:bg-amber-50">{accountLabel}</Link>
          </div>
        )}
      </header>
      <div className="flex-1">{children}</div>
      <footer className="bg-navy-warm text-sky-100/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-10 sm:flex-row sm:px-6 lg:px-8">
          <div className="text-center sm:text-left">
            <div className="font-serif-warm text-xl font-bold text-white">CAPTAIN G&apos;S</div>
            <div className="text-xs text-sky-200/70">Breakfast, Lunch & SS Retirement</div>
          </div>
          <div className="flex flex-col items-center gap-2 text-xs text-sky-200/70">
            <Link href="/terms" className="font-semibold text-amber-200">Terms of Service and Privacy Policy</Link>
            <span>© 2026 Captain G&apos;s. All rights reserved.</span>
          </div>
          <Link href="/staff" aria-label="Crew deck" className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/25 hover:text-amber-200">⚓</Link>
        </div>
      </footer>
    </div>
  );
}
