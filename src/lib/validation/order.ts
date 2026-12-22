import { z } from "zod";
import { COPIES_RANGE, FILE_INSTRUCTIONS_MAX, INSTRUCTIONS_MAX } from "@/lib/constants";
import { normalizeMultilineText } from "@/lib/validation/common";

export const PrintModeSchema = z.enum(["bw", "colour", "unspecified"]);
export const SidesSchema = z.enum(["single", "double", "unspecified"]);

export const CopiesSchema = z
  .number()
  .int("field.copies.range")
  .min(COPIES_RANGE.min, "field.copies.range")
  .max(COPIES_RANGE.max, "field.copies.range");

export const PrintPreferencesSchema = z
  .object({
    printMode: PrintModeSchema.default("unspecified"),
    copies: CopiesSchema.default(COPIES_RANGE.default),
    sides: SidesSchema.default("unspecified"),
  })
  .strict();

export type PrintPreferencesInput = z.infer<typeof PrintPreferencesSchema>;

export const InstructionsSchema = z
  .string()
  .transform(normalizeMultilineText)
  .refine((val) => Array.from(val).length <= INSTRUCTIONS_MAX, "field.instructions.max")
  .transform((val) => (val.length === 0 ? undefined : val));

export const FileInstructionsSchema = z
  .string()
  .transform(normalizeMultilineText)
  .refine((val) => Array.from(val).length <= FILE_INSTRUCTIONS_MAX, "field.fileInstructions.max")
  .transform((val) => (val.length === 0 ? undefined : val));
