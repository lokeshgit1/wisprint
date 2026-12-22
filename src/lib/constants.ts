/**
 * Canonical product constants.
 * Single source of truth mirrored in docs/02-system-design/15-configuration-and-feature-flags.md.
 */

export const MAX_FILES_PER_ORDER = 10;
export const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20,971,520
export const MAX_ORDER_BYTES = 50 * 1024 * 1024; // 52,428,800

export const ALLOWED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;

export const ALLOWED_EXTENSIONS = ["pdf", "jpg", "jpeg", "png"] as const;

export const CUSTOMER_NAME_LENGTH = { min: 2, max: 60 } as const;
export const INSTRUCTIONS_MAX = 500;
export const FILE_INSTRUCTIONS_MAX = 300;
export const COPIES_RANGE = { min: 1, max: 99, default: 1 } as const;
export const CANCEL_REASON_MAX = 200;
export const STORE_NAME_LENGTH = { min: 2, max: 80 } as const;
export const STORE_ADDRESS_LENGTH = { min: 5, max: 300 } as const;

export const PRIVACY_NOTICE_VERSION = "2027-01";

export const UPLOAD_CONCURRENCY = 2;
export const UPLOAD_RETRY_DELAYS_MS = [1_000, 3_000, 9_000] as const;
export const UPLOAD_STALL_TIMEOUT_MS = 60_000;
export const VERIFY_CONCURRENCY = 4;

export const SUBMISSION_EXPIRES_HOURS = 2;
export const SUBMISSION_ABANDON_MINUTES = 180;

export const PREVIEW_URL_TTL_S = 300;
export const DOWNLOAD_URL_TTL_S = 60;
export const DOWNLOAD_ALL_URL_TTL_S = 300;

export const ORDER_REF_PREFIX = "XR-";
export const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const SLUG_SUFFIX_ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
export const SLUG_PATTERN = /^[a-z0-9-]{3,60}$/;
export const ORDER_REF_PATTERN = /^XR-[0-9A-HJKMNP-TV-Z]{6}$/;

export const RETENTION_COMPLETED_HOURS = 72;
export const RETENTION_CANCELLED_HOURS = 24;
export const RETENTION_ACTIVE_CAP_HOURS = 168; // 7 days
export const PII_SCRUB_DAYS = 90;
export const AUDIT_RETENTION_DAYS = 365;
export const DELETE_MAX_ATTEMPTS = 5;
export const CLAIM_LEASE_S = 600;
export const CLAIM_BATCH_SIZE = 500;
export const STORAGE_DELETE_CHUNK_SIZE = 100;

export const ORDERS_PAGE_SIZE = 25;
export const ORDERS_PAGE_MAX = 50;
export const DEFAULT_STORE_TIMEZONE = "Asia/Kolkata";

export const REALTIME_DEBOUNCE_MS = 500;
export const POLL_FALLBACK_MS = 30_000;
export const POLL_FALLBACK_DEGRADED_MS = 10_000;
export const STALE_REFETCH_MS = 300_000;
export const TOKEN_REFRESH_MS = 50_000;
export const SEEN_BATCH_MS = 1_000;
export const SEEN_BATCH_MAX = 50;

export const QR_PNG_SIZES = [512, 1024, 2048] as const;
export const DEFAULT_QR_PNG_SIZE = 2048;

export const ACTIVE_STORE_COOKIE = "xr_active_store";
