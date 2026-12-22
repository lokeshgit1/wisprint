import "server-only";
import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { sanitizeRedirectPath } from "@/lib/auth/safeRedirect";
import { AppError } from "@/lib/domain/errors";
import { getAuthContext } from "@/server/auth/authContext";

const CLERK_TRANSIENT_QUERY_KEYS = [
  "__clerk_handshake",
  "__clerk_status",
  "__clerk_ticket",
  "__clerk_created_session",
  "__clerk_modal_state",
] as const;

export type AuthEntrySearchParams = Record<string, string | string[] | undefined>;

function firstQueryValue(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value[0];
  }
  return undefined;
}

function hasTransientClerkParams(searchParams?: AuthEntrySearchParams): boolean {
  if (!searchParams) {
    return false;
  }
  return CLERK_TRANSIENT_QUERY_KEYS.some((key) => {
    const val = firstQueryValue(searchParams[key]);
    return typeof val === "string" && val.trim().length > 0;
  });
}

function resolveRequestOrigin(hdrs: Headers): string | null {
  const forwardedHost = hdrs.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || hdrs.get("host")?.split(",")[0]?.trim();
  if (!host) {
    return null;
  }
  const forwardedProto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]")
        ? "http"
        : "https";
  return `${proto}://${host}`;
}

function isDashboardPath(path: string): boolean {
  return (
    path === "/dashboard" ||
    path.startsWith("/dashboard/") ||
    path.startsWith("/dashboard?") ||
    path.startsWith("/dashboard#")
  );
}

/**
 * Redirects already-authenticated users away from root `/sign-in` and `/sign-up`
 * directly to `/dashboard` (or `/onboarding` when no store exists), while letting
 * Clerk handle callback/verification sub-routes and transient handshake params.
 */
export async function redirectIfAuthenticatedOnAuthEntry(params: {
  catchAllSegments?: string[];
  searchParams?: AuthEntrySearchParams;
}): Promise<void> {
  if (params.catchAllSegments && params.catchAllSegments.length > 0) {
    return;
  }
  if (hasTransientClerkParams(params.searchParams)) {
    return;
  }

  const { userId } = await auth();
  if (!userId) {
    return;
  }

  let hasActiveStore = false;
  try {
    await getAuthContext();
    hasActiveStore = true;
  } catch (err) {
    if (err instanceof AppError) {
      if (err.code === "UNAUTHENTICATED") {
        return;
      }
      if (err.code !== "NO_ACTIVE_MEMBERSHIP") {
        throw err;
      }
    } else {
      throw err;
    }
  }

  if (!hasActiveStore) {
    redirect("/onboarding");
  }

  const hdrs = await headers();
  const requestOrigin = resolveRequestOrigin(hdrs);
  const rawRedirectUrl = firstQueryValue(params.searchParams?.redirect_url);
  const safeTarget = sanitizeRedirectPath(rawRedirectUrl, requestOrigin);

  redirect(safeTarget && isDashboardPath(safeTarget) ? safeTarget : "/dashboard");
}
