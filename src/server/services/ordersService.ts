import "server-only";
import {
  DEFAULT_STORE_TIMEZONE,
  RETENTION_CANCELLED_HOURS,
  RETENTION_COMPLETED_HOURS,
} from "@/lib/constants";
import { AppError } from "@/lib/domain/errors";
import { dedupeNames, sanitizeFilename } from "@/lib/domain/files";
import { allowedNext, canTransition, type OrderStatus } from "@/lib/domain/orderStatus";
import type { PartialFilePrintPreferences } from "@/lib/domain/printPreferences";
import { UuidParamSchema } from "@/lib/validation/common";
import { OrdersQuerySchema, SeenSchema, StatusChangeSchema } from "@/lib/validation/dashboard";
import { assertPermission, type AuthContext } from "@/server/auth/authContext";
import { log } from "@/server/infra/logger";
import { filesRepo } from "@/server/repos/filesRepo";
import { encodeOrdersCursor, ordersRepo } from "@/server/repos/ordersRepo";
import { storesRepo } from "@/server/repos/storesRepo";
import { recordAuditEvent } from "@/server/services/auditService";

export type OrderSummaryDto = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  status: OrderStatus;
  submittedAt: string;
  fileCount: number;
  totalSizeBytes: number;
  preferences: {
    printMode: "bw" | "colour" | "unspecified";
    copies: number;
    sides: "single" | "double" | "unspecified";
  };
  hasInstructions: boolean;
  isUnviewed: boolean;
  filesAvailable: boolean;
  version: number;
};

export type OrderDetailDto = {
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    version: number;
    customerName: string;
    customerPhone: string;
    preferences: {
      printMode: "bw" | "colour" | "unspecified";
      copies: number;
      sides: "single" | "double" | "unspecified";
    };
    instructions: string | null;
    cancelReason: string | null;
    submittedAt: string;
    firstViewedAt: string | null;
    printingAt: string | null;
    completedAt: string | null;
    cancelledAt: string | null;
    filesPurgedAt: string | null;
  };
  files: {
    id: string;
    name: string;
    mimeType: "application/pdf" | "image/jpeg" | "image/png";
    sizeBytes: number;
    sortIndex: number;
    available: boolean;
    expiresAt: string;
    preferences?: PartialFilePrintPreferences;
    instructions?: string | null;
  }[];
  history: {
    id: string;
    type: "submitted" | "status_changed" | "viewed" | "files_expired" | "pii_scrubbed";
    oldStatus: string | null;
    newStatus: string | null;
    actor: { type: "customer" | "staff" | "system" | "admin"; name?: string };
    note: string | null;
    at: string;
  }[];
  allowedTransitions: readonly OrderStatus[];
};

export async function listOrders(
  ctx: AuthContext,
  rawQuery: Record<string, string | undefined>,
): Promise<{
  orders: OrderSummaryDto[];
  nextCursor: string | null;
  serverTime: string;
}> {
  assertPermission(ctx, "orders.read");

  const parsed = OrdersQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED");
  }

  const store = await storesRepo.findProfileById(ctx.storeId);
  const timezone = store?.timezone ?? DEFAULT_STORE_TIMEZONE;

  const { rows, hasMore } = await ordersRepo.listOrders(ctx.storeId, parsed.data, timezone);

  const orders: OrderSummaryDto[] = rows.map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    status: row.status,
    submittedAt: row.submitted_at,
    fileCount: row.file_count,
    totalSizeBytes: row.total_size_bytes,
    preferences: {
      printMode: row.print_mode,
      copies: row.copies,
      sides: row.sides,
    },
    hasInstructions: Boolean(row.instructions && row.instructions.length > 0),
    isUnviewed: row.first_viewed_at === null,
    filesAvailable: row.files_purged_at === null,
    version: row.version,
  }));

  const last = rows[rows.length - 1];
  const nextCursor = hasMore && last ? encodeOrdersCursor(last.submitted_at, last.id) : null;

  return {
    orders,
    nextCursor,
    serverTime: new Date().toISOString(),
  };
}

export async function getOrderDetail(
  ctx: AuthContext,
  orderId: string,
  routeLabel = "GET /api/dashboard/orders/[orderId]",
  requestId?: string,
): Promise<OrderDetailDto> {
  assertPermission(ctx, "orders.read");

  if (!UuidParamSchema.safeParse(orderId).success) {
    throw new AppError("NOT_FOUND");
  }

  const order = await ordersRepo.findById(ctx.storeId, orderId);
  if (!order) {
    await recordAuditEvent({
      actorType: "staff",
      actorClerkUserId: ctx.userId,
      action: "security.cross_tenant_attempt",
      storeId: ctx.storeId,
      orderId,
      requestId: requestId ?? null,
      metadata: { resource: "order", route: routeLabel },
    });
    throw new AppError("NOT_FOUND");
  }

  const [rawFiles, events] = await Promise.all([
    filesRepo.findByOrderId(ctx.storeId, orderId),
    ordersRepo.findEventsByOrderId(ctx.storeId, orderId),
  ]);

  const staffIds = Array.from(
    new Set(
      events
        .filter((e) => e.actor_type === "staff" && e.actor_clerk_user_id)
        .map((e) => e.actor_clerk_user_id as string),
    ),
  );
  const staffNames = await ordersRepo.findMemberDisplayNames(ctx.storeId, staffIds);

  const dedupedFileNames = dedupeNames(
    rawFiles.map((f) => sanitizeFilename(f.original_filename, f.extension)),
  );

  return {
    order: {
      id: order.id,
      orderNumber: order.order_number,
      status: order.status,
      version: order.version,
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      preferences: {
        printMode: order.print_mode,
        copies: order.copies,
        sides: order.sides,
      },
      instructions: order.instructions,
      cancelReason: order.cancel_reason,
      submittedAt: order.submitted_at,
      firstViewedAt: order.first_viewed_at,
      printingAt: order.printing_at,
      completedAt: order.completed_at,
      cancelledAt: order.cancelled_at,
      filesPurgedAt: order.files_purged_at,
    },
    files: rawFiles.map((file, idx) => {
      const hasFilePrefs =
        file.print_mode !== null && file.print_mode !== undefined
          ? true
          : (file.sides !== null && file.sides !== undefined) ||
            (file.copies !== null && file.copies !== undefined);

      return {
        id: file.id,
        name: dedupedFileNames[idx] ?? file.original_filename,
        mimeType: file.mime_type,
        sizeBytes: file.file_size_bytes,
        sortIndex: file.sort_index,
        available: file.deleted_at === null,
        expiresAt: file.expires_at,
        ...(hasFilePrefs
          ? {
              preferences: {
                ...(file.print_mode !== null && file.print_mode !== undefined
                  ? { printMode: file.print_mode }
                  : {}),
                ...(file.sides !== null && file.sides !== undefined ? { sides: file.sides } : {}),
                ...(file.copies !== null && file.copies !== undefined
                  ? { copies: file.copies }
                  : {}),
              },
            }
          : {}),
        ...(file.instructions ? { instructions: file.instructions } : {}),
      };
    }),
    history: events.map((ev) => ({
      id: ev.id,
      type: ev.event_type,
      oldStatus: ev.old_status,
      newStatus: ev.new_status,
      actor:
        ev.actor_type === "staff"
          ? {
              type: "staff",
              name:
                (ev.actor_clerk_user_id ? staffNames.get(ev.actor_clerk_user_id) : undefined) ??
                "Staff member",
            }
          : { type: ev.actor_type },
      note: ev.note,
      at: ev.created_at,
    })),
    allowedTransitions: allowedNext(order.status),
  };
}

export async function markOrderViewed(ctx: AuthContext, orderId: string): Promise<boolean> {
  assertPermission(ctx, "orders.update_status");

  if (!UuidParamSchema.safeParse(orderId).success) {
    throw new AppError("NOT_FOUND");
  }

  return ordersRepo.markViewed(ctx.storeId, orderId, ctx.userId);
}

export async function markOrdersSeen(ctx: AuthContext, rawBody: unknown): Promise<number> {
  assertPermission(ctx, "orders.read");

  const parsed = SeenSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED");
  }

  return ordersRepo.markListed(ctx.storeId, parsed.data.orderIds);
}

export async function transitionOrderStatus(
  ctx: AuthContext,
  orderId: string,
  rawBody: unknown,
  requestId?: string,
): Promise<{ id: string; status: OrderStatus; version: number; updatedAt: string }> {
  assertPermission(ctx, "orders.update_status");

  if (!UuidParamSchema.safeParse(orderId).success) {
    throw new AppError("NOT_FOUND");
  }

  const parsed = StatusChangeSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED");
  }

  const { expectedStatus, status, cancelReason } = parsed.data;

  // Check if the order belongs to this store first so foreign orders always audit and return 404.
  const existing = await ordersRepo.findById(ctx.storeId, orderId);
  if (!existing) {
    await recordAuditEvent({
      actorType: "staff",
      actorClerkUserId: ctx.userId,
      action: "security.cross_tenant_attempt",
      storeId: ctx.storeId,
      orderId,
      requestId: requestId ?? null,
      metadata: { resource: "order", route: "PATCH /api/dashboard/orders/[orderId]/status" },
    });
    throw new AppError("NOT_FOUND");
  }

  if (existing.status !== expectedStatus) {
    throw new AppError("STATUS_CONFLICT", { currentStatus: existing.status });
  }

  if (!canTransition(expectedStatus, status)) {
    throw new AppError("INVALID_TRANSITION");
  }

  const ttlHours =
    status === "COMPLETED"
      ? RETENTION_COMPLETED_HOURS
      : status === "CANCELLED"
        ? RETENTION_CANCELLED_HOURS
        : null;

  const updated = await ordersRepo.transitionStatus(ctx.storeId, {
    orderId,
    expectedStatus,
    newStatus: status,
    actorClerkUserId: ctx.userId,
    cancelReason: cancelReason ?? null,
    terminalFileTtlHours: ttlHours,
  });

  log("info", "order.status_changed", {
    requestId: requestId ?? null,
    storeId: ctx.storeId,
    orderId,
    from: expectedStatus,
    to: status,
  });

  return updated;
}

export async function getDashboardStats(ctx: AuthContext) {
  assertPermission(ctx, "orders.read");
  const [stats, store] = await Promise.all([
    ordersRepo.getStats(ctx.storeId),
    storesRepo.findProfileById(ctx.storeId),
  ]);

  return {
    ...stats,
    timezone: store?.timezone ?? DEFAULT_STORE_TIMEZONE,
  };
}
