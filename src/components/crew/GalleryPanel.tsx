"use client";

import { useEffect, useState } from "react";
import { LocationEditor } from "./LocationEditor";

const SLOTS: [string, string][] = [
  ["heroPhoto", "Hero"], ["homeGallery1", "Home 1"], ["homeGallery2", "Home 2"], ["homeGallery3", "Home 3"], ["homeGallery4", "Home 4"],
  ["truckPhoto", "Truck"], ["aboutPhoto1", "About 1"], ["aboutPhoto2", "About 2"], ["aboutPhoto3", "About 3"],
];

export function GalleryPanel() {
  const [menu, setMenu] = useState<{ id: string; name: string; photoUrl?: string | null }[]>([]);
  useEffect(() => { void fetch("/api/staff/menu").then(async (res) => setMenu(((await res.json()) as { items: { id: string; name: string; photoUrl?: string | null }[] }).items)); }, []);
  async function upload(key: string, file: File) {
    const body = new FormData();
    body.set("key", key);
    body.set("file", file);
    await fetch("/api/staff/photos", { method: "POST", body });
    window.location.reload();
  }
  return (
    <div className="space-y-8">
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {SLOTS.map(([key, label]) => (
        <label key={key} className="deck-card p-4">
          <span className="font-serif text-xl text-navy">{label}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block text-sm" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(key, file); }} />
        </label>
      ))}
      {menu.map((item) => (
        <label key={item.id} className="deck-card p-4">
          <span className="font-serif text-xl text-navy">{item.name}</span>
          {item.photoUrl && <img src={item.photoUrl} alt="" className="mt-2 h-24 w-full rounded-2xl object-cover" />}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block text-sm" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(`menu:${item.id}`, file); }} />
        </label>
      ))}
    </div>
    <LocationEditor />
    </div>
  );
}
