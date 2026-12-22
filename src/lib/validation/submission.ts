import { z } from "zod";
import { MAX_FILES_PER_ORDER, MAX_ORDER_BYTES, PRIVACY_NOTICE_VERSION } from "@/lib/constants";
import { CustomerSchema } from "@/lib/validation/customer";
import { FileDescriptorSchema } from "@/lib/validation/files";
import { InstructionsSchema, PrintPreferencesSchema } from "@/lib/validation/order";

export const SubmissionConsentSchema = z
  .object({
    accepted: z.literal(true, {
      error: () => ({ message: "field.consent.required" }),
    }),
    noticeVersion: z.literal(PRIVACY_NOTICE_VERSION),
  })
  .strict();

export const SubmissionIntentSchema = z
  .object({
    idempotencyKey: z.string().uuid(),
    customer: CustomerSchema,
    preferences: PrintPreferencesSchema.optional(),
    instructions: InstructionsSchema.optional(),
    consent: SubmissionConsentSchema,
    files: z
      .array(FileDescriptorSchema)
      .min(1, "field.files.required")
      .max(MAX_FILES_PER_ORDER, "TOO_MANY_FILES")
      .superRefine((files, ctx) => {
        const seen = new Set<string>();
        let total = 0;
        for (const f of files) {
          if (seen.has(f.clientFileId)) {
            ctx.addIssue({ code: "custom", message: "VALIDATION_FAILED" });
            return;
          }
          seen.add(f.clientFileId);
          total += f.size;
        }
        if (total > MAX_ORDER_BYTES) {
          ctx.addIssue({ code: "custom", message: "ORDER_TOO_LARGE" });
        }
      }),
  })
  .strict();

export type SubmissionIntentInput = z.infer<typeof SubmissionIntentSchema>;

export const FinalizeSchema = z
  .object({
    idempotencyKey: z.string().uuid(),
    clientFillMs: z.number().int().min(0).max(3_600_000).optional(),
  })
  .strict();

export type FinalizeInput = z.infer<typeof FinalizeSchema>;

export function buildCanonicalManifestString(input: {
  customer: { name: string; phone: string };
  preferences?: { printMode: string; copies: number; sides: string };
  instructions?: string;
  files: readonly {
    clientFileId: string;
    name: string;
    size: number;
    type: string;
    printMode?: string;
    sides?: string;
    copies?: number;
    instructions?: string;
  }[];
}): string {
  const prefs = input.preferences ?? {
    printMode: "unspecified",
    copies: 1,
    sides: "unspecified",
  };
  const sortedFiles = [...input.files]
    .sort((a, b) => a.clientFileId.localeCompare(b.clientFileId))
    .map((f) => ({
      clientFileId: f.clientFileId,
      name: f.name,
      size: f.size,
      type: f.type,
      printMode: f.printMode ?? null,
      sides: f.sides ?? null,
      copies: f.copies ?? null,
      instructions: f.instructions ?? null,
    }));

  return JSON.stringify({
    customer: {
      name: input.customer.name,
      phone: input.customer.phone,
    },
    preferences: {
      printMode: prefs.printMode,
      copies: prefs.copies,
      sides: prefs.sides,
    },
    instructions: input.instructions ?? null,
    files: sortedFiles,
  });
}
