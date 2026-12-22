import {
  RETENTION_ACTIVE_CAP_HOURS,
  RETENTION_CANCELLED_HOURS,
  RETENTION_COMPLETED_HOURS,
} from "@/lib/constants";
import type { OrderStatus } from "@/lib/domain/orderStatus";

export function computeFileExpiry(params: {
  status: OrderStatus;
  submittedAt: Date;
  completedAt?: Date | null;
  cancelledAt?: Date | null;
  activeCapHours?: number;
  completedTtlHours?: number;
  cancelledTtlHours?: number;
}): Date {
  const activeCapHours = params.activeCapHours ?? RETENTION_ACTIVE_CAP_HOURS;
  const completedTtlHours = params.completedTtlHours ?? RETENTION_COMPLETED_HOURS;
  const cancelledTtlHours = params.cancelledTtlHours ?? RETENTION_CANCELLED_HOURS;

  const hardCapMs = params.submittedAt.getTime() + activeCapHours * 3_600_000;

  if (params.status === "COMPLETED" && params.completedAt) {
    const terminalMs = params.completedAt.getTime() + completedTtlHours * 3_600_000;
    return new Date(Math.min(terminalMs, hardCapMs));
  }

  if (params.status === "CANCELLED" && params.cancelledAt) {
    const terminalMs = params.cancelledAt.getTime() + cancelledTtlHours * 3_600_000;
    return new Date(Math.min(terminalMs, hardCapMs));
  }

  return new Date(hardCapMs);
}
