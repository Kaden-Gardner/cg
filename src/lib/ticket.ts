export const TICKET_SPACE = 65536;

/** 4-digit uppercase hex, from 0000 through FFFF. */
export function formatTicketNumber(value: number): string {
  const n = ((Math.trunc(value) % TICKET_SPACE) + TICKET_SPACE) % TICKET_SPACE;
  return n.toString(16).toUpperCase().padStart(4, "0");
}

export function formatTicket(value: number): string {
  return `CG-${formatTicketNumber(value)}`;
}

/**
 * The counter stores the next number to issue.
 * 0 issues 0000 and leaves 1. 65535 issues FFFF and wraps the counter to 0.
 */
export function stepTicketCounter(current: number): { issued: number; next: number } {
  const issued = ((Math.trunc(current) % TICKET_SPACE) + TICKET_SPACE) % TICKET_SPACE;
  return { issued, next: (issued + 1) % TICKET_SPACE };
}

export function parseTicketQuery(raw: string): number | null {
  const match = raw.replace(/\s+/g, "").match(/^(?:cg-?|#)?([0-9a-f]{4})$/i);
  if (!match) return null;
  return Number.parseInt(match[1], 16);
}
