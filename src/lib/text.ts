export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
