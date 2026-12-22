import { SignIn } from "@clerk/nextjs";
import { CLERK_AUTH_APPEARANCE } from "@/components/auth/clerkAppearance";
import { CLERK_PROVIDER_ROUTES } from "@/lib/auth/clerkRoutes";
import {
  type AuthEntrySearchParams,
  redirectIfAuthenticatedOnAuthEntry,
} from "@/server/auth/authEntryRedirect";

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{ "sign-in"?: string[] }>;
  searchParams: Promise<AuthEntrySearchParams>;
}) {
  const [{ "sign-in": segments }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  await redirectIfAuthenticatedOnAuthEntry({
    catchAllSegments: segments,
    searchParams: resolvedSearchParams,
  });

  return (
    <main className="flex flex-col items-center">
      <SignIn
        signUpUrl={CLERK_PROVIDER_ROUTES.signUpUrl}
        fallbackRedirectUrl={CLERK_PROVIDER_ROUTES.signInFallbackRedirectUrl}
        signUpFallbackRedirectUrl={CLERK_PROVIDER_ROUTES.signUpFallbackRedirectUrl}
        appearance={CLERK_AUTH_APPEARANCE}
      />
    </main>
  );
}
