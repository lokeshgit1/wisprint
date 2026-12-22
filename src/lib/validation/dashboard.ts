import { z } from "zod";
import {
  CANCEL_REASON_MAX,
  ORDERS_PAGE_MAX,
  ORDERS_PAGE_SIZE,
  SEEN_BATCH_MAX,
} from "@/lib/constants";
import { ORDER_STATUSES } from "@/lib/domain/orderStatus";
import { normalizeMultilineText } from "@/lib/validation/common";

export const OrderStatusFilterSchema = z.enum(["active", ...ORDER_STATUSES, "all"]);
export type OrderStatusFilter = z.infer<typeof OrderStatusFilterSchema>;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const OrdersQuerySchema = z
  .object({
    status: OrderStatusFilterSchema.default("active"),
    cursor: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(ORDERS_PAGE_MAX).default(ORDERS_PAGE_SIZE),
    q: z.string().trim().max(60).optional(),
    from: z.string().regex(DATE_ONLY_PATTERN).optional(),
    to: z.string().regex(DATE_ONLY_PATTERN).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.from && val.to) {
      if (val.from > val.to) {
        ctx.addIssue({ code: "custom", path: ["from"], message: "Invalid date range" });
        return;
      }
      const fromMs = Date.parse(`${val.from}T00:00:00Z`);
      const toMs = Date.parse(`${val.to}T00:00:00Z`);
      const days = (toMs - fromMs) / 86_400_000;
      if (days > 366) {
        ctx.addIssue({ code: "custom", path: ["to"], message: "Date span exceeds 366 days" });
      }
    }
  });

export type OrdersQueryInput = z.infer<typeof OrdersQuerySchema>;

export const StatusChangeSchema = z
  .object({
    expectedStatus: z.enum(ORDER_STATUSES),
    status: z.enum(ORDER_STATUSES),
    cancelReason: z
      .string()
      .transform(normalizeMultilineText)
      .refine((v) => Array.from(v).length <= CANCEL_REASON_MAX, "field.cancelReason.max")
      .optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.cancelReason && val.status !== "CANCELLED") {
      ctx.addIssue({
        code: "custom",
        path: ["cancelReason"],
        message: "cancelReason is only allowed when cancelling",
      });
    }
  });

export type StatusChangeInput = z.infer<typeof StatusChangeSchema>;

export const SeenSchema = z
  .object({
    orderIds: z
      .array(z.string().uuid())
      .min(1)
      .max(SEEN_BATCH_MAX)
      .refine((ids) => new Set(ids).size === ids.length, "orderIds must be unique"),
  })
  .strict();

export type SeenInput = z.infer<typeof SeenSchema>;
