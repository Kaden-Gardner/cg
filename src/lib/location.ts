export type TruckLocation = {
  currentPlace: string;
  nextPlace: string;
  hours: string;
  directionsAddress: string;
  directionsUrl: string;
  open: boolean;
  updatedBy: string;
  updatedAt: string;
};

export const ORIGINAL_LOCATION: TruckLocation = {
  currentPlace: "Town Square Harbor Park — Main Lot",
  nextPlace: "Saturday Farmers Market • 8:00 AM",
  hours: "Today • 7:00 AM – 2:00 PM",
  directionsAddress: "Town Square Harbor Park",
  directionsUrl: "",
  open: true,
  updatedBy: "",
  updatedAt: "",
};

const MAP_HOSTS = new Set(["google.com", "www.google.com", "maps.google.com", "maps.app.goo.gl"]);

export function dockLabel(open: boolean): string {
  return open ? "Docked & Serving" : "Out to Sea";
}

export function safeMapsUrl(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "goo.gl") {
    if (!url.pathname.startsWith("/maps")) return null;
  } else if (!MAP_HOSTS.has(host) && !host.endsWith(".google.com")) {
    return null;
  }
  if (host.endsWith(".google.com") || host === "google.com") {
    const path = `${url.hostname}${url.pathname}`.toLowerCase();
    if (!path.includes("maps") && !url.searchParams.has("q") && !url.searchParams.has("query")) return null;
  }
  return url.toString();
}

function addressFromMapsUrl(url: URL): string {
  const query = url.searchParams.get("q") || url.searchParams.get("query") || "";
  return query.trim();
}

export function readDirections(input: string, fallbackAddress: string): { directionsAddress: string; directionsUrl: string } | { error: string } {
  const text = input.trim();
  if (!text) return { error: "Add an address or a Google Maps link." };
  if (/^https?:\/\//i.test(text)) {
    const safe = safeMapsUrl(text);
    if (!safe) return { error: "Use a google.com/maps or maps.app.goo.gl link." };
    const found = addressFromMapsUrl(new URL(safe));
    return { directionsAddress: found || fallbackAddress.trim() || text, directionsUrl: safe };
  }
  if (text.length > 200) return { error: "Keep the address under 200 characters." };
  return { directionsAddress: text, directionsUrl: "" };
}

export function mapsOpenUrl(address: string, shareUrl: string): string {
  const share = safeMapsUrl(shareUrl);
  if (share) return share;
  return `https://www.google.com/maps?q=${encodeURIComponent(address.trim())}`;
}

export function mapsEmbedUrl(address: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(address.trim())}&output=embed`;
}

export function directionsField(location: Pick<TruckLocation, "directionsAddress" | "directionsUrl">): string {
  return location.directionsUrl || location.directionsAddress;
}
