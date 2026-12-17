const buckets = globalThis as unknown as { cgBuckets?: Map<string, number[]> };

function bucketMap(): Map<string, number[]> {
  buckets.cgBuckets ??= new Map();
  return buckets.cgBuckets;
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 80) || "local";
  return "local";
}

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const map = bucketMap();
  const recent = (map.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    map.set(key, recent);
    return false;
  }
  recent.push(now);
  map.set(key, recent);
  if (map.size > 4000) {
    const oldest = map.keys().next().value;
    if (oldest) map.delete(oldest);
  }
  return true;
}

export function json(data: unknown, status = 200, headers?: Record<string, string>, cookies?: string[]): Response {
  const head = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  });
  for (const cookie of cookies ?? []) head.append("Set-Cookie", cookie);
  return new Response(JSON.stringify(data), { status, headers: head });
}

export function assertWriteOrigin(req: Request): Response | null {
  const site = req.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site) return json({ error: "Forbidden" }, 403);
  const origin = req.headers.get("origin");
  if (!origin || origin === "null") return json({ error: "Forbidden" }, 403);
  return null;
}

export async function readJson(req: Request, max = 20000): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > max) {
    return { ok: false, response: json({ error: "That request is too large." }, 413) };
  }
  let text = "";
  try {
    text = await req.text();
  } catch {
    return { ok: false, response: json({ error: "Could not read that request." }, 400) };
  }
  if (text.length > max) return { ok: false, response: json({ error: "That request is too large." }, 413) };
  try {
    return { ok: true, value: text ? JSON.parse(text) : {} };
  } catch {
    return { ok: false, response: json({ error: "Could not read that request." }, 400) };
  }
}

export function logSafe(error: unknown) {
  const message = error instanceof Error ? error.message : "unknown error";
  if (/postgres:\/\//i.test(message) || /DATABASE_URL/i.test(message)) {
    console.error("database error");
    return;
  }
  console.error(message.slice(0, 300));
}

export function isHttps(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0]?.trim() === "https";
  return new URL(req.url).protocol === "https:";
}
