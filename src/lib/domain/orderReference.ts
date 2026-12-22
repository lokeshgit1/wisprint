import { ORDER_REF_PATTERN } from "@/lib/constants";

export function normalizeOrderReference(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidOrderReference(raw: string): boolean {
  return ORDER_REF_PATTERN.test(normalizeOrderReference(raw));
}
