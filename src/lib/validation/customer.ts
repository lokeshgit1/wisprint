import { z } from "zod";
import { CUSTOMER_NAME_LENGTH } from "@/lib/constants";
import { normalizeText } from "@/lib/validation/common";
import { IndianMobileSchema } from "@/lib/validation/phone";

const CUSTOMER_NAME_CHARS = /^[\p{L}\p{M} .'-]+$/u;

export const CustomerNameSchema = z
  .string()
  .transform(normalizeText)
  .superRefine((val, ctx) => {
    const len = Array.from(val).length;
    if (len === 0) {
      ctx.addIssue({ code: "custom", message: "field.name.required" });
      return;
    }
    if (len < CUSTOMER_NAME_LENGTH.min) {
      ctx.addIssue({ code: "custom", message: "field.name.min" });
      return;
    }
    if (len > CUSTOMER_NAME_LENGTH.max) {
      ctx.addIssue({ code: "custom", message: "field.name.max" });
      return;
    }
    if (!CUSTOMER_NAME_CHARS.test(val)) {
      ctx.addIssue({ code: "custom", message: "Use letters only" });
    }
  });

export const CustomerSchema = z
  .object({
    name: CustomerNameSchema,
    phone: IndianMobileSchema,
  })
  .strict();

export type CustomerInput = z.infer<typeof CustomerSchema>;
