export const ORDER_STATUSES = ["NEW", "PRINTING", "COMPLETED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  NEW: ["PRINTING", "COMPLETED", "CANCELLED"],
  PRINTING: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const CANCEL_REASON_PRESETS = [
  "Customer did not come",
  "File problem",
  "Duplicate order",
  "Customer asked to cancel",
] as const;

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function allowedNext(from: OrderStatus): readonly OrderStatus[] {
  return ALLOWED_TRANSITIONS[from];
}

export function isTerminalStatus(status: OrderStatus): boolean {
  return status === "COMPLETED" || status === "CANCELLED";
}

export function getStatusLabel(status: OrderStatus): string {
  switch (status) {
    case "NEW":
      return "New";
    case "PRINTING":
      return "Printing";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
  }
}
