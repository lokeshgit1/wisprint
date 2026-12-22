"use client";

import { useState } from "react";
import { Clock, ShieldCheck, Trash2, UploadCloud } from "lucide-react";

type ModeKey = "completed" | "cancelled" | "cap";

export function RetentionTimeline({
  completedHours,
  cancelledHours,
  activeCapDays,
  piiScrubDays,
  maxFiles,
  maxOrderMb,
}: {
  completedHours: number;
  cancelledHours: number;
  activeCapDays: number;
  piiScrubDays: number;
  maxFiles: number;
  maxOrderMb: number;
}) {
  const [mode, setMode] = useState<ModeKey>("completed");

  const MODES: Record<
    ModeKey,
    {
      label: string;
      headline: string;
      sub: string;
      progress: number;
      triggerLabel: string;
      index: number;
    }
  > = {
    completed: {
      label: "Completed",
      headline: `${completedHours}h`,
      sub: "Files deleted automatically after order completion",
      progress: 0.44,
      triggerLabel: "Completed",
      index: 0,
    },
    cancelled: {
      label: "Cancelled",
      headline: `${cancelledHours}h`,
      sub: "Files cleared quickly if a customer cancels",
      progress: 0.16,
      triggerLabel: "Cancelled",
      index: 1,
    },
    cap: {
      label: "Max cap",
      headline: `${activeCapDays}d`,
      sub: "Hard ceiling even if an order stays open",
      progress: 1,
      triggerLabel: "Day 7 cap",
      index: 2,
    },
  };

  const active = MODES[mode];
  const keys: ModeKey[] = ["completed", "cancelled", "cap"];

  return (
    <div className="rounded-2xl border border-[#111318]/10 bg-white p-6 shadow-[0_8px_24px_-14px_rgba(17,19,24,0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[13px] font-medium text-[#4C525E]">
          <Clock className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>Automatic file schedule</span>
        </div>
        <span className="qx-mono text-[11px] text-[#636975]">
          {maxFiles} files / {maxOrderMb} MB max
        </span>
      </div>

      {/* Segmented switcher with sliding thumb */}
      <div
        role="tablist"
        aria-label="Retention schedule view"
        className="relative mt-4 grid grid-cols-3 rounded-[10px] bg-[#ECEAE2] p-1"
      >
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-[7px] bg-white shadow-[0_1px_2px_rgba(17,19,24,0.08)] transition-transform duration-220 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(${active.index * 100}%)` }}
        />
        {keys.map((key) => {
          const isSelected = mode === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setMode(key)}
              className={`relative z-10 h-8 cursor-pointer rounded-[7px] text-[12px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:outline-none ${
                isSelected ? "text-[#111318]" : "text-[#4C525E] hover:text-[#111318]"
              }`}
            >
              {MODES[key].label}
            </button>
          );
        })}
      </div>

      {/* Active figure + description */}
      <div
        key={mode}
        data-testid="retention-active-display"
        className="qx-scene-crossfade mt-5 flex items-baseline justify-between gap-4 border-t border-[#111318]/8 pt-5"
      >
        <span className="qx-mono text-[32px] leading-none font-medium text-[#111318]">
          {active.headline}
        </span>
        <p className="max-w-[240px] text-right text-[12px] leading-snug text-pretty text-[#4C525E]">
          {active.sub}
        </p>
      </div>

      {/* Timeline progress track */}
      <div className="mt-5">
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEAE2]">
          <div
            aria-hidden="true"
            className="h-full w-full origin-left rounded-full bg-[#1D4ED8] transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `scaleX(${active.progress})` }}
          />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] text-[#636975]">
          <span className="inline-flex items-center gap-1">
            <UploadCloud className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            Uploaded
          </span>
          <span className="inline-flex items-center justify-center gap-1 text-center font-medium text-[#111318]">
            <Trash2
              className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            {active.triggerLabel}
          </span>
          <span className="inline-flex items-center justify-end gap-1 text-right">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            {piiScrubDays}d scrub
          </span>
        </div>
      </div>
    </div>
  );
}
