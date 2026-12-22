"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Damped spring physics hook driving smooth 60fps 3D tilt/orbit motion
 * with zero third-party animation dependencies.
 */
export function useSpringPair(
  initialX = 0,
  initialY = 0,
  options: { stiffness?: number; damping?: number } = {},
) {
  const { stiffness = 135, damping = 18 } = options;
  const targetRef = useRef({ x: initialX, y: initialY });
  const currentRef = useRef({ x: initialX, y: initialY, vx: 0, vy: 0 });
  const [coords, setCoords] = useState({ x: initialX, y: initialY });
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const stepRef = useRef<(now: number) => void>(() => {});

  useEffect(() => {
    const tick = (now: number) => {
      const dt = lastTimeRef.current ? Math.min(0.032, (now - lastTimeRef.current) / 1000) : 0.016;
      lastTimeRef.current = now;

      const cur = currentRef.current;
      const tgt = targetRef.current;

      const fx = (tgt.x - cur.x) * stiffness;
      const fy = (tgt.y - cur.y) * stiffness;

      cur.vx = (cur.vx + fx * dt) * Math.exp(-damping * dt);
      cur.vy = (cur.vy + fy * dt) * Math.exp(-damping * dt);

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
  }, [damping, stiffness]);

  const setTarget = useCallback((x: number, y: number) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      targetRef.current = { x, y };
      currentRef.current = { x, y, vx: 0, vy: 0 };
      setCoords({ x, y });
      return;
    }
    targetRef.current = { x, y };
    if (!rafRef.current) {
      lastTimeRef.current = 0;
      rafRef.current = window.requestAnimationFrame(stepRef.current);
    }
  }, []);

  return { x: coords.x, y: coords.y, setTarget };
}

/**
 * Line-by-line baseline mask reveal for hero display headlines.
 * Keeps intact semantic <h1> reading order for screen readers & SEO.
 */
export function KineticHeadline({
  lines,
  className = "",
}: {
  lines: readonly string[];
  className?: string;
}) {
  return (
    <h1 className={`qx-display ${className}`}>
      {lines.map((line, index) => (
        <span key={line} className="qx-line-mask block overflow-hidden">
          <span
            style={{
              animationDelay: `${index * 70}ms`,
            }}
          >
            {line}
            {index < lines.length - 1 ? " " : ""}
          </span>
        </span>
      ))}
    </h1>
  );
}

/**
 * Smooth blur-masked phrase cycler illustrating real customer upload friction
 * without changing page layout dimensions.
 */
export function MorphingPhrase({
  phrases,
  intervalMs = 2600,
}: {
  phrases: readonly string[];
  intervalMs?: number;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % phrases.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs, phrases.length]);

  const current = phrases[index] ?? phrases[0] ?? "";

  return (
    <span className="inline-flex items-baseline gap-2">
      <span
        key={current}
        aria-live="off"
        className="qx-blur-phrase inline-block font-medium text-[#93C5FD] underline decoration-[#2563EB] decoration-2 underline-offset-4"
      >
        {current}
      </span>
    </span>
  );
}

/**
 * Continuous horizontal spec ribbon paused gently on pointer hover or focus.
 */
export function SpecTicker({ items }: { items: readonly string[] }) {
  return (
    <div
      className="qx-marquee-wrapper relative overflow-hidden border-y border-white/10 bg-[#0E131B] py-3.5 text-[#B4BCC9]"
      aria-label="Key QR Xerox specifications"
    >
      <div className="qx-marquee-track flex w-max items-center gap-8 whitespace-nowrap">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex items-center gap-8 pr-8" aria-hidden={dup === 1}>
            {items.map((item) => (
              <div key={`${dup}-${item}`} className="flex items-center gap-8">
                <span className="qx-mono text-[13px] font-medium text-[#E2E6EE]">{item}</span>
                <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
