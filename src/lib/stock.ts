import type { DeductWhen, OrderStatus } from "@prisma/client";

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  RECEIVED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["COMPLETED", "CANCELLED"],
  COMPLETED: ["CANCELLED"],
  CANCELLED: [],
};

export type StockAction = "deduct" | "restore" | "none";

export function canAdvance(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT[from].includes(to);
}

/**
 * Stock moves once per order.
 * Completing always deducts if it has not happened yet, so the delivered path
 * still works when the setting is "start preparing" but preparation never deducted.
 * Cancelling or refunding a deducted order restores the same quantities.
 */
export function planStockAction(input: {
  from: OrderStatus;
  to: OrderStatus;
  stockDeducted: boolean;
  deductOn: DeductWhen;
}): StockAction | "illegal" {
  if (!canAdvance(input.from, input.to)) return "illegal";
  if (input.to === "CANCELLED") return input.stockDeducted ? "restore" : "none";
  const due = input.to === input.deductOn || input.to === "COMPLETED";
  if (due && !input.stockDeducted) return "deduct";
  return "none";
}
