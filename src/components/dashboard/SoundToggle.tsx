"use client";

import { Volume2, VolumeX } from "lucide-react";
import { toggleSoundPreference, useSoundEnabled } from "@/client/soundPlayer";

export function SoundToggle({ variant = "icon" }: { variant?: "icon" | "card" }) {
  const enabled = useSoundEnabled();

  if (variant === "card") {
    return (
      <section className="qx-dash-card flex items-center justify-between gap-4 rounded-2xl p-6">
        <div className="flex items-start gap-3.5">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              enabled
                ? "border-blue-200 bg-blue-50 text-[#2563EB]"
                : "border-[rgba(17,19,24,0.1)] bg-[#f2f0e9] text-[#666d7d]"
            }`}
          >
            {enabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="qx-dash-display text-base font-semibold text-[#111318]">
                New order sound
              </h2>
              {enabled ? (
                <span className="inline-flex h-3 items-end gap-0.5 px-1" aria-hidden="true">
                  <span
                    className="qx-dash-wave-bar h-2 w-0.5 rounded-full bg-[#2563EB]"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    className="qx-dash-wave-bar h-3 w-0.5 rounded-full bg-[#2563EB]"
                    style={{ animationDelay: "180ms" }}
                  />
                  <span
                    className="qx-dash-wave-bar h-1.5 w-0.5 rounded-full bg-[#2563EB]"
                    style={{ animationDelay: "320ms" }}
                  />
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-[#4b5262]">
              Play a short chime on this browser when a new order arrives. Saved per device.
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => toggleSoundPreference()}
          className={`inline-flex shrink-0 items-center gap-2.5 rounded-full border p-1 pr-3 text-xs font-semibold transition-colors ${
            enabled
              ? "border-[#2563EB] bg-[#2563EB] text-white"
              : "border-[rgba(17,19,24,0.14)] bg-[#eceae2] text-[#4b5262] hover:bg-[#e4e1d7]"
          }`}
        >
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full shadow-xs transition-transform duration-150 ${
              enabled ? "bg-white text-[#2563EB]" : "bg-white text-[#666d7d]"
            }`}
          >
            {enabled ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </span>
          <span>{enabled ? "On" : "Off"}</span>
        </button>
      </section>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggleSoundPreference()}
      aria-pressed={enabled}
      aria-label={enabled ? "Notification sound: On" : "Notification sound: Off"}
      title={enabled ? "Notification sound: On" : "Notification sound: Off"}
      className={`inline-flex h-8.5 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium shadow-xs transition-colors ${
        enabled
          ? "border-blue-200 bg-blue-50/90 text-[#1d4ed8] hover:bg-blue-100/80"
          : "border-[rgba(17,19,24,0.1)] bg-white/90 text-[#666d7d] hover:bg-[#f2f0e9] hover:text-[#111318]"
      }`}
    >
      {enabled ? (
        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {enabled ? (
        <span className="hidden h-2.5 items-end gap-0.5 sm:inline-flex" aria-hidden="true">
          <span
            className="qx-dash-wave-bar h-1.5 w-0.5 rounded-full bg-current"
            style={{ animationDelay: "0ms" }}
          />
          <span
            className="qx-dash-wave-bar h-2.5 w-0.5 rounded-full bg-current"
            style={{ animationDelay: "160ms" }}
          />
        </span>
      ) : null}
    </button>
  );
}
