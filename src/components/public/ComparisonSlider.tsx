"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  CheckCircle2,
  CircleDot,
  FileText,
  Image as ImageIcon,
  MessageSquareWarning,
  MoveHorizontal,
  Printer,
  Trash2,
} from "lucide-react";

export function ComparisonSlider() {
  const [percent, setPercent] = useState(52);
  const [isDragging, setIsDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const next = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.min(92, Math.max(8, Math.round(next))));
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPercent((p) => Math.max(8, p - 6));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPercent((p) => Math.min(92, p + 6));
    } else if (e.key === "Home") {
      e.preventDefault();
      setPercent(8);
    } else if (e.key === "End") {
      e.preventDefault();
      setPercent(92);
    }
  };

  return (
    <div className="space-y-5">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Comparison view presets"
        >
          {[
            { label: "WhatsApp clutter", value: 86 },
            { label: "50 / 50 split", value: 50 },
            { label: "QR Xerox counter", value: 14 },
          ].map((preset) => {
            const active = Math.abs(percent - preset.value) <= 6;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => setPercent(preset.value)}
                className={`h-9 cursor-pointer rounded-lg border px-3.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:outline-none active:scale-[0.97] ${
                  active
                    ? "border-[#111318] bg-[#111318] text-white"
                    : "border-[#111318]/12 bg-white text-[#4C525E] hover:border-[#111318]/25 hover:text-[#111318]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <p className="text-[13px] text-[#636975]">Drag slider or use arrow keys to compare</p>
      </div>

      {/* Interactive clip-path stage */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Compare WhatsApp workflow on the left with QR Xerox counter queue on the right"
        aria-valuemin={8}
        aria-valuemax={92}
        aria-valuenow={percent}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className="relative h-[460px] w-full cursor-ew-resize overflow-hidden rounded-2xl border border-[#111318]/12 bg-white shadow-[0_12px_36px_-16px_rgba(17,19,24,0.14)] select-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F6F2] focus-visible:outline-none sm:h-[400px]"
      >
        {/* UNDERLAY (Right side): Clean QR Xerox Counter Queue */}
        <div className="absolute inset-0 flex flex-col justify-between bg-white p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-end gap-2 border-b border-[#111318]/8 pb-4 sm:justify-between">
            <div className="hidden items-center gap-2.5 sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8] text-xs font-semibold text-white">
                QX
              </span>
              <div>
                <p className="text-[14px] font-semibold text-[#111318]">QR Xerox Counter</p>
                <p className="text-[12px] text-[#636975]">Structured print queue</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[12px] font-medium text-[#166534]">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Ready to print
            </span>
          </div>

          <div className="my-auto grid gap-3 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1D4ED8]/20 bg-[#DBEAFE]/30 px-4 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="qx-mono text-[13px] font-medium text-[#111318]">XR-7K4P2M</span>
                  <span className="text-[13px] font-semibold text-[#111318]">Priya Nair</span>
                </div>
                <p className="mt-1 text-[12px] text-[#4C525E]">
                  2 copies · Double-sided · Black &amp; white
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[12px] font-medium text-[#111318] shadow-xs">
                  <FileText className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  Project.pdf +1
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[12px] font-medium text-[#1E40AF]">
                  <CircleDot className="h-3 w-3" aria-hidden="true" />
                  New
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#111318]/8 bg-[#F9F8F5] px-4 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="qx-mono text-[13px] font-medium text-[#111318]">XR-4M9R2C</span>
                  <span className="text-[13px] font-medium text-[#111318]">Arjun Mehta</span>
                </div>
                <p className="mt-1 text-[12px] text-[#4C525E]">+91 98201 77412 · 840 KB</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[12px] font-medium text-[#92400E]">
                <Printer className="h-3 w-3" aria-hidden="true" />
                Printing
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#111318]/8 pt-4 text-[12px] text-[#4C525E] sm:justify-between">
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <Trash2 className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
              Files delete automatically after printing
            </span>
            <span className="qx-mono text-[#636975]">Auto-delete 72h</span>
          </div>
        </div>

        {/* OVERLAY (Left side clipped by inset): WhatsApp Clutter */}
        <div
          aria-hidden="true"
          className="absolute inset-0 flex flex-col justify-between bg-[#ECE7DD] p-5 sm:p-8"
          style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#111318]/10 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3D444E] text-xs font-medium text-white">
                WA
              </span>
              <div>
                <p className="text-[14px] font-semibold text-[#111318]">Shop WhatsApp</p>
                <p className="text-[12px] text-[#4C525E]">48 unsaved numbers today</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEE2E2] px-3 py-1 text-[12px] font-medium text-[#991B1B]">
              <MessageSquareWarning className="h-3.5 w-3.5" strokeWidth={1.75} />
              Mixed personal chats
            </span>
          </div>

          <div className="my-auto grid gap-2.5 py-4">
            <div className="max-w-[380px] rounded-xl rounded-tl-xs border border-[#111318]/8 bg-white px-4 py-2.5 shadow-xs">
              <p className="qx-mono text-[11px] font-medium text-[#636975]">
                +91 98765 43210 (Unsaved)
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[#111318]">
                <ImageIcon className="h-3.5 w-3.5 text-[#636975]" />
                IMG_8421.jpg · compressed photo
              </p>
              <p className="mt-0.5 text-[12px] text-[#4C525E]">
                &ldquo;bhai print 2 copy fast wait kar rha hu&rdquo;
              </p>
            </div>

            <div className="max-w-[380px] rounded-xl rounded-tl-xs border border-[#111318]/8 bg-white px-4 py-2.5 shadow-xs">
              <p className="qx-mono text-[11px] font-medium text-[#636975]">
                +91 98201 77412 (Unsaved)
              </p>
              <p className="mt-1 text-[13px] text-[#111318]">
                Forwarded 4 separate PDFs across 6 messages
              </p>
              <p className="mt-0.5 text-[12px] text-[#991B1B]">
                Which file goes with which customer at pickup?
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#111318]/10 pt-4 text-[12px] text-[#4C525E]">
            <span>Files stay cached in phone gallery &amp; chat history</span>
            <span className="qx-mono">Manual cleanup needed</span>
          </div>
        </div>

        {/* Vertical divider handle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-[#1D4ED8]"
          style={{ left: `${percent}%`, transform: "translateX(-50%)" }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#1D4ED8]/25 bg-white text-[#1D4ED8] shadow-[0_6px_18px_rgba(17,19,24,0.22)]">
            <MoveHorizontal className="h-4 w-4" strokeWidth={2} />
          </div>
        </div>
      </div>
    </div>
  );
}
