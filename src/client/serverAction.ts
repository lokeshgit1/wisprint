import { ApiError } from "@/client/apiFetch";
import { CLERK_PROVIDER_ROUTES } from "@/lib/auth/clerkRoutes";
import { getErrorMessage } from "@/lib/copy/messages.en";
import type { ActionResult } from "@/lib/domain/actionResult";

const REDIRECT_ERROR_CODE = "NEXT_REDIRECT";

export function isNextRedirectError(error: unknown): boolean {
  if (
    typeof error !== "object" ||
    error === null ||
    !("digest" in error) ||
    typeof error.digest !== "string"
  ) {
    return false;
  }
  const parts = error.digest.split(";");
  const [code, type] = parts;
  const statusCode = Number(parts.at(-2));
  return (
    code === REDIRECT_ERROR_CODE &&
    (type === "replace" || type === "push") &&
    parts.length >= 5 &&
    Number.isFinite(statusCode)
  );
}

export function buildSignInRedirectUrl(): string {
  if (typeof window === "undefined") {
    return CLERK_PROVIDER_ROUTES.signInUrl;
  }
  const currentPath = `${window.location.pathname}${window.location.search}`;
  return `${CLERK_PROVIDER_ROUTES.signInUrl}?redirect_url=${encodeURIComponent(currentPath)}`;
}

function classifyServerActionFailure(err: unknown): {
  ok: false;
  error: { code: string; message: string };
} {
  if (err instanceof Error) {
    if (err.message === "UNAUTHENTICATED") {
      return {
        ok: false,
        error: { code: "UNAUTHENTICATED", message: getErrorMessage("UNAUTHENTICATED") },
      };
    }
    if (err.message === "FORBIDDEN") {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: getErrorMessage("FORBIDDEN") },
      };
    }
    if (err.name === "UnrecognizedActionError") {
      return {
        ok: false,
        error: {
          code: "STALE_CLIENT",
          message: "The app was just updated. Please reload the page and try again.",
        },
      };
    }
  }

  const isOffline =
    (typeof navigator !== "undefined" && navigator.onLine === false) || err instanceof TypeError;

  if (isOffline) {
    return {
      ok: false,
      error: { code: "NETWORK_ERROR", message: getErrorMessage("NETWORK_ERROR") },
    };
  }

  return {
    ok: false,
    error: { code: "INTERNAL", message: getErrorMessage("INTERNAL") },
  };
}

export type ServerActionOptions = {
  refreshSession?: () => Promise<unknown>;
  onUnauthenticated?: () => void;
};

/**
 * Executes a Server Action safely on the client: preserves Next.js redirect()
 * control flow, refreshes stale Clerk session tokens once on 401/UNAUTHENTICATED,
 * and converts transport/non-RSC errors into structured ActionResult failures
 * instead of crashing the React error boundary.
 */
export async function runServerAction<T>(
  invoke: () => Promise<ActionResult<T>>,
  options: ServerActionOptions = {},
): Promise<ActionResult<T>> {
  const { refreshSession, onUnauthenticated } = options;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await invoke();
      if (result && !result.ok && result.error.code === "UNAUTHENTICATED") {
        if (attempt === 0 && refreshSession) {
          await refreshSession().catch(() => null);
          continue;
        }
        onUnauthenticated?.();
      }
      return result;
    } catch (err) {
      if (isNextRedirectError(err)) {
        throw err;
      }
      const failure = classifyServerActionFailure(err);
      if (failure.error.code === "UNAUTHENTICATED") {
        if (attempt === 0 && refreshSession) {
          await refreshSession().catch(() => null);
          continue;
        }
        onUnauthenticated?.();
      }
      return failure;
    }
  }

  return {
    ok: false,
    error: { code: "UNAUTHENTICATED", message: getErrorMessage("UNAUTHENTICATED") },
  };
}

/**
 * Runs an authenticated apiFetch call and retries once after refreshing the
 * Clerk session token if the first attempt fails with 401 UNAUTHENTICATED.
 */
export async function runWithSessionRetry<T>(
  request: () => Promise<T>,
  options: ServerActionOptions = {},
): Promise<T> {
  const { refreshSession, onUnauthenticated } = options;

  try {
    return await request();
  } catch (err) {
    if (err instanceof ApiError && err.code === "UNAUTHENTICATED") {
      if (refreshSession) {
        await refreshSession().catch(() => null);
        try {
          return await request();
        } catch (retryErr) {
          if (retryErr instanceof ApiError && retryErr.code === "UNAUTHENTICATED") {
            onUnauthenticated?.();
          }
          throw retryErr;
        }
      }
      onUnauthenticated?.();
    }
    throw err;
  }
}
