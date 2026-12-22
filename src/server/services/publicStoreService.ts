import "server-only";
import { unstable_cache } from "next/cache";
import {
  ALLOWED_EXTENSIONS,
  ALLOWED_FILE_TYPES,
  MAX_FILES_PER_ORDER,
  MAX_FILE_BYTES,
  MAX_ORDER_BYTES,
} from "@/lib/constants";
import { AppError } from "@/lib/domain/errors";
import { normalizeAndValidateSlug } from "@/lib/domain/slug";
import { getPublicLogoUrl } from "@/server/infra/storage";
import { storesRepo, type PublicStoreRow } from "@/server/repos/storesRepo";

export type PublicStorePayload = {
  store: {
    slug: string;
    name: string | null;
    address: string | null;
    phone: string | null;
    logoUrl: string | null;
    availability: "accepting" | "paused" | "unavailable";
  };
  limits: {
    maxFiles: number;
    maxFileBytes: number;
    maxOrderBytes: number;
    allowedTypes: readonly string[];
    allowedExtensions: readonly string[];
  };
};

class StoreNotFoundSentinel extends Error {}

async function fetchStoreUncached(slug: string): Promise<PublicStoreRow> {
  const row = await storesRepo.findPublicBySlug(slug);
  if (!row) {
    throw new StoreNotFoundSentinel();
  }
  return row;
}

function getCachedStore(slug: string): Promise<PublicStoreRow> {
  // Throwing StoreNotFoundSentinel ensures unknown slugs are never persisted in Next's data cache.
  const cachedFn = unstable_cache(() => fetchStoreUncached(slug), ["public-store", slug], {
    tags: [`store:${slug}`],
    revalidate: 30,
  });
  return cachedFn();
}

export function mapPublicStoreRow(row: PublicStoreRow): PublicStorePayload {
  const limits = {
    maxFiles: MAX_FILES_PER_ORDER,
    maxFileBytes: MAX_FILE_BYTES,
    maxOrderBytes: MAX_ORDER_BYTES,
    allowedTypes: ALLOWED_FILE_TYPES,
    allowedExtensions: ALLOWED_EXTENSIONS,
  };

  if (row.status === "suspended") {
    return {
      store: {
        slug: row.slug,
        name: null,
        address: null,
        phone: null,
        logoUrl: null,
        availability: "unavailable",
      },
      limits,
    };
  }

  return {
    store: {
      slug: row.slug,
      name: row.name,
      address: row.address,
      phone: row.public_phone_visible ? row.phone : null,
      logoUrl: getPublicLogoUrl(row.logo_storage_path),
      availability: row.status === "active" ? "accepting" : "paused",
    },
    limits,
  };
}

export async function getPublicStore(rawSlug: string): Promise<PublicStorePayload> {
  const slug = normalizeAndValidateSlug(rawSlug);
  if (!slug) {
    throw new AppError("STORE_NOT_FOUND");
  }

  try {
    const row = await getCachedStore(slug);
    return mapPublicStoreRow(row);
  } catch (err) {
    if (err instanceof StoreNotFoundSentinel) {
      throw new AppError("STORE_NOT_FOUND");
    }
    throw err;
  }
}
