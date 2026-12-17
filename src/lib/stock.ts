import type { OrderStatus } from "@prisma/client";

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  RECEIVED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["COMPLETED", "CANCELLED"],
  COMPLETED: ["CANCELLED"],
  CANCELLED: [],
};

export function canAdvance(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT[from].includes(to);
}
