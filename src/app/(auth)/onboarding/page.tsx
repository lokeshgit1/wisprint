import { SignOutButton } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { CLERK_PROVIDER_ROUTES } from "@/lib/auth/clerkRoutes";
import { messages } from "@/lib/copy/messages.en";
import { AppError } from "@/lib/domain/errors";
import { OnboardingForm } from "@/components/dashboard/OnboardingForm";
import { getAuthContext } from "@/server/auth/authContext";

export default async function OnboardingPage() {
  try {
    await getAuthContext();
    redirect("/dashboard");
  } catch (err) {
    if (err instanceof AppError && err.code === "UNAUTHENTICATED") {
      redirect("/sign-in");
    }
    if (!(err instanceof AppError && err.code === "NO_ACTIVE_MEMBERSHIP")) {
      throw err;
    }
  }

  return (
    <main className="rounded-2xl border border-[rgba(17,19,24,0.1)] bg-white p-6 shadow-[0_18px_40px_-18px_rgba(10,13,18,0.14)] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(17,19,24,0.08)] pb-4">
        <div>
          <p className="qx-auth-mono text-[11px] font-medium tracking-[0.14em] text-[#666d7d] uppercase">
            Counter Setup
          </p>
          <h1 className="qx-auth-display qx-auth-line-rise mt-1 text-2xl font-bold tracking-tight text-[#111318]">
            {messages.onboarding.title}
          </h1>
        </div>
        <span className="qx-auth-mono rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#1d4ed8]">
          Step 1 of 1
        </span>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[#4b5262]">{messages.onboarding.sub}</p>
      <OnboardingForm />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(17,19,24,0.08)] pt-4 text-xs text-[#666d7d]">
        <span>Signed in with the wrong account?</span>
        <SignOutButton redirectUrl={CLERK_PROVIDER_ROUTES.signInUrl}>
          <button
            type="button"
            className="cursor-pointer font-semibold text-[#2563EB] transition-colors hover:text-[#1d4ed8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            Switch account
          </button>
        </SignOutButton>
      </div>
    </main>
  );
}
