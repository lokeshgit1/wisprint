const AUTH_ENTRY_PREFIXES = ["/sign-in", "/sign-up"] as const;

function hasUnsafeCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return value.includes("\\");
}

function isAuthEntryPathname(pathname: string): boolean {
  return AUTH_ENTRY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Validates and normalizes an auth redirect target into a safe relative path,
 * blocking open redirects, unsafe schemes, control characters, and auth self-loops.
 */
export function sanitizeRedirectPath(
  rawUrl: string | null | undefined,
  requestOrigin?: string | null,
): string | null {
  if (typeof rawUrl !== "string") {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || hasUnsafeCharacters(trimmed)) {
    return null;
  }

  let parsed: URL;
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) {
      return null;
    }
    try {
      parsed = new URL(trimmed, "https://app.local");
    } catch {
      return null;
    }
    if (parsed.origin !== "https://app.local") {
      return null;
    }
  } else {
    if (!requestOrigin) {
      return null;
    }
    let allowedOrigin: URL;
    try {
      allowedOrigin = new URL(requestOrigin);
      parsed = new URL(trimmed);
    } catch {
      return null;
    }
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      parsed.origin !== allowedOrigin.origin
    ) {
      return null;
    }
  }

  if (isAuthEntryPathname(parsed.pathname)) {
    return null;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
