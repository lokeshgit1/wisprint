import "server-only";
import { redirect } from "next/navigation";
import { CLERK_PROVIDER_ROUTES } from "@/lib/auth/clerkRoutes";
import { AppError } from "@/lib/domain/errors";
import { getAuthContext, type AuthContext } from "@/server/auth/authContext";

/**
 * Resolves the active store context for dashboard Server Components.
 * Safe to call concurrently from layouts and child pages via React.cache
 * without letting expected auth/onboarding redirects hit Next.js onRequestError.
 */
export async function requireDashboardAuth(): Promise<AuthContext> {
  try {
    return await getAuthContext();
  } catch (err) {
    if (err instanceof AppError) {
      if (err.code === "UNAUTHENTICATED") {
        redirect(CLERK_PROVIDER_ROUTES.signInUrl);
      }
      if (err.code === "NO_ACTIVE_MEMBERSHIP") {
        redirect("/onboarding");
      }
    }
    throw err;
  }
}
