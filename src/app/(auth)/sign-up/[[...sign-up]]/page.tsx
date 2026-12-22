import { SignUp } from "@clerk/nextjs";
import { CLERK_AUTH_APPEARANCE } from "@/components/auth/clerkAppearance";
import { CLERK_PROVIDER_ROUTES } from "@/lib/auth/clerkRoutes";
import {
  type AuthEntrySearchParams,
  redirectIfAuthenticatedOnAuthEntry,
} from "@/server/auth/authEntryRedirect";

export default async function SignUpPage({
  params,
  searchParams,
}: {
  params: Promise<{ "sign-up"?: string[] }>;
  searchParams: Promise<AuthEntrySearchParams>;
}) {
  const [{ "sign-up": segments }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  await redirectIfAuthenticatedOnAuthEntry({
    catchAllSegments: segments,
    searchParams: resolvedSearchParams,
  });

  return (
    <main className="flex flex-col items-center">
      <SignUp
        signInUrl={CLERK_PROVIDER_ROUTES.signInUrl}
        fallbackRedirectUrl={CLERK_PROVIDER_ROUTES.signUpFallbackRedirectUrl}
        signInFallbackRedirectUrl={CLERK_PROVIDER_ROUTES.signInFallbackRedirectUrl}
        appearance={CLERK_AUTH_APPEARANCE}
      />
    </main>
  );
}
