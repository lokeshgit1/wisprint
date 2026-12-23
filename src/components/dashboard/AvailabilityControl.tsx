"use client";

import { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { PauseCircle, PlayCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { buildSignInRedirectUrl, runServerAction } from "@/client/serverAction";
import { messages } from "@/lib/copy/messages.en";
import type { StoreStatus } from "@/lib/domain/permissions";
import { setStoreAvailabilityAction } from "@/server/actions/stores";

export function AvailabilityControl({
  initialStatus,
  canEdit,
}: {
  initialStatus: StoreStatus;
  canEdit: boolean;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [confirmPause, setConfirmPause] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isSuspended = initialStatus === "suspended";
  const isPaused = initialStatus === "paused";

  const applyStatus = (nextStatus: "active" | "paused") => {
    startTransition(async () => {
      const result = await runServerAction(
        () => setStoreAvailabilityAction({ status: nextStatus }),
        {
          refreshSession: () => getToken({ skipCache: true }),
          onUnauthenticated: () => router.replace(buildSignInRedirectUrl()),
        },
      );
      if (result.ok) {
        setConfirmPause(false);
        toast.success(nextStatus === "paused" ? "Uploads paused" : "Uploads resumed");
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  };

  return (
    <div className="qx-dash-card rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              isSuspended
                ? "border-red-200 bg-red-50 text-red-600"
                : isPaused
                  ? "border-amber-200 bg-amber-50 text-amber-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="qx-dash-display text-base font-semibold text-[#111318]">Uploads</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isSuspended
                    ? "bg-red-50 text-red-700"
                    : isPaused
                      ? "bg-amber-50 text-amber-800"
                      : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {isSuspended ? "Suspended" : isPaused ? "Paused" : "Live"}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#4b5262]">
              {isSuspended
                ? "Suspended by platform admin."
                : isPaused
                  ? messages.availability.paused
                  : messages.availability.accepting}
            </p>
          </div>
        </div>

        {canEdit && !isSuspended ? (
          isPaused ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => applyStatus("active")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1d4ed8] disabled:opacity-60"
            >
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isPending ? "Resuming..." : messages.availability.resume}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmPause(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.14)] bg-white px-4 py-2 text-xs font-semibold text-[#111318] shadow-xs transition-colors hover:bg-[#f2f0e9]"
            >
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause uploads</span>
            </button>
          )
        ) : null}
      </div>

      {confirmPause ? (
        <div className="qx-dash-dialog-enter mt-4 rounded-xl border border-amber-300/80 bg-amber-50/90 p-4 text-sm text-amber-950">
          <p>{messages.availability.pauseConfirm}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => applyStatus("paused")}
              className="rounded-full bg-amber-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-950 disabled:opacity-60"
            >
              {isPending ? "Pausing..." : "Confirm pause"}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmPause(false)}
              className="rounded-full border border-amber-900/30 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-amber-950 hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
