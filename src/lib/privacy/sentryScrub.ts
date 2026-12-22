import { redactString, redactValue } from "@/lib/privacy/redact";

const ALLOWED_REQUEST_HEADERS = new Set(["user-agent", "content-type", "x-request-id"]);

export type SentryLikeEvent = {
  message?: string;
  request?: {
    url?: string;
    method?: string;
    headers?: Record<string, string>;
    data?: unknown;
    cookies?: unknown;
    query_string?: unknown;
  };
  exception?: {
    values?: {
      type?: string;
      value?: string;
    }[];
  };
  extra?: Record<string, unknown>;
  user?: Record<string, unknown>;
};

export type SentryLikeBreadcrumb = {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
};

function sanitizeUrlWithoutQuery(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl, "https://placeholder.local");
    if (
      parsed.hostname.includes("supabase.co") ||
      parsed.pathname.includes("/storage/v1/") ||
      parsed.search.includes("token=") ||
      parsed.search.includes("X-Amz-")
    ) {
      return `${parsed.origin === "https://placeholder.local" ? "" : parsed.origin}${parsed.pathname}?[REDACTED]`;
    }
    return parsed.origin === "https://placeholder.local"
      ? parsed.pathname
      : `${parsed.origin}${parsed.pathname}`;
  } catch {
    return "[REDACTED_URL]";
  }
}

export function scrubSentryEvent<T extends SentryLikeEvent>(event: T): T {
  const next: SentryLikeEvent = { ...event };

  if (typeof next.message === "string") {
    next.message = redactString(next.message);
  }

  if (next.exception?.values) {
    next.exception = {
      ...next.exception,
      values: next.exception.values.map((item) => ({
        ...item,
        ...(typeof item.value === "string" ? { value: redactString(item.value) } : {}),
      })),
    };
  }

  if (next.request) {
    const filteredHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(next.request.headers ?? {})) {
      if (ALLOWED_REQUEST_HEADERS.has(k.toLowerCase())) {
        filteredHeaders[k] = redactString(v);
      }
    }

    next.request = {
      ...(next.request.method ? { method: next.request.method } : {}),
      ...(next.request.url ? { url: sanitizeUrlWithoutQuery(next.request.url) } : {}),
      headers: filteredHeaders,
    };
  }

  if (next.extra) {
    next.extra = redactValue(next.extra) as Record<string, unknown>;
  }

  if (next.user) {
    next.user = next.user.id ? { id: String(next.user.id) } : {};
  }

  return next as T;
}

function isStorageOrSignedUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl, "https://placeholder.local");
    return (
      parsed.hostname.includes("supabase.co") ||
      parsed.pathname.includes("/storage/v1/") ||
      parsed.search.includes("token=") ||
      parsed.search.includes("X-Amz-")
    );
  } catch {
    return true;
  }
}

export function scrubSentryBreadcrumb<T extends SentryLikeBreadcrumb>(breadcrumb: T): T {
  const next: SentryLikeBreadcrumb = { ...breadcrumb };

  if (typeof next.message === "string") {
    next.message = redactString(next.message);
  }

  if (next.data) {
    const scrubbedData = { ...next.data };
    if (typeof scrubbedData.url === "string") {
      if (isStorageOrSignedUrl(scrubbedData.url)) {
        delete scrubbedData.url;
      } else {
        scrubbedData.url = sanitizeUrlWithoutQuery(scrubbedData.url);
      }
    }
    const rest = { ...scrubbedData };
    delete rest.url;
    const redactedRest = redactValue(rest) as Record<string, unknown>;
    next.data =
      typeof scrubbedData.url === "string"
        ? { ...redactedRest, url: scrubbedData.url }
        : redactedRest;
  }

  return next as T;
}
