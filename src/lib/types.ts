export type OrderStatus = "received" | "preparing" | "ready" | "completed" | "cancelled" | "refunded";

export type LineUsage = {
  inventoryItemId: string;
  name: string;
  unit: string;
  quantity: number;
  unitCostCents: number;
};

export type LineSnapshot = {
  itemId: string;
  name: string;
  quantity: number;
  unitCents: number;
  lineCents: number;
  costCents: number;
  optionKeys: string[];
  usage: LineUsage[];
  bermuda: boolean;
  details: string[];
  instructions: string;
};

export type PublicOrder = {
  ticket: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  pickupNote: string;
  items: LineSnapshot[];
  grossCents?: number;
  taxCents?: number;
  totalCents: number;
  channel?: string;
  createdAt: string;
  updatedAt: string;
};

export type StaffOrder = PublicOrder & {
  id: string;
  businessDate: string;
  orderCount: number;
  feeCents: number;
  netCents: number;
  costCents: number;
  refunded: boolean;
  stockDeducted: boolean;
  customerCode: string;
  pointsAwarded: number;
  pointsRedeemed: number;
  pointsReversed: boolean;
};

export type StatusEvent = {
  status: OrderStatus;
  note: string;
  at: string;
  employeeName: string;
};

export type CrewProfile = {
  employeeId: string;
  name: string;
  role: string;
};
