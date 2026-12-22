import { z } from "zod";
import { MAX_FILE_BYTES } from "@/lib/constants";
import { isHeicExtensionOrMime, normalizeAllowedFileType } from "@/lib/domain/files";
import {
  CopiesSchema,
  FileInstructionsSchema,
  PrintModeSchema,
  SidesSchema,
} from "@/lib/validation/order";

const CLIENT_FILE_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

export const FileDescriptorSchema = z
  .object({
    clientFileId: z.string().regex(CLIENT_FILE_ID_PATTERN),
    name: z.string().trim().min(1).max(255),
    size: z
      .number()
      .int()
      .superRefine((size, ctx) => {
        if (size <= 0) {
          ctx.addIssue({ code: "custom", message: "FILE_EMPTY" });
        } else if (size > MAX_FILE_BYTES) {
          ctx.addIssue({ code: "custom", message: "FILE_TOO_LARGE" });
        }
      }),
    type: z.string().max(120),
    printMode: PrintModeSchema.optional(),
    sides: SidesSchema.optional(),
    copies: CopiesSchema.optional(),
    instructions: FileInstructionsSchema.optional(),
  })
  .strict()
  .superRefine((file, ctx) => {
    if (isHeicExtensionOrMime(file.name, file.type)) {
      ctx.addIssue({
        code: "custom",
        path: ["type"],
        message: "FILE_TYPE_NOT_ALLOWED:heic",
      });
      return;
    }

    if (!normalizeAllowedFileType(file.name, file.type)) {
      ctx.addIssue({
        code: "custom",
        path: ["type"],
        message: "FILE_TYPE_NOT_ALLOWED",
      });
    }
  });

export type FileDescriptorInput = z.infer<typeof FileDescriptorSchema>;
