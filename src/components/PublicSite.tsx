"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { money } from "@/lib/format";
import { TokenMark } from "./TokenMark";
import { PUBLIC_CATEGORIES, categoryTone, type MenuItem } from "@/lib/menu";
import { DRINKS, SIDES, emptySelection, priceFields, quote, type Selection } from "@/lib/pricing";
import type { PublicSiteData } from "@/lib/public";

type Item = PublicSiteData["items"][number];
type CartLine = { lineId: string; selection: Selection };

const CART_KEY = "cg-cart-v2";

export function PublicSite({ data }: { data: PublicSiteData }) {
  const router = useRouter();
  const taps = useRef<number[]>([]);
  const items = data.items;
  const [menuOpen, setMenuOpen] = useState(false);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [bermudaOpen, setBermudaOpen] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [dialog, setDialog] = useState<{ item: Item; lineId: string | null; selection: Selection } | null>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [customer, setCustomer] = useState<{ code: string } | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authAgree, setAuthAgree] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    fetch("/api/account/me", { cache: "no-store" }).then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as { customer?: { code: string } };
      if (!data.customer) return;
      setCustomer(data.customer);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
      if (Array.isArray(parsed)) setLines(parsed.filter((line) => line?.lineId && line.selection).slice(0, 12));
    } catch {
      /* empty cart */
    }
  }, []);

  function remember(next: CartLine[]) {
    setLines(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
  }

  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const quoted = lines
    .map((line) => {
      const item = byId.get(line.selection.itemId);
      const priced = item ? quote(line.selection, item) : null;
      return priced?.ok ? { line, priced, item } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  const count = quoted.reduce((sum, entry) => sum + entry.priced.line.quantity, 0);
  const gross = quoted.reduce((sum, entry) => sum + entry.priced.line.lineCents, 0);
  const tax = Math.round((gross * data.settings.salesTaxPercent) / 100);
  const paradisePrice = uniquePrice(items.map((item) => item.paradiseCents));
  const miniPrice = uniquePrice(items.map((item) => item.miniMealCents));

  const q = search.trim().toLowerCase();
  const visible = items.filter((item) => {
    if (item.bermuda && !bermudaOpen && category !== "Bermuda Style" && !q) return false;
    if (category === "Bermuda Style") return item.bermuda && matches(item, q);
    if (category !== "All" && item.category !== category) return false;
    if (category === "All" && item.bermuda && !q) return false;
    return matches(item, q);
  });
  const categories = ["All", ...PUBLIC_CATEGORIES, ...(bermudaOpen || items.some((item) => item.bermuda) ? [] : []), ...(bermudaOpen ? ["Bermuda Style"] : [])];

  function onLogoClick(event: React.MouseEvent) {
    const now = Date.now();
    taps.current = [...taps.current.filter((stamp) => now - stamp < 2200), now];
    if (taps.current.length >= 5) {
      event.preventDefault();
      taps.current = [];
      router.push("/staff");
    }
  }

  function saveDialog() {
    if (!dialog) return;
    const priced = quote(dialog.selection, dialog.item);
    if (!priced.ok) return;
    const next = dialog.lineId
      ? lines.map((line) => (line.lineId === dialog.lineId ? { ...line, selection: dialog.selection } : line))
      : [...lines, { lineId: crypto.randomUUID(), selection: dialog.selection }];
    remember(next.slice(0, 12));
    setDialog(null);
  }

  async function submit() {
    setError("");
    if (!customer) {
      setAuthOpen(true);
      setAuthError("");
      return;
    }
    if (!name.trim()) {
      setError("Add a name for the ticket.");
      return;
    }
    setSending(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerName: name, pickupNote: note, items: quoted.map((entry) => entry.line.selection) }),
    });
    const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
    if (!res.ok || !body.token) {
      setError(body.error || "The galley couldn't take that order.");
      setSending(false);
      return;
    }
    remember([]);
    router.push(`/order/${body.token}`);
  }

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    if (authMode === "signup" && !authAgree) {
      setAuthError("Agree to the Terms of Service and Privacy Policy to create an account.");
      return;
    }
    setAuthBusy(true);
    setAuthError("");
    const res = await fetch(authMode === "signup" ? "/api/account/signup" : "/api/account/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: authEmail, password: authPassword, acceptTerms: authAgree }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; customer?: { code: string } };
    setAuthBusy(false);
    if (!res.ok || !data.customer) {
      setAuthError(data.error || "That didn't work.");
      return;
    }
    setCustomer(data.customer);
    setAuthPassword("");
    setAuthAgree(false);
    setAuthOpen(false);
  }

  const delivery = [
    data.settings.doordashUrl && { href: data.settings.doordashUrl, title: "DoorDash", copy: "Fast local delivery straight from our grill to your front door.", icon: "🚗", tone: "bg-red-50 text-red-600", cta: "Order on DoorDash →" },
    data.settings.uberEatsUrl && { href: data.settings.uberEatsUrl, title: "Uber Eats", copy: "Track your breakfast and lunch favorites in real time.", icon: "🛍️", tone: "bg-emerald-50 text-emerald-700", cta: "Order on Uber Eats →" },
    data.settings.grubhubUrl && { href: data.settings.grubhubUrl, title: "Grubhub", copy: "Another easy way to get Captain G's delivered hot and fresh.", icon: "🍔", tone: "bg-orange-50 text-orange-600", cta: "Order on Grubhub →" },
    data.settings.otherDeliveryUrl && { href: data.settings.otherDeliveryUrl, title: data.settings.otherDeliveryName || "Delivery", copy: "Another way to get Captain G's delivered.", icon: "📦", tone: "bg-sky-50 text-blue-700", cta: "Order for delivery →" },
  ].filter((link): link is { href: string; title: string; copy: string; icon: string; tone: string; cta: string } => Boolean(link));

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-amber-300/30 bg-white/90 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#home" onClick={onLogoClick} className="flex min-w-0 items-center gap-3">
            <img src="/logo.png" alt="Captain G's — SS Retirement Logo" className="h-14 w-auto shrink-0 object-contain sm:h-16" />
            <span className="min-w-0">
              <span className="font-serif-warm block truncate text-xl font-bold leading-tight text-primary-warm sm:text-2xl">CAPTAIN G&apos;S</span>
              <span className="font-handwritten block truncate text-base leading-none text-fire-warm sm:text-lg">Breakfast, Lunch & Good Vibes</span>
            </span>
          </a>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-primary-warm md:flex">
            <a href="#home" className="hover:text-amber-600">Home</a>
            <a href="#menu" className="hover:text-amber-600">See Our Menu</a>
            <a href="#truck" className="hover:text-amber-600">SS Retirement</a>
            <a href="#order" className="hover:text-amber-600">Order Online</a>
            <a href="#about" className="hover:text-amber-600">About Us</a>
            <a href="#reviews" className="hover:text-amber-600">Reviews</a>
            <Link href="/account" className="hover:text-amber-600">{customer ? "Account" : "Sign in"}</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/account" className="rounded-full border border-amber-400/60 px-3 py-2 text-sm font-bold text-primary-warm md:hidden">{customer ? "Account" : "Sign in"}</Link>
            <button type="button" onClick={() => setCartOpen(true)} className="hidden items-center gap-1.5 rounded-full bg-fire-warm px-5 py-2.5 text-sm font-bold text-white shadow-md sm:inline-flex">
              Order Online{count > 0 ? ` · ${count}` : ""}
            </button>
            <button type="button" aria-label="Toggle Menu" onClick={() => setMenuOpen((open) => !open)} className="rounded-2xl bg-accent-soft p-2.5 font-bold text-primary-warm md:hidden">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24"><path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="space-y-2 border-t border-amber-200/50 bg-white/95 px-5 py-4 text-sm font-semibold text-primary-warm md:hidden">
            {[["#home", "Home"], ["#menu", "See Our Menu"], ["#truck", "SS Retirement"], ["#order", "Order Online"], ["#about", "About Us"], ["#reviews", "Reviews & Socials"], ["/account", customer ? "Account" : "Sign in"]].map(([href, label]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2 hover:bg-amber-50">{label}</a>
            ))}
          </div>
        )}
      </header>

      <main>
        <section id="home" className="mx-auto max-w-7xl space-y-12 px-4 pb-12 pt-10 sm:px-6 sm:pt-16 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-300/40 bg-accent-soft px-4 py-1.5 text-xs font-bold text-royal-warm sm:text-sm"><span>☀️</span><span>Fresh Off the Grill • Morning & Afternoon</span></div>
              <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-primary-warm sm:text-5xl lg:text-6xl">Pull up a chair at Captain G&apos;s.</h1>
              <p className="max-w-xl text-base leading-relaxed text-muted-warm sm:text-lg">Warm Texas-style kolaches at sunrise, sizzling cheeseburgers at noon, and laid-back cruise-ship energy wherever the SS Retirement drops anchor.</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a href="#menu" className="rounded-full bg-navy-warm px-7 py-3.5 text-sm font-bold text-amber-300 shadow-lg sm:text-base">See Our Menu</a>
                <a href="#truck" className="rounded-full border border-amber-400/50 bg-white px-7 py-3.5 text-sm font-bold text-primary-warm shadow-sm sm:text-base">🚢 Find the Food Truck</a>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs font-medium text-muted-warm sm:text-sm">
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-fire-warm" />Open Tue–Sun • 6:30 AM – 2:30 PM</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-gold-warm" />Made fresh to order, every single day</span>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="cozy-card relative p-3 sm:p-4">
                <Frame src={data.photos.heroPhoto} emoji="🍳" label="Captain G's Hero Photo" className="aspect-[4/3] w-full overflow-hidden rounded-[20px]" />
                <div className="mt-3 flex items-center justify-between gap-2 px-2">
                  <span className="font-handwritten text-xl text-primary-warm">Good food, warm smiles, zero rush.</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-gold-warm">CAPTAIN G&apos;S</span>
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <span className="font-handwritten text-2xl text-fire-warm">Snapshots from the kitchen</span>
              <h2 className="text-2xl font-bold text-primary-warm sm:text-3xl">Life at Captain G&apos;s</h2>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
              {[["homeGallery1", "🥐", "Morning Kitchen"], ["homeGallery2", "🍔", "Off the Smoker"], ["homeGallery3", "🌯", "Breakfast Favorites"], ["homeGallery4", "☀️", "Crew & Good Vibes"]].map(([key, emoji, label]) => (
                <div key={key} className="cozy-card p-2.5"><Frame src={data.photos[key]} emoji={emoji} label={label} className="aspect-square w-full overflow-hidden rounded-[18px]" /></div>
              ))}
            </div>
          </div>
        </section>

        <section id="menu" className="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <span className="font-handwritten text-2xl text-fire-warm">Smoked fresh & served with coastal vibes</span>
            <h2 className="text-3xl font-bold text-primary-warm sm:text-5xl">See Our Menu</h2>
            <p className="text-base text-muted-warm">Every item on our menu — including sides, drinks, and Admiral&apos;s Choice Bacon — can be purchased independently.</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="cozy-card border-amber-400/40 bg-gradient-to-br from-[#0f2544] to-[#1e4b8f] p-6 text-white">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300">Combo Upgrade</span>
                  <h3 className="text-2xl font-bold text-white">🌴 Make It a Paradise Combo</h3>
                  <p className="text-sm leading-relaxed text-sky-100/85">Pair any eligible entree (Burgers, Sandbar Porkie, Boardwalk Burrito, or Yacht Dog) with your choice of <strong>Beach Stix</strong>, <strong>Portside Potatoes</strong>, or <strong>Coastal Cob</strong>, plus a <strong>drink</strong>.</p>
                  <p className="pt-1 text-xs italic text-sky-200/70">Excludes Sunrise Pockets & standalone sides.</p>
                </div>
                <span className="shrink-0 rounded-full border border-amber-300/30 bg-white/10 px-3.5 py-1.5 font-serif-warm text-xl font-bold text-amber-300">{paradisePrice}</span>
              </div>
            </div>
            <div className="cozy-card border-amber-300/50 bg-gradient-to-br from-amber-50 to-sky-50 p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-fire-warm">For Smaller Appetites</span>
                  <h3 className="text-2xl font-bold text-primary-warm">⛵ Mini Meal</h3>
                  <p className="text-sm leading-relaxed text-muted-warm">A smaller portion of any eligible entree paired with a smaller portion of an eligible side (<strong>Beach Stix</strong>, <strong>Portside Potatoes</strong>, or <strong>Coastal Cob</strong>) and a drink.</p>
                </div>
                <span className="shrink-0 rounded-full border border-amber-300/50 bg-white px-3.5 py-1.5 font-serif-warm text-xl font-bold text-gold-warm">{miniPrice}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-4">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {categories.map((cat) => (
                <button key={cat} type="button" onClick={() => setCategory(cat)} className={`rounded-full px-4 py-2 text-xs font-bold sm:text-sm ${category === cat ? "bg-[#0f2544] text-amber-300 shadow-sm" : "border border-amber-300/50 bg-white/85 text-slate-600"}`}>{cat}</button>
              ))}
            </div>
            <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Search burgers, kolaches, sides, combos..." className="w-full max-w-md rounded-full border border-amber-300/60 bg-white/90 px-5 py-3 text-sm shadow-sm outline-none" />
          </div>
          <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((item) => <MenuCard key={item.id} item={item} onAdd={() => setDialog({ item, lineId: null, selection: emptySelection(item) })} />)}
          </div>
          <div className="flex items-center justify-between border-t border-amber-300/30 pt-4 text-xs text-muted-warm">
            <span>Prices subject to change. All items available individually.</span>
            <button type="button" aria-label="Secret Menu" title="..." onClick={() => { setBermudaOpen((open) => !open); }} className="flex h-7 w-7 items-center justify-center rounded-full text-xs text-primary-warm/20 hover:bg-amber-100/40 hover:text-fire-warm/70">△</button>
          </div>
          {bermudaOpen && (
            <div className="space-y-8 rounded-[30px] border-2 border-orange-500/40 bg-gradient-to-b from-[#091529] via-[#0f2544] to-[#131d33] p-6 text-white sm:p-10">
              <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/40 bg-orange-500/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-orange-300"><span>△</span><span>Secret Menu Unlocked</span></div>
                  <h3 className="text-3xl font-bold text-amber-300 sm:text-4xl">Bermuda Style Hidden Menu</h3>
                  <p className="max-w-2xl text-sm text-sky-100/80">You stumbled into the Bermuda Triangle! Almost every item on our menu can be ordered <strong>Bermuda Style</strong> — stacked with extra smoked meat, Admiral&apos;s Choice Bacon, Pepper Jack cheese, and jalapeños. <span className="italic">(Coastal Cob stays classic — no Bermuda version.)</span></p>
                </div>
                <button type="button" onClick={() => setBermudaOpen(false)} className="rounded-full border border-white/15 bg-white/10 px-5 py-2.5 text-xs font-bold">✕ Exit Secret Menu</button>
              </div>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {items.filter((item) => item.bermuda).map((item) => (
                  <article key={item.id} className="flex flex-col space-y-3 rounded-[22px] border border-white/10 bg-white/5 p-4">
                    <Frame src={item.photoUrl ?? undefined} emoji={item.emoji} label={item.name} dark className="aspect-[4/3] w-full overflow-hidden rounded-[16px]" />
                    <div className="flex items-center justify-between"><span className="text-[11px] font-bold uppercase text-orange-300">△ Bermuda Style</span><span className="font-serif-warm text-lg font-bold text-amber-300">{item.priceLabel}</span></div>
                    <h4 className="font-serif-warm text-xl font-bold">{item.name}</h4>
                    <p className="flex-1 text-sm text-sky-100/75">{item.description}</p>
                    <button type="button" onClick={() => setDialog({ item, lineId: null, selection: emptySelection(item) })} className="rounded-full bg-orange-500 px-4 py-2.5 text-sm font-bold">Add to order</button>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        <section id="truck" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="cozy-card overflow-hidden">
            <div className="grid lg:grid-cols-12">
              <div className="space-y-6 bg-navy-warm p-7 text-white sm:p-10 lg:col-span-7 lg:p-12">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-white/10 px-4 py-1.5 text-xs font-bold text-amber-300 sm:text-sm"><span className="float-gentle inline-block">🚢</span>Cruise-Ship Style Food Truck</div>
                <h2 className="text-3xl font-bold text-white sm:text-5xl">SS Retirement</h2>
                <p className="max-w-xl text-sky-100/85">Our rolling cruise ship brings the Captain G&apos;s grill straight to local parks, neighborhoods, and weekend events. Check where we&apos;re docked today!</p>
                <div className="space-y-4 rounded-3xl border border-white/15 bg-white/10 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-bold uppercase tracking-wider text-sky-200">Current Port / Location</span><span className="rounded-full border border-emerald-300/30 bg-emerald-400/20 px-3 py-1 text-xs font-bold text-emerald-200">● Docked & Serving</span></div>
                  <div className="font-serif-warm text-2xl font-bold text-amber-300 sm:text-3xl">Town Square Harbor Park — Main Lot</div>
                  <div className="grid gap-4 border-t border-white/10 pt-2 text-sm sm:grid-cols-2">
                    <div><div className="text-xs font-bold uppercase text-sky-200/80">Serving Hours</div><div className="font-semibold">Today • 7:00 AM – 2:00 PM</div></div>
                    <div><div className="text-xs font-bold uppercase text-sky-200/80">Next Stop</div><div className="font-semibold">Saturday Farmers Market • 8:00 AM</div></div>
                  </div>
                  <p className="text-sm italic text-sky-100/80">Look for the blue-and-gold cruise ship awning and follow the smell of fresh kolaches!</p>
                </div>
                <a href="https://www.google.com/maps/search/?api=1&query=Town%20Square%20Harbor%20Park" target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full bg-gold-warm px-6 py-3 text-sm font-bold text-[#0f2544]">📍 Get Directions</a>
              </div>
              <div className="flex flex-col justify-center bg-accent-soft/60 p-6 sm:p-8 lg:col-span-5">
                <Frame src={data.photos.truckPhoto} emoji="🚢" label="SS Retirement Food Truck" className="aspect-[4/3] w-full overflow-hidden rounded-[22px] lg:aspect-square" />
                <p className="font-handwritten mt-3 text-center text-xl text-primary-warm">All aboard the SS Retirement!</p>
              </div>
            </div>
          </div>
        </section>

        <section id="order" className="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <span className="font-handwritten text-2xl text-fire-warm">Skip the line or stay cozy at home</span>
            <h2 className="text-3xl font-bold text-primary-warm sm:text-5xl">Order Online</h2>
            <p className="text-base text-muted-warm">Order here for pickup, or use a delivery app when the captain has one turned on. Pick up at the truck, pay at the truck. No online payment.</p>
          </div>
          <div className={`grid gap-6 ${delivery.length ? "sm:grid-cols-2 lg:grid-cols-4" : "max-w-md mx-auto"}`}>
            {delivery.map((link) => (
              <a key={link.title} href={link.href} target="_blank" rel="noopener noreferrer" className="cozy-card group flex flex-col justify-between space-y-4 p-6">
                <div className="space-y-3">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl text-2xl ${link.tone}`}>{link.icon}</div>
                  <h3 className="text-xl font-bold text-primary-warm">{link.title}</h3>
                  <p className="text-sm text-muted-warm">{link.copy}</p>
                </div>
                <span className="text-sm font-bold text-fire-warm">{link.cta}</span>
              </a>
            ))}
            <button type="button" onClick={() => setCartOpen(true)} className="cozy-card flex flex-col justify-between space-y-4 p-6 text-left">
              <div className="space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-2xl text-blue-700">⚓</div>
                <h3 className="text-xl font-bold text-primary-warm">Direct Pickup</h3>
                <p className="text-sm text-muted-warm">Order directly with us and swing by the SS Retirement window. Pick up at the truck, pay at the truck.</p>
              </div>
              <span className="text-sm font-bold text-fire-warm">{count ? `Review order · ${count} →` : "Start a pickup order →"}</span>
            </button>
          </div>
        </section>

        <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <span className="font-handwritten text-2xl text-fire-warm">Our story & family</span>
              <h2 className="text-3xl font-bold text-primary-warm sm:text-5xl">Built on hearty food and an easygoing spirit.</h2>
              <p className="text-base leading-relaxed text-muted-warm">Captain G&apos;s started with a simple dream: serve the kind of breakfast and lunch that makes your whole day feel a little brighter. No pretension—just warm dough, a hot flat-top grill, and folks who are genuinely glad to see you.</p>
              <p className="text-base leading-relaxed text-muted-warm">And when we hit the road in SS Retirement, we bring that same sunny, cruise-deck energy wherever we park. Whether you&apos;re grabbing a quick kolache before work or lingering over a cheeseburger with friends, you&apos;re part of the crew here.</p>
            </div>
            <div className="grid grid-cols-2 gap-4 lg:col-span-6">
              <div className="cozy-card col-span-2 p-2.5"><Frame src={data.photos.aboutPhoto1} emoji="⚓" label="Our Family & Story" className="aspect-[16/9] w-full overflow-hidden rounded-[18px]" /></div>
              <div className="cozy-card p-2.5"><Frame src={data.photos.aboutPhoto2} emoji="🔥" label="On the Grill" className="aspect-square w-full overflow-hidden rounded-[18px]" /></div>
              <div className="cozy-card p-2.5"><Frame src={data.photos.aboutPhoto3} emoji="💛" label="Our Community" className="aspect-square w-full overflow-hidden rounded-[18px]" /></div>
            </div>
          </div>
        </section>

        <section id="reviews" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="cozy-card space-y-8 p-8 text-center sm:p-12">
            <span className="font-handwritten text-2xl text-fire-warm">Word around town</span>
            <h2 className="text-3xl font-bold text-primary-warm sm:text-4xl">Reviews & Hang Out With Us</h2>
            <p className="mx-auto max-w-2xl text-muted-warm">Loved your meal? Leave us a quick review or follow along to see daily specials and where SS Retirement is sailing next.</p>
            <div className="flex flex-wrap justify-center gap-4">
              <a href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer" className="rounded-full bg-navy-warm px-6 py-3.5 text-sm font-bold text-amber-300">⭐ Google Reviews</a>
              <a href="https://www.yelp.com" target="_blank" rel="noopener noreferrer" className="rounded-full border border-amber-400/60 bg-white px-6 py-3.5 text-sm font-bold text-primary-warm">💬 Yelp & Other Reviews</a>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 border-t border-amber-200/50 pt-6">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-warm">Follow Captain G&apos;s:</span>
              <a href="https://www.facebook.com" target="_blank" rel="noopener noreferrer" className="rounded-full bg-royal-warm px-5 py-2.5 text-sm font-bold text-white">Facebook</a>
              <a href="https://www.instagram.com" target="_blank" rel="noopener noreferrer" className="rounded-full bg-fire-warm px-5 py-2.5 text-sm font-bold text-white">Instagram</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-8 bg-navy-warm text-sky-100/80">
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

      {count > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/40 bg-white p-3 md:hidden">
          <button type="button" onClick={() => setCartOpen(true)} className="flex w-full items-center justify-between rounded-full bg-navy-warm px-5 py-3 font-bold text-amber-300">
            <span>View order · {count}</span><span>{money(gross + tax)}</span>
          </button>
        </div>
      )}

      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button type="button" className="absolute inset-0 bg-navy/40" aria-label="Close order" onClick={() => setCartOpen(false)} />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-page shadow-2xl" data-testid="cart-drawer">
            <div className="flex items-center justify-between border-b border-amber-300/40 px-5 py-4">
              <h2 className="font-serif-warm text-2xl font-bold text-primary-warm">Your pickup order</h2>
              <button type="button" onClick={() => setCartOpen(false)} className="rounded-full bg-white px-3 py-1 text-sm font-bold">Close</button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div className="rounded-3xl border border-gold/40 bg-amber-50 px-4 py-3 text-sm">
                <p className="font-bold text-primary-warm">Pick up at the truck, pay at the truck</p>
                <p className="mt-1 flex items-start gap-2 text-muted-warm"><TokenMark value={1} className="mt-0.5 h-8 w-8 shrink-0" />No card and no online payment. Sign in to send the order. Points are redeemed at the truck, not here.</p>
              {customer && <p className="mt-2 font-semibold text-primary-warm">Signed in. Your window code is {customer.code}.</p>}
              </div>
              {quoted.map(({ line, priced }) => (
                <div key={line.lineId} className="cozy-card p-4">
                  <div className="flex justify-between gap-3">
                    <div>
                      <p className="font-serif-warm text-lg font-bold">{priced.line.quantity}× {priced.line.name}</p>
                      <p className="text-xs text-muted-warm">{priced.line.details.join(" · ")}</p>
                    </div>
                    <p className="font-bold text-gold-warm">{money(priced.line.lineCents)}</p>
                  </div>
                  <button type="button" className="mt-2 text-xs font-bold text-fire-warm" onClick={() => remember(lines.filter((entry) => entry.lineId !== line.lineId))}>Remove</button>
                </div>
              ))}
              <label className="block text-sm font-semibold">Name for the ticket<input data-testid="customer-name" value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" /></label>
              <label className="block text-sm font-semibold">Pickup note (optional)<textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" /></label>
              {error && <p className="text-sm font-semibold text-fire-warm">{error}</p>}
            </div>
            <div className="border-t border-amber-300/40 bg-white px-5 py-4">
              <div className="mb-1 flex justify-between text-sm"><span>Food</span><span>{money(gross)}</span></div>
              {tax > 0 && <div className="mb-1 flex justify-between text-sm"><span>Sales tax ({data.settings.salesTaxPercent}%)</span><span>{money(tax)}</span></div>}
              <div className="mb-3 flex justify-between font-serif-warm text-2xl font-bold"><span>Pay at the truck</span><span>{money(gross + tax)}</span></div>
              <button type="button" data-testid="send-order" disabled={sending || quoted.length === 0} onClick={() => void submit()} className="w-full rounded-full bg-fire-warm py-3.5 font-bold text-white disabled:opacity-50">{sending ? "Sending…" : customer ? "Send pickup order" : "Sign in to order"}</button>
            </div>
          </aside>
        </div>
      )}

      {dialog && <ItemDialog item={dialog.item} selection={dialog.selection} onChange={(selection) => setDialog({ ...dialog, selection })} onClose={() => setDialog(null)} onSave={saveDialog} />}
      {authOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-navy/50 p-4 sm:items-center">
          <form onSubmit={submitAuth} data-testid="checkout-auth" className="cozy-card w-full max-w-md space-y-4 p-6">
            <p className="font-handwritten text-3xl text-fire-warm">{authMode === "signup" ? "Create an account" : "Sign in to order"}</p>
            <h2 className="font-serif-warm text-3xl font-bold text-primary-warm">Pickup orders need an account</h2>
            <p className="text-sm text-muted-warm">You&apos;ll get a window code for points. Points are spent at the truck, not online.</p>
            <label className="block text-sm font-semibold">Email
              <input required type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
            </label>
            <label className="block text-sm font-semibold">Password
              <input required type="password" minLength={8} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} className="mt-1 w-full rounded-2xl border border-amber-300/60 px-4 py-3 font-normal" />
            </label>
            {authMode === "signup" && (
              <label className="flex items-start gap-2 text-sm">
                <input data-testid="agree-terms" type="checkbox" checked={authAgree} onChange={(event) => setAuthAgree(event.target.checked)} className="mt-1" required />
                <span>I agree to the <Link href="/terms" className="font-bold text-royal-warm" target="_blank">Terms of Service and Privacy Policy</Link></span>
              </label>
            )}
            {authError && <p className="text-sm font-semibold text-fire-warm">{authError}</p>}
            <button disabled={authBusy || (authMode === "signup" && !authAgree)} className="w-full rounded-full bg-fire-warm py-3 font-bold text-white disabled:opacity-50">{authBusy ? "Working…" : authMode === "signup" ? "Create account" : "Sign in"}</button>
            <button type="button" className="w-full text-sm font-semibold text-royal-warm" onClick={() => { setAuthMode(authMode === "signup" ? "login" : "signup"); setAuthError(""); setAuthAgree(false); }}>
              {authMode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
            </button>
            <button type="button" className="w-full text-sm font-semibold text-muted-warm" onClick={() => setAuthOpen(false)}>Not now</button>
          </form>
        </div>
      )}
    </div>
  );
}

function matches(item: Item, q: string) {
  if (!q) return true;
  return [item.name, item.description, item.badge ?? "", ...item.options].join(" ").toLowerCase().includes(q);
}

function uniquePrice(values: (number | null | undefined)[]) {
  const prices = [...new Set(values.filter((value): value is number => value != null))];
  if (prices.length === 1) return money(prices[0]!);
  if (prices.length === 0) return "—";
  return "See item";
}

function MenuCard({ item, onAdd }: { item: Item; onAdd: () => void }) {
  return (
    <article className="cozy-card flex flex-col space-y-3.5 p-5">
      <Frame src={item.photoUrl ?? undefined} emoji={item.emoji} label={item.name} className="aspect-[4/3] w-full overflow-hidden rounded-[18px]" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${categoryTone(item.category)}`}>{item.category}</span>
          {item.badge && <span className="rounded-full border border-amber-300/60 bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">✨ {item.badge}</span>}
        </div>
        <span className="font-serif-warm text-xl font-bold text-gold-warm">{item.priceLabel}</span>
      </div>
      <h3 className="text-2xl font-bold text-primary-warm">{item.name}</h3>
      <p className="flex-1 text-sm leading-relaxed text-muted-warm">{item.description}</p>
      {item.options.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-amber-200/50 pt-3">
          {item.options.map((option) => <span key={option} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">{option}</span>)}
        </div>
      )}
      {item.orderable ? (
        <button type="button" onClick={onAdd} className="rounded-full bg-navy-warm px-4 py-2.5 text-sm font-bold text-amber-300">Add to order</button>
      ) : (
        <button type="button" disabled className="rounded-full bg-slate-200 px-4 py-2.5 text-sm font-bold text-slate-500">Coming soon</button>
      )}
    </article>
  );
}

function ItemDialog({ item, selection, onChange, onClose, onSave }: { item: Item; selection: Selection; onChange: (next: Selection) => void; onClose: () => void; onSave: () => void }) {
  const prices = priceFields(item);
  const priced = quote(selection, item);
  const styles: { id: "regular" | "double" | "paradise" | "mini"; label: string }[] = [{ id: "regular", label: "Regular" }];
  if (prices.doubleDeckerCents != null) styles.push({ id: "double", label: `Double Decker +${money(prices.doubleDeckerCents)}` });
  if (prices.paradiseCents != null) styles.push({ id: "paradise", label: `Paradise Combo +${money(prices.paradiseCents)}` });
  if (prices.miniMealCents != null) styles.push({ id: "mini", label: `Mini Meal ${money(prices.miniMealCents)}` });
  const active = selection.miniMeal ? "mini" : selection.paradise ? "paradise" : selection.doubleDecker ? "double" : "regular";
  function pick(id: typeof active) {
    onChange({
      ...selection,
      doubleDecker: id === "double" ? true : id === "paradise" ? selection.doubleDecker : false,
      paradise: id === "paradise",
      miniMeal: id === "mini",
      side: id === "paradise" || id === "mini" ? selection.side : null,
      drink: id === "paradise" || id === "mini" || item.chooseDrink ? selection.drink : null,
    });
  }
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" data-testid="item-dialog">
      <button type="button" className="absolute inset-0 bg-[#0f2544]/45" aria-label="Close" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-white sm:rounded-[28px]">
        <div className="flex items-start justify-between border-b border-amber-200 px-5 py-4">
          <div><p className="font-handwritten text-2xl text-fire-warm">{item.category}</p><h3 className="text-2xl font-bold text-primary-warm">{item.name}</h3></div>
          <button type="button" onClick={onClose} className="rounded-full bg-accent-soft px-3 py-1 text-sm font-bold">Close</button>
        </div>
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <p className="text-sm text-muted-warm">{item.description}</p>
          {styles.length > 1 && styles.map((style) => (
            <button key={style.id} type="button" onClick={() => pick(style.id)} className={`block w-full rounded-2xl border px-3 py-3 text-left text-sm font-semibold ${active === style.id ? "border-navy bg-navy text-amber-300" : "border-amber-200"}`}>{style.label}</button>
          ))}
          {(selection.paradise || selection.miniMeal) && (
            <>
              <Choice legend="Side" value={selection.side} options={SIDES.map((side) => ({ id: side.id, label: side.label }))} onPick={(side) => onChange({ ...selection, side: side as Selection["side"] })} />
              <Choice legend="Drink" value={selection.drink} options={DRINKS.map((drink) => ({ id: drink.id, label: drink.label }))} onPick={(drink) => onChange({ ...selection, drink: drink as Selection["drink"] })} />
            </>
          )}
          {item.chooseDrink && !selection.paradise && !selection.miniMeal && (
            <Choice legend={item.drinkPrompt || "Drink"} value={selection.drink} options={DRINKS.map((drink) => ({ id: drink.id, label: drink.label }))} onPick={(drink) => onChange({ ...selection, drink: drink as Selection["drink"] })} />
          )}
          {item.meatMode && (
            <Choice legend="Sausage or ham" value={selection.meat} options={item.meatMode === "and-or" ? [{ id: "sausage", label: "Sausage" }, { id: "ham", label: "Ham" }, { id: "both", label: "Sausage & Ham" }] : [{ id: "sausage", label: "Sausage" }, { id: "ham", label: "Ham" }]} onPick={(meat) => onChange({ ...selection, meat: meat as Selection["meat"] })} />
          )}
          {item.pocketStyle && <label className="flex gap-2 text-sm font-semibold"><input type="checkbox" checked={selection.pocketStyle} onChange={(event) => onChange({ ...selection, pocketStyle: event.target.checked })} />Pocket Style</label>}
          {prices.baconAddonCents != null && <label className="flex gap-2 text-sm font-semibold"><input type="checkbox" checked={selection.bacon} onChange={(event) => onChange({ ...selection, bacon: event.target.checked })} />Admiral&apos;s Choice Bacon +{money(prices.baconAddonCents)}</label>}
          <textarea value={selection.instructions} onChange={(event) => onChange({ ...selection, instructions: event.target.value })} rows={2} placeholder="Special instructions" className="w-full rounded-2xl border border-amber-200 px-3 py-2 text-sm" />
        </div>
        <div className="border-t border-amber-200 px-5 py-4">
          <div className="mb-3 flex justify-between"><span className="text-sm text-muted-warm">{priced.ok ? "This item" : priced.error}</span><span className="font-serif-warm text-2xl font-bold text-gold-warm">{priced.ok ? money(priced.line.lineCents) : item.priceLabel}</span></div>
          <button type="button" data-testid="confirm-item" disabled={!priced.ok} onClick={onSave} className="w-full rounded-full bg-navy-warm py-3 font-bold text-amber-300 disabled:opacity-40">Add to order</button>
        </div>
      </div>
    </div>
  );
}

function Choice({ legend, value, options, onPick }: { legend: string; value: string | null; options: { id: string; label: string }[]; onPick: (id: string) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-primary-warm">{legend}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option.id} type="button" onClick={() => onPick(option.id)} className={`rounded-full px-3 py-2 text-sm font-semibold ${value === option.id ? "bg-royal-warm text-white" : "bg-accent-soft"}`}>{option.label}</button>
        ))}
      </div>
    </div>
  );
}

function Frame({ src, emoji, label, className, dark }: { src?: string; emoji: string; label: string; className?: string; dark?: boolean }) {
  if (src) return <img src={src} alt={label} className={`object-cover ${className ?? ""}`} />;
  return (
    <div className={`${dark ? "flex flex-col items-center justify-center border border-dashed border-amber-300/40 bg-white/5 text-center" : "photo-frame-empty"} ${className ?? ""}`}>
      <span className="text-3xl">{emoji}</span>
      <span className={`font-serif-warm text-sm font-bold ${dark ? "text-amber-200" : "text-primary-warm"}`}>{label}</span>
      <span className="font-handwritten text-base text-muted-warm">Photo coming soon</span>
    </div>
  );
}
