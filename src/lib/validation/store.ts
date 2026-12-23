import { z } from "zod";
import { STORE_ADDRESS_LENGTH, STORE_NAME_LENGTH } from "@/lib/constants";
import { LOGO_MAX_BYTES, normalizeAllowedLogoType } from "@/lib/domain/files";
import { normalizeMultilineText, normalizeText } from "@/lib/validation/common";
import { StorePhoneSchema } from "@/lib/validation/phone";

const STORE_NAME_CHARS = /^[\p{L}\p{M}\p{N} &.,'\-()/#]+$/u;
const STORE_ADDRESS_CHARS = /^[\p{L}\p{M}\p{N} &.,'\-()/#\n]+$/u;

const StoreNameSchema = z
  .string()
  .transform(normalizeText)
  .refine(
    (v) =>
      Array.from(v).length >= STORE_NAME_LENGTH.min &&
      Array.from(v).length <= STORE_NAME_LENGTH.max &&
      STORE_NAME_CHARS.test(v),
    "field.storeName.range",
  );

const StoreAddressSchema = z
  .string()
  .transform(normalizeMultilineText)
  .refine(
    (v) =>
      Array.from(v).length >= STORE_ADDRESS_LENGTH.min &&
      Array.from(v).length <= STORE_ADDRESS_LENGTH.max &&
      STORE_ADDRESS_CHARS.test(v),
    "field.address.range",
  );

export const CreateStoreSchema = z
  .object({
    name: StoreNameSchema,
    phone: StorePhoneSchema,
    address: StoreAddressSchema,
  })
  .strict();

export type CreateStoreInput = z.infer<typeof CreateStoreSchema>;

export const UpdateStoreProfileSchema = z
  .object({
    name: StoreNameSchema,
    phone: StorePhoneSchema,
    address: StoreAddressSchema,
    publicPhoneVisible: z.boolean(),
  })
  .strict();

export type UpdateStoreProfileInput = z.infer<typeof UpdateStoreProfileSchema>;

export const AvailabilitySchema = z
  .object({
    status: z.enum(["active", "paused"]),
  })
  .strict();

export type AvailabilityInput = z.infer<typeof AvailabilitySchema>;

export const LogoUploadIntentSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    size: z
      .number()
      .int()
      .superRefine((size, ctx) => {
        if (size <= 0) {
          ctx.addIssue({ code: "custom", message: "FILE_EMPTY" });
        } else if (size > LOGO_MAX_BYTES) {
          ctx.addIssue({ code: "custom", message: "LOGO_TOO_LARGE" });
        }
      }),
    type: z.string().max(120),
  })
  .strict()
  .superRefine((file, ctx) => {
    if (!normalizeAllowedLogoType(file.name, file.type)) {
      ctx.addIssue({
        code: "custom",
        path: ["type"],
        message: "LOGO_TYPE_NOT_ALLOWED",
      });
    }
  });

export type LogoUploadIntentInput = z.infer<typeof LogoUploadIntentSchema>;

export const LogoUploadFinalizeSchema = z
  .object({
    fileId: z.string().uuid(),
    ext: z.enum(["png", "jpg", "webp"]),
  })
  .strict();

export type LogoUploadFinalizeInput = z.infer<typeof LogoUploadFinalizeSchema>;
