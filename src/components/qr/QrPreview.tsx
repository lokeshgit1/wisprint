"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Box,
  Check,
  Copy,
  Download,
  Printer,
  QrCode,
  ScanLine,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useSpringPair } from "@/components/dashboard/DashboardMotionPrimitives";
import { QrSvgMarkup } from "@/components/qr/QrSvgMarkup";
import { messages } from "@/lib/copy/messages.en";

export function QrPreview({
  storeName,
  qrUrl,
  svg,
  isTestEnv,
  showPoster,
  isWelcome,
}: {
  storeName: string;
  qrUrl: string;
  svg: string;
  isTestEnv: boolean;
  showPoster: boolean;
  isWelcome: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [viewMode, setViewMode] = useState<"3d" | "flat">("3d");
  const [scanSweep, setScanSweep] = useState(false);

  const spring = useSpringPair(4, -7, { stiffness: 140, damping: 18 });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      toast.success(messages.qr.copied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy failed. Select and copy the link manually.");
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (viewMode !== "3d") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    spring.setTarget(-ny * 18, nx * 22);
  };

  const resetStandeeTilt = () => {
    spring.setTarget(4, -7);
  };

  const glareX = Math.round(50 + spring.y * 1.9);
  const glareY = Math.round(45 - spring.x * 2.1);

  return (
    <div className="space-y-6">
      {isTestEnv ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-sm font-medium text-amber-950"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{messages.qr.testBanner}</span>
        </div>
      ) : null}

      {isWelcome ? (
        <section className="qx-dash-card qx-dash-crop rounded-2xl border-blue-200/80 bg-blue-50/30 p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            <h2 className="qx-dash-display text-lg font-semibold text-[#111318]">
              {messages.welcome.title}
            </h2>
          </div>
          <ol className="mt-4 space-y-2.5 text-sm">
            {messages.welcome.steps.map((step, index) => (
              <li key={step} className="flex items-center gap-3">
                <input
                  id={`welcome-step-${index}`}
                  type="checkbox"
                  checked={Boolean(checkedSteps[index])}
                  onChange={(e) =>
                    setCheckedSteps((prev) => ({ ...prev, [index]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-[rgba(17,19,24,0.25)] accent-[#2563EB]"
                />
                <label
                  htmlFor={`welcome-step-${index}`}
                  className={`cursor-pointer font-medium transition-colors ${
                    checkedSteps[index] ? "text-[#666d7d] line-through" : "text-[#111318]"
                  }`}
                >
                  {index + 1}. {step}
                </label>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-[#4b5262]">{messages.welcome.testOrder}</p>
        </section>
      ) : null}

      {/* Interactive 3D Standee Showcase + Action Panel */}
      <section className="qx-dash-card overflow-hidden rounded-2xl">
        <div className="grid lg:grid-cols-12">
          {/* Interactive 3D Counter Stage */}
          <div
            onPointerMove={handleStagePointerMove}
            onPointerLeave={resetStandeeTilt}
            className="relative flex min-h-[380px] flex-col justify-between overflow-hidden border-b border-[rgba(17,19,24,0.08)] bg-[#ebe8df] p-5 lg:col-span-6 lg:border-r lg:border-b-0"
          >
            {/* Sunlit studio counter backdrop behind frosted studio veil */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/home/shop-counter-photo.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-35 blur-[2px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#f7f6f2]/85 via-[#f7f6f2]/65 to-[#eceae2]/90"
            />

            {/* Top View Mode & Scan Controls */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="QR preview view mode"
                className="inline-flex rounded-full border border-[rgba(17,19,24,0.1)] bg-white/85 p-0.5 backdrop-blur-xs"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === "3d"}
                  onClick={() => setViewMode("3d")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    viewMode === "3d"
                      ? "bg-[#111318] text-white"
                      : "text-[#4b5262] hover:text-[#111318]"
                  }`}
                >
                  <Box className="h-3 w-3" aria-hidden="true" />
                  <span>3D Standee</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "flat"}
                  onClick={() => setViewMode("flat")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    viewMode === "flat"
                      ? "bg-[#111318] text-white"
                      : "text-[#4b5262] hover:text-[#111318]"
                  }`}
                >
                  <QrCode className="h-3 w-3" aria-hidden="true" />
                  <span>Flat QR</span>
                </button>
              </div>

              <button
                type="button"
                aria-pressed={scanSweep}
                onClick={() => setScanSweep((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  scanSweep
                    ? "border-[#2563EB] bg-[#2563EB] text-white shadow-xs"
                    : "border-[rgba(17,19,24,0.12)] bg-white/85 text-[#111318] hover:bg-white"
                }`}
              >
                <ScanLine className="h-3 w-3" aria-hidden="true" />
                <span>{scanSweep ? "Scanning…" : "Test scan beam"}</span>
              </button>
            </div>

            {/* Standee 3D / Flat Object */}
            <div className="relative z-10 my-6 flex flex-1 items-center justify-center">
              {viewMode === "3d" ? (
                <div
                  className="qx-standee-preserve-3d relative select-none"
                  style={{ perspective: "1100px" }}
                >
                  <div
                    className="qx-standee-preserve-3d relative"
                    style={{
                      transform: `rotateX(${spring.x}deg) rotateY(${spring.y}deg)`,
                    }}
                  >
                    {/* Acrylic thickness slab edge */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1.5 rounded-[24px] border border-white/80 bg-gradient-to-br from-white/50 via-[#cbd5e1]/30 to-[#94a3b8]/25 shadow-2xl"
                      style={{ transform: "translateZ(-12px)" }}
                    />

                    {/* Main Frosted Acrylic Front Block */}
                    <div className="relative w-[240px] overflow-hidden rounded-[20px] border border-white/95 bg-white/92 p-4 shadow-[0_24px_44px_-16px_rgba(10,13,18,0.34)] backdrop-blur-md">
                      {/* Dynamic pointer glare */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-45"
                        style={{
                          background: `radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.95), transparent 55%)`,
                        }}
                      />

                      <div className="relative flex items-center justify-between text-[10px] font-semibold tracking-[0.14em] text-[#4b5262] uppercase">
                        <span className="qx-dash-mono">Scan to Print</span>
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                      </div>

                      <div className="relative mt-2.5 overflow-hidden rounded-xl border border-[rgba(17,19,24,0.08)] bg-white p-2.5">
                        <QrSvgMarkup
                          svg={svg}
                          className="h-44 w-44 [&>svg]:h-full [&>svg]:w-full"
                        />
                        {scanSweep ? (
                          <div
                            aria-hidden="true"
                            className="qx-dash-laser-sweep pointer-events-none absolute top-0 right-2 left-2 h-0.5 bg-[#2563EB] shadow-[0_0_12px_2px_rgba(37,99,235,0.7)]"
                          />
                        ) : null}
                      </div>

                      <div className="relative mt-3 flex items-center justify-between gap-2 border-t border-[rgba(17,19,24,0.08)] pt-2.5">
                        <span className="qx-dash-display truncate text-xs font-bold text-[#111318]">
                          {storeName}
                        </span>
                        <span className="qx-dash-mono shrink-0 text-[10px] font-medium text-[#666d7d]">
                          NO APP
                        </span>
                      </div>
                    </div>

                    {/* Brushed Obsidian Acrylic Desk Base */}
                    <div
                      aria-hidden="true"
                      className="mx-auto mt-1 h-4 w-[210px] rounded-b-xl border-x border-b border-white/15 bg-gradient-to-b from-[#1e2533] to-[#0a0d12] shadow-lg"
                      style={{ transform: "translateZ(-6px) rotateX(68deg)" }}
                    />
                  </div>
                </div>
              ) : (
                <div className="qx-dash-crop relative rounded-2xl border border-[rgba(17,19,24,0.12)] bg-white p-5 shadow-md">
                  <QrSvgMarkup svg={svg} className="h-52 w-52 [&>svg]:h-full [&>svg]:w-full" />
                  {scanSweep ? (
                    <div
                      aria-hidden="true"
                      className="qx-dash-laser-sweep pointer-events-none absolute top-3 right-4 left-4 h-0.5 bg-[#2563EB] shadow-[0_0_12px_2px_rgba(37,99,235,0.7)]"
                    />
                  ) : null}
                </div>
              )}
            </div>

            <p className="qx-dash-mono relative z-10 text-center text-[11px] text-[#4b5262]">
              {viewMode === "3d"
                ? "Move pointer across the standee to inspect counter glare"
                : "High-contrast quiet zone ready for crisp thermal or laser printing"}
            </p>
          </div>

          {/* Right Action & Distribution Dock */}
          <div className="flex flex-col justify-between p-6 lg:col-span-6 lg:p-8">
            <div className="space-y-5">
              <div>
                <p className="qx-dash-mono text-[11px] font-medium tracking-[0.14em] text-[#666d7d] uppercase">
                  Active Store Endpoint
                </p>
                <h2 className="qx-dash-display mt-1.5 text-2xl font-bold tracking-tight text-[#111318]">
                  {storeName}
                </h2>
                <p className="mt-1 text-sm text-[#4b5262]">{messages.qr.instruction}</p>
              </div>

              <div>
                <label
                  htmlFor="store-upload-link"
                  className="qx-dash-mono text-[11px] font-medium tracking-[0.08em] text-[#666d7d] uppercase"
                >
                  Customer Upload Link
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    id="store-upload-link"
                    type="text"
                    readOnly
                    value={qrUrl}
                    aria-label="Store upload link"
                    onFocus={(e) => e.currentTarget.select()}
                    className="qx-dash-mono h-11 min-w-0 flex-1 rounded-xl border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] px-3.5 text-xs text-[#111318] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[rgba(17,19,24,0.12)] bg-white px-4 text-xs font-semibold text-[#111318] shadow-xs transition-colors hover:bg-[#f2f0e9]"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{copied ? "Copied" : messages.qr.copy}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href="/api/dashboard/qr.png?size=2048&download=1"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#2563EB] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1d4ed8]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{messages.qr.download}</span>
                </a>

                {showPoster ? (
                  <Link
                    href="/dashboard/qr/poster?size=a4"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-[rgba(17,19,24,0.14)] bg-white px-5 text-sm font-semibold text-[#111318] transition-colors hover:bg-[#f2f0e9]"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>{messages.qr.poster}</span>
                  </Link>
                ) : null}
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] px-4 py-3">
              <p className="text-xs leading-relaxed text-[#4b5262]">{messages.qr.stable}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Counter Verification Cards */}
      <section className="qx-dash-card rounded-2xl p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="qx-dash-display text-base font-semibold text-[#111318]">Test your QR</h3>
          <span className="qx-dash-mono text-[11px] text-[#666d7d] uppercase">3-step check</span>
        </div>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            "Scan it with your phone camera.",
            "Check that your store name appears.",
            "Send a test file, then cancel the test order.",
          ].map((stepText, idx) => (
            <li
              key={stepText}
              className="flex items-start gap-3 rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-4"
            >
              <span className="qx-dash-mono flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111318] text-xs font-semibold text-white">
                0{idx + 1}
              </span>
              <span className="text-sm leading-snug text-[#4b5262]">{stepText}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
