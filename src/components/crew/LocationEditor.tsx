"use client";

import { useEffect, useState } from "react";
import { when } from "@/lib/format";
import { directionsField, dockLabel, mapsEmbedUrl, mapsOpenUrl, ORIGINAL_LOCATION, readDirections, type TruckLocation } from "@/lib/location";
import { getTruckLocation, saveTruckLocation, setTruckOpen } from "@/lib/location-actions";

export function LocationEditor() {
  const [location, setLocation] = useState<TruckLocation>(ORIGINAL_LOCATION);
  const [directions, setDirections] = useState(directionsField(ORIGINAL_LOCATION));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void getTruckLocation().then((next) => {
      setLocation(next);
      setDirections(directionsField(next));
      setReady(true);
    }).catch(() => setReady(true));
  }, []);

  function note(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }

  async function save() {
    setBusy(true);
    setError("");
    const result = await saveTruckLocation({
      currentPlace: location.currentPlace,
      nextPlace: location.nextPlace,
      hours: location.hours,
      directions,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setLocation(result.location);
    setDirections(directionsField(result.location));
    note("Location saved.");
  }

  async function toggleOpen() {
    const next = !location.open;
    setLocation({ ...location, open: next });
    const result = await setTruckOpen(next);
    if (!result.ok) {
      setLocation({ ...location, open: !next });
      setError(result.error);
      return;
    }
    setLocation(result.location);
    note(result.location.open ? "Docked & Serving." : "Out to Sea.");
  }

  const parsed = readDirections(directions, location.currentPlace);
  const previewAddress = "error" in parsed ? (location.directionsAddress || location.currentPlace) : parsed.directionsAddress;
  const previewUrl = "error" in parsed ? location.directionsUrl : parsed.directionsUrl;
  const embed = mapsEmbedUrl(previewAddress);

  return (
    <section className="deck-card space-y-4 p-5" data-testid="truck-editor">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-navy">Find the Truck</h2>
          <p className="text-sm text-muted">These four fields are the public harbor card. Everything else on that section stays as written.</p>
        </div>
        {location.updatedBy && (
          <p className="text-xs text-muted">Last updated by {location.updatedBy} at {when(location.updatedAt)}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f4efe4] px-4 py-3">
        <div>
          <p className="text-sm font-bold text-navy">Harbor status</p>
          <p className="text-xs text-muted">{location.open ? "Green on the site: Docked & Serving" : "Red on the site: Out to Sea"}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={location.open}
          aria-label="Harbor status"
          data-testid="dock-switch"
          disabled={!ready}
          onClick={() => void toggleOpen()}
          className={`inline-flex items-center gap-3 rounded-full border px-3 py-2 text-sm font-bold ${location.open ? "border-emerald-600/30 bg-emerald-50 text-emerald-900" : "border-rose-600/30 bg-rose-50 text-rose-900"}`}
        >
          <span className={`relative h-6 w-11 rounded-full ${location.open ? "bg-emerald-500" : "bg-rose-500"}`} aria-hidden>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow ${location.open ? "left-5" : "left-0.5"}`} />
          </span>
          <span className={`h-2.5 w-2.5 rounded-full ${location.open ? "bg-emerald-500" : "bg-rose-500"}`} aria-hidden />
          {dockLabel(location.open)}
        </button>
      </div>
      <label className="block text-sm font-bold text-navy">Current location
        <input maxLength={80} value={location.currentPlace} onChange={(event) => setLocation({ ...location, currentPlace: event.target.value })} className="deck-input mt-1 font-normal" />
      </label>
      <label className="block text-sm font-bold text-navy">Next stop
        <input maxLength={80} value={location.nextPlace} onChange={(event) => setLocation({ ...location, nextPlace: event.target.value })} className="deck-input mt-1 font-normal" placeholder="Leave blank to hide the next stop" />
      </label>
      <label className="block text-sm font-bold text-navy">Operating hours
        <input maxLength={80} value={location.hours} onChange={(event) => setLocation({ ...location, hours: event.target.value })} className="deck-input mt-1 font-normal" />
      </label>
      <label className="block text-sm font-bold text-navy">Get Directions
        <textarea maxLength={300} rows={2} value={directions} onChange={(event) => setDirections(event.target.value)} className="deck-input mt-1 font-normal" placeholder="An address, or a Google Maps link" />
      </label>
      {error && <p className="text-sm font-semibold text-fire">{error}</p>}
      <button type="button" onClick={() => void save()} disabled={busy || !ready} className="rounded-full bg-navy px-5 py-2.5 text-sm font-bold text-gold disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
      <div className="rounded-[24px] bg-navy p-5 text-white" data-testid="truck-preview">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-sky-200">Current Port / Location</span>
          <StatusPill open={location.open} />
        </div>
        <p className="mt-3 font-serif text-2xl text-amber-300">{location.currentPlace || "Current location"}</p>
        <div className="mt-3 grid gap-3 border-t border-white/10 pt-3 text-sm sm:grid-cols-2">
          <div>
            <div className="text-xs font-bold uppercase text-sky-200/80">Serving Hours</div>
            <div className="font-semibold">{location.hours || "Hours"}</div>
          </div>
          {location.nextPlace.trim() && (
            <div>
              <div className="text-xs font-bold uppercase text-sky-200/80">Next Stop</div>
              <div className="font-semibold">{location.nextPlace}</div>
            </div>
          )}
        </div>
        <a href={mapsOpenUrl(previewAddress, previewUrl)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex rounded-full bg-gold px-4 py-2 text-sm font-bold text-navy">Open in Maps</a>
        <iframe title="Map preview" src={embed} className="mt-4 h-36 w-full rounded-2xl border-0" referrerPolicy="no-referrer-when-downgrade" />
      </div>
      {toast && <p role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-navy px-4 py-2 text-sm font-bold text-gold shadow-lg">{toast}</p>}
    </section>
  );
}

function StatusPill({ open }: { open: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${open ? "border-emerald-300/30 bg-emerald-400/20 text-emerald-200" : "border-rose-300/40 bg-rose-500/20 text-rose-100"}`}>
      <span className={`h-2 w-2 rounded-full ${open ? "bg-emerald-300" : "bg-rose-400"}`} aria-hidden />
      {dockLabel(open)}
    </span>
  );
}
