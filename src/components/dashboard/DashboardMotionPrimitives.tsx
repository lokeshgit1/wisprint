"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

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
 * Route-keyed transition stage wrapping each dashboard view without blocking
 * immediate clicks or form interaction.
 */
export function DashboardPageStage({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div key={pathname} className="qx-dash-page-enter">
      {children}
    </div>
  );
}

/**
 * Kinetic architectural header shared by dashboard routes.
 * Renders an intact semantic <h1> for screen readers and Playwright assertions.
 */
export function DashboardHeader({
  kicker,
  title,
  subtitle,
  rightSlot,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(17,19,24,0.08)] pb-5">
      <div className="min-w-0">
        <p className="qx-dash-mono text-[11px] font-medium tracking-[0.16em] text-[#666d7d] uppercase">
          {kicker}
        </p>
        <div className="mt-1.5 overflow-hidden">
          <h1 className="qx-dash-display qx-dash-line-rise text-2xl font-bold tracking-[-0.028em] text-[#111318] sm:text-3xl">
            {title}
          </h1>
        </div>
        {subtitle ? <p className="mt-1.5 text-sm text-[#4b5262]">{subtitle}</p> : null}
      </div>
      {rightSlot ? <div className="flex shrink-0 items-center gap-2.5">{rightSlot}</div> : null}
    </header>
  );
}

/**
 * Smoothly interpolates live numeric counter changes in tabular numerals while
 * rendering the exact target value immediately on initial server render.
 */
export function AnimatedStatNumber({
  value,
  className = "",
}: {
  value: number;
  className?: string;
}) {
  const [displayed, setDisplayed] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === value) return;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      currentRef.current = value;
      const frame = window.requestAnimationFrame(() => setDisplayed(value));
      return () => window.cancelAnimationFrame(frame);
    }

    const duration = 320;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (value - startVal) * eased);
      currentRef.current = next;
      setDisplayed(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplayed(value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value]);

  return <span className={`qx-dash-mono ${className}`}>{displayed}</span>;
}
