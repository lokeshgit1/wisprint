"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  ArrowUpRight,
  Inbox,
  LayoutDashboard,
  Menu,
  QrCode,
  Settings,
  Store,
  X,
} from "lucide-react";
import { messages } from "@/lib/copy/messages.en";
import type { StoreRole, StoreStatus } from "@/lib/domain/permissions";
import { ConnectionIndicator } from "@/components/dashboard/ConnectionIndicator";
import { DashboardPageStage } from "@/components/dashboard/DashboardMotionPrimitives";
import { useDashboardRealtime } from "@/components/dashboard/DashboardRealtimeProvider";
import { SoundToggle } from "@/components/dashboard/SoundToggle";
import { StoreStatusBanner } from "@/components/dashboard/StoreStatusBanner";

type NavItem = {
  href: string;
  label: string;
  ownerOnly?: boolean;
  icon: "overview" | "orders" | "qr" | "profile" | "settings";
};

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: "overview" },
  { href: "/dashboard/orders", label: "Orders", icon: "orders" },
  { href: "/dashboard/qr", label: "QR code", icon: "qr" },
  { href: "/dashboard/store-profile", label: "Store profile", ownerOnly: true, icon: "profile" },
  { href: "/dashboard/settings", label: "Settings", icon: "settings" },
];

function NavIcon({ icon, active }: { icon: NavItem["icon"]; active: boolean }) {
  const cls = `h-4 w-4 shrink-0 transition-colors ${
    active ? "text-[#60a5fa]" : "text-[#98a2b3] group-hover:text-white"
  }`;
  switch (icon) {
    case "overview":
      return <LayoutDashboard className={cls} aria-hidden="true" />;
    case "orders":
      return <Inbox className={cls} aria-hidden="true" />;
    case "qr":
      return <QrCode className={cls} aria-hidden="true" />;
    case "profile":
      return <Store className={cls} aria-hidden="true" />;
    case "settings":
      return <Settings className={cls} aria-hidden="true" />;
  }
}

function getRouteLabel(pathname: string): string {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/dashboard/orders/")) return "Order ticket";
  if (pathname.startsWith("/dashboard/orders")) return "Orders queue";
  if (pathname.startsWith("/dashboard/qr")) return "QR code studio";
  if (pathname.startsWith("/dashboard/store-profile")) return "Store profile";
  if (pathname.startsWith("/dashboard/settings")) return "Settings";
  return "Dashboard";
}

function BrandSquareMark() {
  return (
    <span
      className="grid h-7 w-7 grid-cols-2 grid-rows-2 gap-0.5 rounded-lg border border-white/15 bg-[#0a0d12] p-1.5 shadow-xs"
      aria-hidden="true"
    >
      <span className="rounded-[2px] border border-white/80" />
      <span className="rounded-[2px] border border-white/80" />
      <span className="rounded-[2px] border border-white/80" />
      <span className="rounded-[2px] bg-[#2563EB]" />
    </span>
  );
}

export function AppShell({
  storeName,
  storeStatus,
  role,
  children,
}: {
  storeName: string;
  storeStatus: StoreStatus;
  role: StoreRole;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { unviewedCount } = useDashboardRealtime();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isBarePrintRoute =
    pathname.startsWith("/dashboard/qr/poster") ||
    /^\/dashboard\/orders\/[^/]+\/print\//.test(pathname);

  if (isBarePrintRoute) {
    return <>{children}</>;
  }

  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || role === "owner");
  const activeIndex = Math.max(
    0,
    visibleItems.findIndex((item) =>
      item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href),
    ),
  );
  const routeLabel = getRouteLabel(pathname);

  const statusTone =
    storeStatus === "active"
      ? { dot: "bg-emerald-400", text: "Accepting uploads" }
      : storeStatus === "paused"
        ? { dot: "bg-amber-400", text: "Uploads paused" }
        : { dot: "bg-red-400", text: "Suspended" };

  return (
    <div className="qx-dash-shell qx-dash-workbench flex min-h-screen">
      {/* Desktop Obsidian Navigation Rail */}
      <aside className="qx-dash-rail no-print hidden w-[252px] shrink-0 flex-col border-r md:sticky md:top-0 md:flex md:h-screen">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <BrandSquareMark />
            <div className="leading-none">
              <span className="qx-dash-display block text-sm font-bold tracking-tight text-white">
                {messages.brand.name}
              </span>
              <span className="qx-dash-mono mt-1 block text-[10px] tracking-[0.16em] text-[#8b95a6] uppercase">
                Counter Desk
              </span>
            </div>
          </Link>
        </div>

        {/* Store identity plaque */}
        <div className="px-4 pt-5 pb-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="qx-dash-mono rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-medium tracking-[0.1em] text-[#cbd5e1] uppercase">
                {role}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#cbd5e1]">
                <span className={`h-1.5 w-1.5 rounded-full ${statusTone.dot}`} aria-hidden="true" />
                {statusTone.text}
              </span>
            </div>
            <p className="qx-dash-display mt-2.5 truncate text-sm font-semibold text-white">
              {storeName}
            </p>
          </div>
        </div>

        {/* Primary Navigation Links with sliding pill */}
        <nav aria-label="Store navigation" className="relative flex-1 px-3 py-3">
          <p className="qx-dash-mono mb-2 px-2.5 text-[10px] font-medium tracking-[0.16em] text-[#64748b] uppercase">
            Workspace
          </p>
          <div className="relative space-y-1">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 left-0 h-10 rounded-xl border border-white/15 bg-white/[0.09] shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateY(${activeIndex * 44}px)` }}
            >
              <span className="absolute top-2.5 bottom-2.5 left-0 w-1 rounded-r-full bg-[#2563EB]" />
            </div>

            {visibleItems.map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              const showBadge = item.icon === "orders" && unviewedCount > 0;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group relative z-10 flex h-10 items-center justify-between gap-2.5 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                    active ? "text-white" : "text-[#98a2b3] hover:text-white"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <NavIcon icon={item.icon} active={active} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {showBadge ? (
                    <span className="qx-dash-mono rounded-full bg-[#2563EB] px-2 py-0.5 text-[11px] font-semibold text-white">
                      {unviewedCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Bottom quick poster shortcut */}
        <div className="border-t border-white/10 p-4">
          <Link
            href="/dashboard/qr"
            className="group flex items-center justify-between rounded-xl border border-white/10 bg-[#121721] px-3.5 py-2.5 text-xs font-medium text-[#cbd5e1] transition-colors hover:border-white/20 hover:bg-[#18202d] hover:text-white"
          >
            <span>Counter QR &amp; Poster</span>
            <ArrowUpRight
              className="h-3.5 w-3.5 text-[#8b95a6] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
              aria-hidden="true"
            />
          </Link>
        </div>
      </aside>

      {/* Main Counter Workbench Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="qx-dash-topbar no-print sticky top-0 z-20">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle navigation menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[rgba(17,19,24,0.12)] bg-white/80 text-[#111318] md:hidden"
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <Link href="/dashboard" className="flex items-center gap-2 md:hidden">
                <BrandSquareMark />
                <span className="qx-dash-display text-sm font-bold text-[#111318]">
                  {messages.brand.name}
                </span>
              </Link>

              <div className="hidden items-center gap-2 md:flex">
                <span className="qx-dash-mono rounded-full border border-[rgba(17,19,24,0.1)] bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#4b5262]">
                  {routeLabel}
                </span>
                <span className="text-xs text-[#8b95a6]" aria-hidden="true">
                  /
                </span>
                <span className="truncate text-sm font-medium text-[#111318]">{storeName}</span>
              </div>

              {storeStatus === "paused" ? (
                <span className="rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                  {messages.availability.paused}
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <ConnectionIndicator />
              <SoundToggle variant="icon" />
              <div className="flex h-8.5 w-8.5 items-center justify-center rounded-full border border-[rgba(17,19,24,0.1)] bg-white/90 shadow-xs">
                <UserButton />
              </div>
            </div>
          </div>

          {/* Mobile quick navigation rail / drawer */}
          <nav
            aria-label="Mobile store navigation"
            className={`no-print border-t border-[rgba(17,19,24,0.08)] bg-[#0a0d12] px-3 py-2.5 md:hidden ${
              mobileMenuOpen ? "block" : "flex gap-1.5 overflow-x-auto bg-white/75"
            }`}
          >
            {visibleItems.map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              const showBadge = item.icon === "orders" && unviewedCount > 0;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    mobileMenuOpen
                      ? active
                        ? "bg-white/15 text-white"
                        : "text-[#98a2b3] hover:text-white"
                      : active
                        ? "bg-[#111318] text-white"
                        : "border border-[rgba(17,19,24,0.1)] bg-white/90 text-[#4b5262]"
                  }`}
                >
                  <NavIcon icon={item.icon} active={active} />
                  <span>{item.label}</span>
                  {showBadge ? (
                    <span className="qx-dash-mono rounded-full bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {unviewedCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </header>

        <StoreStatusBanner status={storeStatus} role={role} />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          <DashboardPageStage>{children}</DashboardPageStage>
        </main>
      </div>
    </div>
  );
}
