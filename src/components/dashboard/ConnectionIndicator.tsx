"use client";

import { Wifi, WifiOff } from "lucide-react";
import { useDashboardRealtime } from "@/components/dashboard/DashboardRealtimeProvider";

export function ConnectionIndicator() {
  const { status, realtimeEnabled } = useDashboardRealtime();

  if (status === "offline") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50/90 px-3 py-1 text-xs font-semibold text-red-700 shadow-xs"
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
        <span className="hidden sm:inline">
          Offline. Orders will appear when you&apos;re back online
        </span>
        <span className="sm:hidden">Offline</span>
      </div>
    );
  }

  if (status === "reconnecting") {
    const intervalLabel = realtimeEnabled ? "30 s" : "10 s";
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50/90 px-3 py-1 text-xs font-semibold text-amber-900 shadow-xs"
      >
        <span
          className="relative flex h-2 w-2 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <span className="h-2 w-2 rounded-full bg-amber-500" />
        </span>
        <span className="hidden sm:inline">Reconnecting… (checking every {intervalLabel})</span>
        <span className="sm:hidden">Reconnecting…</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 rounded-full border border-[rgba(17,19,24,0.1)] bg-white/90 px-3 py-1 text-xs font-semibold text-[#111318] shadow-xs"
    >
      <span
        className="relative flex h-2 w-2 shrink-0 items-center justify-center"
        aria-hidden="true"
      >
        <span className="qx-dash-live-halo absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <Wifi className="hidden h-3 w-3 text-emerald-700 sm:inline" aria-hidden="true" />
      <span>Live</span>
    </div>
  );
}
