"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

const NAV_ITEMS = [
  { id: "how-it-works", label: "How it works" },
  { id: "compare", label: "Compare" },
  { id: "why-shops", label: "Why shops use it" },
  { id: "questions", label: "Questions" },
] as const;

function BrandMark({ dark }: { dark: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-5 w-5 shrink-0 transition-colors duration-200 ${
        dark ? "text-[#F5F6F8]" : "text-[#111318]"
      }`}
      fill="none"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="14.5" y="14.5" width="6" height="6" rx="1.25" fill={dark ? "#60A5FA" : "#1D4ED8"} />
    </svg>
  );
}

export function MotionHeader({ brandName }: { brandName: string }) {
  const headerRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Partial<Record<string, HTMLAnchorElement>>>({});
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  const [activeId, setActiveId] = useState<string>("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [overLight, setOverLight] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const targetId = hoveredId ?? activeId;

  const syncClipPill = useCallback((id: string) => {
    const rail = railRef.current;
    const overlay = overlayRef.current;
    if (!rail || !overlay) return;

    const anchor = id ? linkRefs.current[id] : undefined;
    if (!anchor) {
      overlay.style.opacity = "0";
      return;
    }

    const railWidth = rail.offsetWidth;
    const left = anchor.offsetLeft;
    const right = Math.max(0, railWidth - (left + anchor.offsetWidth));

    overlay.style.clipPath = `inset(0px ${right}px 0px ${left}px round 10px)`;
    overlay.style.opacity = "1";
  }, []);

  useEffect(() => {
    syncClipPill(targetId);
  }, [syncClipPill, targetId]);

  useEffect(() => {
    let rafId = 0;

    const updateScrollState = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${ratio})`;
      }

      const heroEl = document.getElementById("hero-stage");
      const heroBottom = heroEl ? heroEl.getBoundingClientRect().bottom : 620;
      setOverLight(heroBottom <= 78);
      setScrolled(scrollTop > 18);
      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollState);
    };

    const onResize = () => {
      onScroll();
      syncClipPill(targetId);
    };

    updateScrollState();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [syncClipPill, targetId]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const elements = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        } else if (window.scrollY < 240) {
          setActiveId("");
        }
      },
      { rootMargin: "-20% 0px -58% 0px", threshold: 0.05 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        menuBtnRef.current?.focus();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileOpen]);

  const dark = !overLight;
  const tone = dark ? "dark" : "light";

  return (
    <header
      ref={headerRef}
      className={`pointer-events-none fixed inset-x-0 top-0 z-50 px-4 transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-6 ${
        scrolled ? "pt-2.5" : "pt-3.5"
      }`}
    >
      <div className="mx-auto max-w-6xl">
        {/* Floating Optical Glass Vessel */}
        <div
          data-tone={tone}
          data-testid="glass-navbar"
          className="qx-nav-glass pointer-events-auto relative overflow-hidden rounded-2xl border p-1.5"
        >
          <div className="flex h-11 items-center justify-between gap-2 px-1 sm:px-1.5">
            {/* LEFT ZONE: Brand Anchor */}
            <Link
              href="/"
              className={`group inline-flex h-9 shrink-0 items-center gap-2.5 rounded-[10px] px-2 transition-colors focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none ${
                dark ? "hover:bg-white/6" : "hover:bg-[#111318]/5"
              }`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-[7px] border transition-colors duration-200 ${
                  dark ? "border-white/14 bg-white/8" : "border-[#111318]/10 bg-white/80 shadow-2xs"
                }`}
              >
                <BrandMark dark={dark} />
              </span>
              <span
                className={`qx-display text-[15px] leading-none font-semibold tracking-[-0.02em] ${
                  dark ? "text-[#F5F6F8]" : "text-[#111318]"
                }`}
              >
                {brandName}
              </span>
            </Link>

            {/* CENTER ZONE: Recessed Glass Pill Rail with Clip-Path Sliding Highlight */}
            <nav
              aria-label="Primary"
              className="hidden lg:block"
              onMouseLeave={() => setHoveredId(null)}
            >
              <div
                ref={railRef}
                data-tone={tone}
                className="qx-nav-rail relative inline-flex items-center rounded-[12px] p-1"
              >
                {/* Base clickable links */}
                {NAV_ITEMS.map((item) => (
                  <a
                    key={item.id}
                    ref={(node) => {
                      if (node) linkRefs.current[item.id] = node;
                    }}
                    href={`#${item.id}`}
                    onMouseEnter={() => setHoveredId(item.id)}
                    onFocus={() => setHoveredId(item.id)}
                    onBlur={() => setHoveredId(null)}
                    className={`relative z-10 inline-flex h-8 items-center rounded-[10px] px-3.5 text-[13.5px] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none ${
                      dark
                        ? "text-[#B4BCC9] hover:text-white"
                        : "text-[#4C525E] hover:text-[#111318]"
                    }`}
                  >
                    {item.label}
                  </a>
                ))}

                {/* Emil Kowalski duplicate overlay clipped cleanly to active/hovered pill */}
                <div
                  ref={overlayRef}
                  aria-hidden="true"
                  className="qx-nav-pill-overlay pointer-events-none absolute inset-1 z-20 flex items-center opacity-0"
                  style={{ clipPath: "inset(0px 100% 0px 0px round 10px)" }}
                >
                  {NAV_ITEMS.map((item) => (
                    <span
                      key={item.id}
                      className={`inline-flex h-8 items-center rounded-[10px] px-3.5 text-[13.5px] font-medium whitespace-nowrap ${
                        dark
                          ? "bg-white/14 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                          : "bg-white text-[#111318] shadow-[0_1px_3px_rgba(17,19,24,0.12)]"
                      }`}
                    >
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>
            </nav>

            {/* RIGHT ZONE: Account Actions + Mobile Glass Menu Trigger */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                href="/sign-in"
                className={`hidden h-9 items-center rounded-[10px] px-3 text-[13.5px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none sm:inline-flex ${
                  dark
                    ? "text-[#C9D0DC] hover:bg-white/8 hover:text-white"
                    : "text-[#4C525E] hover:bg-[#111318]/6 hover:text-[#111318]"
                }`}
              >
                Sign in
              </Link>

              <Link
                href="/sign-up"
                className={`group inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13.5px] font-medium transition-[transform,background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none active:scale-[0.97] sm:px-4 ${
                  dark
                    ? "bg-white text-[#0A0D12] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_2px_8px_rgba(0,0,0,0.25)] hover:bg-[#E5E7EB]"
                    : "bg-[#1D4ED8] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_8px_rgba(29,78,216,0.25)] hover:bg-[#1E40AF]"
                }`}
              >
                <span>Create store</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>

              <button
                ref={menuBtnRef}
                type="button"
                aria-expanded={mobileOpen}
                aria-controls="qx-mobile-nav-sheet"
                aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
                onClick={() => setMobileOpen((open) => !open)}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border transition-colors focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none active:scale-[0.96] lg:hidden ${
                  dark
                    ? "border-white/14 bg-white/6 text-[#F5F6F8] hover:bg-white/12"
                    : "border-[#111318]/12 bg-white/75 text-[#111318] hover:bg-white"
                }`}
              >
                {mobileOpen ? (
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Integrated Optical Scroll Progress Hairline inside Glass Bottom Edge */}
          <div
            aria-hidden="true"
            className="pointer-events-none mx-3 mt-0.5 h-[1.5px] overflow-hidden rounded-full bg-transparent"
          >
            <div
              ref={progressRef}
              data-scroll-progress="true"
              className={`h-full w-full origin-left ${dark ? "bg-[#60A5FA]" : "bg-[#1D4ED8]"}`}
              style={{ transform: "scaleX(0)" }}
            />
          </div>
        </div>

        {/* Origin-Aware Mobile Frosted Glass Sheet */}
        <div
          id="qx-mobile-nav-sheet"
          data-open={mobileOpen ? "true" : "false"}
          aria-hidden={!mobileOpen}
          className={`qx-nav-drawer mt-2 rounded-2xl border p-2 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.45)] lg:hidden ${
            dark
              ? "border-white/14 bg-[#0E121A]/88 text-[#F5F6F8]"
              : "border-[#111318]/12 bg-white/88 text-[#111318]"
          }`}
        >
          <nav aria-label="Mobile sections" className="grid gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  tabIndex={mobileOpen ? 0 : -1}
                  onClick={() => setMobileOpen(false)}
                  className={`flex h-11 items-center justify-between rounded-[10px] px-3.5 text-[14px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none ${
                    dark
                      ? isActive
                        ? "bg-white/12 text-white"
                        : "text-[#C9D0DC] hover:bg-white/8 hover:text-white"
                      : isActive
                        ? "bg-[#111318]/8 text-[#111318]"
                        : "text-[#4C525E] hover:bg-[#111318]/5 hover:text-[#111318]"
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                </a>
              );
            })}

            <div
              className={`my-1 h-px ${dark ? "bg-white/10" : "bg-[#111318]/10"}`}
              aria-hidden="true"
            />

            <Link
              href="/sign-in"
              tabIndex={mobileOpen ? 0 : -1}
              onClick={() => setMobileOpen(false)}
              className={`flex h-11 items-center justify-between rounded-[10px] px-3.5 text-[14px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none ${
                dark
                  ? "text-[#C9D0DC] hover:bg-white/8 hover:text-white"
                  : "text-[#4C525E] hover:bg-[#111318]/5 hover:text-[#111318]"
              }`}
            >
              <span>Store owner sign in</span>
              <ArrowRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}

export function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      el.setAttribute("data-sr", "visible");
      return;
    }

    const revealIfInOrPassedViewport = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 80) {
        el.setAttribute("data-sr", "visible");
        return true;
      }
      return false;
    };

    if (revealIfInOrPassedViewport()) {
      return;
    }

    el.setAttribute("data-sr", "hidden");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 80) {
            el.setAttribute("data-sr", "visible");
            observer.disconnect();
          }
        }
      },
      { threshold: 0.01, rootMargin: "0px 0px 80px 0px" },
    );

    const onScroll = () => {
      if (revealIfInOrPassedViewport()) {
        observer.disconnect();
        window.removeEventListener("scroll", onScroll);
      }
    };

    observer.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`qx-sr ${className}`}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

export function ClipReveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      el.setAttribute("data-clip", "visible");
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      el.setAttribute("data-clip", "visible");
      return;
    }

    el.setAttribute("data-clip", "hidden");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.setAttribute("data-clip", "visible");
            observer.disconnect();
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`qx-clip-frame ${className}`}>
      {children}
    </div>
  );
}
