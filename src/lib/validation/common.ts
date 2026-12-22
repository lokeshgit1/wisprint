import { z } from "zod";
import { SLUG_PATTERN } from "@/lib/constants";

export function normalizeText(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .replace(/[^\S\r\n]+/g, " ");
}

export function normalizeMultilineText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "")
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    .trim()
    .replace(/\n{3,}/g, "\n\n");
}

export const SlugParamSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_PATTERN, "Invalid store slug");

export const UuidParamSchema = z.string().uuid();
