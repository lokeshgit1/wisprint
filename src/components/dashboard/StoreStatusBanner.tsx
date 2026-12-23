"use client";

import { useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { AlertTriangle, PauseCircle } from "lucide-react";
import { toast } from "sonner";
import { buildSignInRedirectUrl, runServerAction } from "@/client/serverAction";
import { messages } from "@/lib/copy/messages.en";
import type { StoreRole, StoreStatus } from "@/lib/domain/permissions";
import { setStoreAvailabilityAction } from "@/server/actions/stores";

export function StoreStatusBanner({ status, role }: { status: StoreStatus; role: StoreRole }) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [isPending, startTransition] = useTransition();

  if (status === "active") {
    return null;
  }

  if (status === "suspended") {
    return (
      <div
        role="alert"
        className="border-b border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 sm:px-6 lg:px-8"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{messages.availability.suspendedBanner}</span>
        </div>
      </div>
    );
  }

  const handleResume = () => {
    startTransition(async () => {
      const result = await runServerAction(() => setStoreAvailabilityAction({ status: "active" }), {
        refreshSession: () => getToken({ skipCache: true }),
        onUnauthenticated: () => router.replace(buildSignInRedirectUrl()),
      });
      if (result.ok) {
        toast.success("Uploads resumed");
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  };

  return (
    <div
      role="status"
      className="border-b border-amber-300/70 bg-amber-50/95 px-4 py-2.5 text-sm font-medium text-amber-950 sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2">
          <PauseCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{messages.availability.pausedBanner}</span>
        </span>
        {role === "owner" ? (
          <button
            type="button"
            onClick={handleResume}
            disabled={isPending}
            className="rounded-full bg-amber-900 px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-amber-950 disabled:opacity-60"
          >
            {isPending ? "Resuming..." : messages.availability.resume}
          </button>
        ) : null}
      </div>
    </div>
  );
}
