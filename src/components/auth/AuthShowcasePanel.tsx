"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CircleCheck, FileText, QrCode, ShieldCheck } from "lucide-react";
import { messages } from "@/lib/copy/messages.en";

const SAMPLE_CARDS = [
  { code: "XR-8M4K2P", label: "Assignment_Final.pdf · 3 copies · Colour", status: "Ready" },
  { code: "XR-3R9T7Q", label: "ID_Proof_Scan.png · Single-sided", status: "Printing" },
  { code: "XR-5V2N8L", label: "Notes_Unit4.pdf · 12 pages · B&W", status: "Done · 72h purge" },
] as const;

export function AuthShowcasePanel() {
  const targetRef = useRef({ x: 3, y: -6 });
  const currentRef = useRef({ x: 3, y: -6, vx: 0, vy: 0 });
  const [coords, setCoords] = useState({ x: 3, y: -6 });
  const [activeIndex, setActiveIndex] = useState(0);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const stepRef = useRef<(now: number) => void>(() => {});

  useEffect(() => {
    const tick = (now: number) => {
      const dt = lastTimeRef.current ? Math.min(0.032, (now - lastTimeRef.current) / 1000) : 0.016;
      lastTimeRef.current = now;

      const cur = currentRef.current;
      const tgt = targetRef.current;
      const stiffness = 135;
      const damping = 18;

      cur.vx = (cur.vx + (tgt.x - cur.x) * stiffness * dt) * Math.exp(-damping * dt);
      cur.vy = (cur.vy + (tgt.y - cur.y) * stiffness * dt) * Math.exp(-damping * dt);
      cur.x += cur.vx * dt;
      cur.y += cur.vy * dt;

      setCoords({ x: cur.x, y: cur.y });

      const settled =
        Math.abs(tgt.x - cur.x) < 0.02 &&
        Math.abs(tgt.y - cur.y) < 0.02 &&
        Math.abs(cur.vx) < 0.04 &&
        Math.abs(cur.vy) < 0.04;

      if (!settled) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        cur.x = tgt.x;
        cur.y = tgt.y;
        cur.vx = 0;
        cur.vy = 0;
        setCoords({ x: tgt.x, y: tgt.y });
        rafRef.current = 0;
        lastTimeRef.current = 0;
      }
    };

    stepRef.current = tick;
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SAMPLE_CARDS.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  const setTilt = useCallback((x: number, y: number) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    targetRef.current = { x, y };
    if (!rafRef.current) {
      lastTimeRef.current = 0;
      rafRef.current = window.requestAnimationFrame(stepRef.current);
    }
  }, []);

  return (
    <aside
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        setTilt(-ny * 14, nx * 16);
      }}
      onPointerLeave={() => setTilt(3, -6)}
      className="qx-auth-obsidian-stage relative hidden flex-col justify-between overflow-hidden border-r border-white/10 p-10 text-[#f5f6f8] lg:flex lg:w-[48%]"
    >
      {/* Hardware still-life backdrop softly vignetted */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/home/hero-counter-3d.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0a0d12]/95 via-[#0a0d12]/80 to-[#0a0d12]/70"
      />

      {/* Top Navigation Brand Plaque */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <Link href="/" className="group inline-flex items-center gap-2.5">
          <span
            className="grid h-8 w-8 grid-cols-2 grid-rows-2 gap-0.5 rounded-lg border border-white/15 bg-white/10 p-1.5"
            aria-hidden="true"
          >
            <span className="rounded-[2px] border border-white/80" />
            <span className="rounded-[2px] border border-white/80" />
            <span className="rounded-[2px] border border-white/80" />
            <span className="rounded-[2px] bg-[#2563EB]" />
          </span>
          <span className="qx-auth-display text-base font-bold tracking-tight text-white">
            {messages.brand.name}
          </span>
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-[#cbd5e1] backdrop-blur-xs transition-colors hover:bg-white/12 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Home</span>
        </Link>
      </div>

      {/* Center Kinetic Typography + 3D Counter Preview Card */}
      <div className="relative z-10 my-auto space-y-8 py-8">
        <div>
          <p className="qx-auth-mono text-[11px] font-medium tracking-[0.16em] text-[#60a5fa] uppercase">
            Print Shop Counter Portal
          </p>
          <h2 className="qx-auth-display qx-auth-line-rise mt-3 text-3xl leading-[1.12] font-bold tracking-tight text-white xl:text-4xl">
            Receive customer print files by QR, not WhatsApp.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#b4bcc9]">
            One clean counter queue with customer name, mobile number, page instructions, and
            automatic file cleanup after printing.
          </p>
        </div>

        {/* Interactive 3D Floating Counter Card */}
        <div className="max-w-md" style={{ perspective: "1000px" }}>
          <div
            className="rounded-2xl border border-white/15 bg-[#121721]/92 p-5 shadow-[0_28px_54px_-16px_rgba(0,0,0,0.65)] backdrop-blur-md"
            style={{
              transform: `rotateX(${coords.x}deg) rotateY(${coords.y}deg)`,
            }}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#60a5fa]" aria-hidden="true" />
                <span className="qx-auth-mono text-[11px] font-medium tracking-wider text-[#cbd5e1] uppercase">
                  Counter Live Feed
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                Ready
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {SAMPLE_CARDS.map((card, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <div
                    key={card.code}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-all duration-300 ${
                      isActive
                        ? "border-[#2563EB]/60 bg-[#2563EB]/15 text-white shadow-xs"
                        : "border-white/8 bg-white/[0.03] text-[#98a2b3]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? "text-[#60a5fa]" : "text-[#64748b]"
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <span className="qx-auth-mono block text-[11px] font-semibold">
                          {card.code}
                        </span>
                        <span className="block truncate text-[11px] opacity-85">{card.label}</span>
                      </div>
                    </div>
                    <span
                      className={`qx-auth-mono shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isActive ? "bg-[#2563EB] text-white" : "bg-white/10 text-[#98a2b3]"
                      }`}
                    >
                      {card.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Trust Strip */}
      <div className="relative z-10 flex flex-wrap items-center gap-4 border-t border-white/10 pt-5 text-xs text-[#98a2b3]">
        <span className="inline-flex items-center gap-1.5">
          <CircleCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          Zero customer app needed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#60a5fa]" aria-hidden="true" />
          72h auto-delete
        </span>
      </div>
    </aside>
  );
}
