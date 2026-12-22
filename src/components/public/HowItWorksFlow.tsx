"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { Check, Pause, Play, Printer, QrCode, Smartphone } from "lucide-react";

type StepId = 0 | 1 | 2;

const STEPS = [
  {
    id: 0 as StepId,
    label: "Print your QR",
    description: "Download your shop's permanent A4 or A5 poster and stick it at the counter.",
    caption: "Permanent A4 / A5 counter poster",
    Icon: QrCode,
  },
  {
    id: 1 as StepId,
    label: "Customers scan",
    description: "They upload PDFs or photos right from their phone browser, no account or app.",
    caption: "Direct phone upload · PDF, JPG, PNG",
    Icon: Smartphone,
  },
  {
    id: 2 as StepId,
    label: "Files appear",
    description:
      "Open incoming orders on your counter screen and print using your existing printer.",
    caption: "Counter screen queue · Manual printing",
    Icon: Printer,
  },
] as const;

function PrintQrScene() {
  return (
    <div className="qx-scene-crossfade flex h-full w-full items-center justify-center p-6 sm:p-10">
      <svg
        viewBox="0 0 360 230"
        className="h-auto w-full max-w-[360px]"
        role="img"
        aria-label="Illustration of a printed shop QR poster feeding out of a counter printer"
      >
        <rect x="114" y="96" width="132" height="122" rx="10" fill="rgba(17,19,24,0.06)" />
        <rect x="64" y="28" width="232" height="58" rx="12" fill="#111318" />
        <rect x="78" y="40" width="52" height="6" rx="3" fill="rgba(255,255,255,0.22)" />
        <circle cx="272" cy="43" r="4" fill="#4ADE80" />
        <rect x="94" y="72" width="172" height="10" rx="5" fill="#0A0D12" />

        <g className="qx-enter-soft">
          <rect
            x="110"
            y="78"
            width="140"
            height="136"
            rx="10"
            fill="#FFFFFF"
            stroke="rgba(17,19,24,0.14)"
            strokeWidth="1.5"
          />
          <path d="M120 92v-6h6M240 200v6h-6" fill="none" stroke="rgba(17,19,24,0.28)" />
          <text x="180" y="102" textAnchor="middle" fontSize="10" fontWeight="600" fill="#111318">
            Lakshmi Xerox
          </text>
          <rect
            x="144"
            y="114"
            width="72"
            height="72"
            rx="6"
            fill="#F7F6F2"
            stroke="rgba(17,19,24,0.1)"
          />
          <rect
            x="152"
            y="122"
            width="20"
            height="20"
            rx="2"
            fill="none"
            stroke="#111318"
            strokeWidth="3"
          />
          <rect x="158" y="128" width="8" height="8" fill="#111318" />
          <rect
            x="188"
            y="122"
            width="20"
            height="20"
            rx="2"
            fill="none"
            stroke="#111318"
            strokeWidth="3"
          />
          <rect x="194" y="128" width="8" height="8" fill="#111318" />
          <rect
            x="152"
            y="158"
            width="20"
            height="20"
            rx="2"
            fill="none"
            stroke="#111318"
            strokeWidth="3"
          />
          <rect x="158" y="164" width="8" height="8" fill="#111318" />
          <rect x="184" y="154" width="8" height="8" fill="#1D4ED8" />
          <rect x="198" y="154" width="10" height="10" fill="#111318" />
          <rect x="184" y="168" width="10" height="10" fill="#111318" />
          <rect x="200" y="170" width="8" height="8" fill="#111318" />
          <text x="180" y="201" textAnchor="middle" fontSize="8" fill="#636975">
            Scan to send files
          </text>
        </g>

        <rect x="64" y="64" width="232" height="14" rx="4" fill="#111318" />
        <rect x="96" y="76" width="168" height="3" rx="1.5" fill="rgba(255,255,255,0.14)" />
      </svg>
    </div>
  );
}

function PhoneScanScene() {
  return (
    <div className="qx-scene-crossfade relative flex h-full w-full items-center justify-center overflow-hidden bg-[#F7F6F2]">
      {/* Real studio 3D smartphone & acrylic QR standee render */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/home/step-scan-3d.jpg"
        alt="3D studio render of a smartphone scanning a counter QR block with print documents rising upward"
        width={1200}
        height={900}
        className="h-full max-h-[340px] w-full object-cover object-center"
      />
      {/* Live floating upload status chip anchored cleanly at bottom right */}
      <div className="qx-enter-soft absolute right-4 bottom-4 flex items-center gap-2.5 rounded-xl border border-[#111318]/12 bg-white/95 px-3.5 py-2.5 shadow-[0_8px_24px_rgba(17,19,24,0.12)] backdrop-blur-xs">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#DBEAFE] text-[#1D4ED8]">
          <Check className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
        </span>
        <div>
          <p className="text-[12px] font-semibold text-[#111318]">Project.pdf uploaded</p>
          <p className="qx-mono text-[11px] text-[#636975]">2.4 MB · Zero app install</p>
        </div>
      </div>
    </div>
  );
}

function CounterQueueScene() {
  return (
    <div className="qx-scene-crossfade flex h-full w-full items-center justify-center p-6 sm:p-10">
      <svg
        viewBox="0 0 360 230"
        className="h-auto w-full max-w-[360px]"
        role="img"
        aria-label="Illustration of incoming print orders appearing on the counter monitor screen"
      >
        <rect x="34" y="24" width="292" height="162" rx="14" fill="#111318" />
        <rect x="44" y="34" width="272" height="142" rx="8" fill="#FFFFFF" />
        <rect x="162" y="186" width="36" height="18" fill="#2A2D34" />
        <rect x="134" y="202" width="92" height="8" rx="4" fill="#111318" />

        <rect x="44" y="34" width="272" height="28" rx="8" fill="#F8F8F6" />
        <rect x="44" y="54" width="272" height="8" fill="#F8F8F6" />
        <line x1="44" y1="62" x2="316" y2="62" stroke="rgba(17,19,24,0.08)" />
        <text x="58" y="52" fontSize="9.5" fontWeight="600" fill="#111318">
          Counter queue
        </text>
        <rect x="266" y="42" width="38" height="14" rx="7" fill="#DCFCE7" />
        <text x="285" y="52" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#166534">
          Live
        </text>

        <g className="qx-row-arrive">
          <rect x="52" y="70" width="256" height="32" rx="6" fill="rgba(219,234,254,0.55)" />
          <text x="64" y="84" fontSize="8.5" fontWeight="600" fill="#111318">
            XR-7K4P2M
          </text>
          <text x="64" y="95" fontSize="7.5" fill="#4C525E">
            Priya Nair · Project.pdf
          </text>
          <rect x="250" y="78" width="46" height="16" rx="8" fill="#DBEAFE" />
          <text x="273" y="89" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#1E40AF">
            New
          </text>
        </g>

        <rect
          x="52"
          y="108"
          width="256"
          height="28"
          rx="6"
          fill="#FFFFFF"
          stroke="rgba(17,19,24,0.08)"
        />
        <text x="64" y="121" fontSize="8" fontWeight="600" fill="#111318">
          XR-4M9R2C
        </text>
        <text x="64" y="130" fontSize="7" fill="#636975">
          Arjun Mehta · ID-scan.jpg
        </text>
        <rect x="242" y="114" width="54" height="16" rx="8" fill="#FEF3C7" />
        <text x="269" y="125" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#92400E">
          Printing
        </text>

        <g className="qx-stamp-in" style={{ animationDelay: "160ms" }}>
          <rect
            x="52"
            y="142"
            width="256"
            height="28"
            rx="6"
            fill="#FFFFFF"
            stroke="rgba(17,19,24,0.08)"
          />
          <text x="64" y="155" fontSize="8" fontWeight="600" fill="#111318">
            XR-8P2N5V
          </text>
          <text x="64" y="164" fontSize="7" fill="#636975">
            Kavya Rao · Notes-ch4.pdf
          </text>
          <rect x="236" y="148" width="60" height="16" rx="8" fill="#DCFCE7" />
          <text x="266" y="159" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#166534">
            Completed
          </text>
        </g>
      </svg>
    </div>
  );
}

export function HowItWorksFlow() {
  const [activeStep, setActiveStep] = useState<StepId>(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [cycleKey, setCycleKey] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !isPlaying) return;

    const timer = window.setInterval(() => {
      setActiveStep((prev) => ((prev + 1) % 3) as StepId);
      setCycleKey((k) => k + 1);
    }, 4400);

    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const selectStep = (id: StepId) => {
    setActiveStep(id);
    setCycleKey((k) => k + 1);
    setIsPlaying(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: StepId) => {
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      selectStep(((current + 1) % 3) as StepId);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      selectStep(((current + 2) % 3) as StepId);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectStep(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectStep(2);
    }
  };

  const currentMeta = STEPS[activeStep];

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
      {/* Left column: accessible step tabs */}
      <div className="flex flex-col justify-between gap-4 lg:col-span-5">
        <div role="tablist" aria-label="How QR Xerox works" className="space-y-3">
          {STEPS.map((step) => {
            const isActive = activeStep === step.id;
            const Icon = step.Icon;
            return (
              <button
                key={step.label}
                id={`how-tab-${step.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`how-panel-${step.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => selectStep(step.id)}
                onKeyDown={(e) => handleKeyDown(e, step.id)}
                className={`relative w-full cursor-pointer overflow-hidden rounded-2xl border p-5 text-left transition-[background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F6F2] focus-visible:outline-none ${
                  isActive
                    ? "border-[#111318]/20 bg-white shadow-[0_12px_28px_-14px_rgba(17,19,24,0.14)]"
                    : "border-[#111318]/8 bg-white/55 hover:border-[#111318]/18 hover:bg-white"
                }`}
              >
                <div className="flex items-start gap-4">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] transition-colors duration-200 ${
                      isActive ? "bg-[#1D4ED8] text-white" : "bg-[#ECEAE2] text-[#4C525E]"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-[16px] font-semibold text-[#111318]">{step.label}</span>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[#4C525E]">
                      {step.description}
                    </p>
                  </div>
                </div>

                {isActive ? (
                  <span
                    key={`${step.id}-${cycleKey}-${isPlaying}`}
                    aria-hidden="true"
                    className={`absolute right-0 bottom-0 left-0 h-[2px] bg-[#1D4ED8] ${
                      isPlaying ? "qx-auto-bar" : ""
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-1">
          <p className="text-[12px] text-[#636975]">Use arrow keys or click a step to switch</p>
          <button
            type="button"
            onClick={() => {
              setIsPlaying((p) => !p);
              setCycleKey((k) => k + 1);
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#111318]/12 bg-white px-3 text-[12px] font-medium text-[#4C525E] transition-colors hover:border-[#111318]/25 hover:text-[#111318] focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:outline-none active:scale-[0.97]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Play
              </>
            )}
          </button>
        </div>
      </div>

      {/* Right column: studio 3D visual & motion-graphic stage */}
      <div
        id={`how-panel-${activeStep}`}
        role="tabpanel"
        aria-labelledby={`how-tab-${activeStep}`}
        className="qx-crop-light qx-draft-grid flex min-h-[320px] flex-col justify-between overflow-hidden rounded-2xl border border-[#111318]/12 bg-white shadow-[0_12px_32px_-16px_rgba(17,19,24,0.1)] sm:min-h-[380px] lg:col-span-7"
      >
        <div className="flex items-center justify-between border-b border-[#111318]/8 bg-[#FAF9F6] px-5 py-3">
          <span className="text-[13px] font-semibold text-[#111318]">{currentMeta.label}</span>
          <span className="text-[12px] text-[#636975]">{currentMeta.caption}</span>
        </div>

        <div className="flex flex-1 items-center justify-center">
          {activeStep === 0 ? (
            <PrintQrScene key={`s0-${cycleKey}`} />
          ) : activeStep === 1 ? (
            <PhoneScanScene key={`s1-${cycleKey}`} />
          ) : (
            <CounterQueueScene key={`s2-${cycleKey}`} />
          )}
        </div>
      </div>
    </div>
  );
}
