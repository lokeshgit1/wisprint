import { z } from "zod";
import { STORE_ADDRESS_LENGTH, STORE_NAME_LENGTH } from "@/lib/constants";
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
