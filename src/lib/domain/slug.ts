import { SLUG_PATTERN } from "@/lib/constants";

const MAX_SLUG_BASE_LENGTH = 40;
const MIN_SLUG_BASE_LENGTH = 3;

export function slugifyStoreName(name: string): string {
  let slug = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (slug.length > MAX_SLUG_BASE_LENGTH) {
    const sliced = slug.slice(0, MAX_SLUG_BASE_LENGTH);
    const lastHyphen = sliced.lastIndexOf("-");
    slug = (lastHyphen > 0 ? sliced.slice(0, lastHyphen) : sliced).replace(/^-+|-+$/g, "");
  }

  if (slug.length < MIN_SLUG_BASE_LENGTH) {
    return "store";
  }

  return slug;
}

export function normalizeAndValidateSlug(rawSlug: string): string | null {
  const normalized = rawSlug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}
