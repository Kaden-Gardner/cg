type Listener = (chunk: string) => void;

const bus = globalThis as unknown as { cgListeners?: Set<Listener> };

function listeners(): Set<Listener> {
  bus.cgListeners ??= new Set();
  return bus.cgListeners;
}

export function publishOrders() {
  const chunk = `data: ${JSON.stringify({ type: "orders" })}\n\n`;
  for (const listener of listeners()) listener(chunk);
}

export function subscribe(listener: Listener): { ok: boolean; unsubscribe: () => void } {
  const set = listeners();
  if (set.size >= 40) return { ok: false, unsubscribe: () => undefined };
  set.add(listener);
  return { ok: true, unsubscribe: () => set.delete(listener) };
}
