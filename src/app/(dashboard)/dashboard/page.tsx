import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Inbox,
  Layers,
  Printer,
  QrCode,
  SlidersHorizontal,
} from "lucide-react";
import {
  AnimatedStatNumber,
  DashboardHeader,
} from "@/components/dashboard/DashboardMotionPrimitives";
import { StatusBadge } from "@/components/orders/StatusBadge";
import { requireDashboardAuth } from "@/server/auth/dashboardAuth";
import { getDashboardStats, listOrders } from "@/server/services/ordersService";
import { getStoreProfile } from "@/server/services/storesService";

export default async function DashboardOverviewPage() {
  const ctx = await requireDashboardAuth();
  const [profile, stats, recent] = await Promise.all([
    getStoreProfile(ctx),
    getDashboardStats(ctx),
    listOrders(ctx, { status: "all", limit: "5" }),
  ]);

  const formattedDate = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: stats.timezone,
  }).format(new Date());

  const activeTotal = stats.new + stats.printing;
  const flowDenominator = stats.new + stats.printing + stats.completedToday;
  const newPct = flowDenominator > 0 ? Math.round((stats.new / flowDenominator) * 100) : 0;
  const printingPct =
    flowDenominator > 0 ? Math.round((stats.printing / flowDenominator) * 100) : 0;
  const completedPct = flowDenominator > 0 ? Math.max(0, 100 - newPct - printingPct) : 0;

  return (
    <div className="space-y-6">
      <DashboardHeader
        kicker="Counter Overview"
        title="Overview"
        subtitle={profile.name}
        rightSlot={
          <>
            <span className="qx-dash-mono hidden rounded-full border border-[rgba(17,19,24,0.1)] bg-white px-3.5 py-1.5 text-xs font-medium text-[#4b5262] shadow-xs sm:inline-flex">
              {formattedDate}
            </span>
            <Link
              href="/dashboard/orders"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1d4ed8]"
            >
              <span>Open queue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </>
        }
      />

      {/* Metric Bento + Obsidian Studio Queue Panel */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-4 lg:col-span-8">
          <Link
            href="/dashboard/orders?status=NEW"
            style={{ "--qx-idx": 0 } as React.CSSProperties}
            className="qx-dash-card-interactive qx-dash-crop qx-dash-stagger-item group flex flex-col justify-between rounded-2xl p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-[#4b5262] uppercase">
                New
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200/80 bg-blue-50 text-[#2563EB]">
                <Inbox className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4">
              <AnimatedStatNumber
                value={stats.new}
                className="text-3xl font-bold tracking-tight text-[#111318] sm:text-4xl"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-[#666d7d]">
                <span className="inline-flex items-center gap-1.5">
                  {stats.newUnviewed > 0 ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" aria-hidden="true" />
                  ) : null}
                  <span>{stats.newUnviewed} unopened</span>
                </span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-[#8b95a6] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#111318]"
                  aria-hidden="true"
                />
              </div>
            </div>
          </Link>

          <Link
            href="/dashboard/orders?status=PRINTING"
            style={{ "--qx-idx": 1 } as React.CSSProperties}
            className="qx-dash-card-interactive qx-dash-crop qx-dash-stagger-item group flex flex-col justify-between rounded-2xl p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-[#4b5262] uppercase">
                Printing
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-300/70 bg-amber-50 text-amber-800">
                <Printer className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4">
              <AnimatedStatNumber
                value={stats.printing}
                className="text-3xl font-bold tracking-tight text-[#111318] sm:text-4xl"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-[#666d7d]">
                <span>In progress</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-[#8b95a6] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#111318]"
                  aria-hidden="true"
                />
              </div>
            </div>
          </Link>

          <Link
            href="/dashboard/orders?status=COMPLETED"
            style={{ "--qx-idx": 2 } as React.CSSProperties}
            className="qx-dash-card-interactive qx-dash-crop qx-dash-stagger-item group flex flex-col justify-between rounded-2xl p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-[#4b5262] uppercase">
                Completed today
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50 text-emerald-700">
                <CircleCheck className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4">
              <AnimatedStatNumber
                value={stats.completedToday}
                className="text-3xl font-bold tracking-tight text-[#111318] sm:text-4xl"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-[#666d7d]">
                <span>{stats.cancelledToday} cancelled</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-[#8b95a6] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#111318]"
                  aria-hidden="true"
                />
              </div>
            </div>
          </Link>

          <Link
            href="/dashboard/orders?status=all"
            style={{ "--qx-idx": 3 } as React.CSSProperties}
            className="qx-dash-card-interactive qx-dash-crop qx-dash-stagger-item group flex flex-col justify-between rounded-2xl p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-[#4b5262] uppercase">
                Received today
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[rgba(17,19,24,0.1)] bg-[#f2f0e9] text-[#111318]">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4">
              <AnimatedStatNumber
                value={stats.receivedToday}
                className="text-3xl font-bold tracking-tight text-[#111318] sm:text-4xl"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-[#666d7d]">
                <span>Since midnight</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-[#8b95a6] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#111318]"
                  aria-hidden="true"
                />
              </div>
            </div>
          </Link>
        </div>

        {/* Obsidian Studio Queue Pipeline Card */}
        <aside className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#1d2432] bg-[#0a0d12] p-6 text-[#f5f6f8] shadow-sm lg:col-span-4">
          {/* Studio hardware backdrop blended cleanly behind scrim */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/home/hero-counter-3d.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-45"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0a0d12] via-[#0a0d12]/88 to-[#0a0d12]/55"
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="qx-dash-mono text-[10px] font-medium tracking-[0.16em] text-[#98a2b3] uppercase">
                Counter Pipeline
              </span>
              <span className="qx-dash-mono rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white">
                {profile.status === "active" ? "Ready" : profile.status}
              </span>
            </div>

            <div className="mt-4">
              <p className="qx-dash-display text-2xl font-bold tracking-tight text-white">
                {activeTotal === 0
                  ? "Counter clear"
                  : `${activeTotal} active ${activeTotal === 1 ? "order" : "orders"}`}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#b4bcc9]">
                {activeTotal === 0
                  ? "New customer scans appear here and sound a chime on your browser."
                  : "Live breakdown across waiting, printing, and finished jobs today."}
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-6 space-y-3">
            <div className="overflow-hidden rounded-full bg-white/10 p-0.5">
              <div className="flex h-2 w-full overflow-hidden rounded-full">
                {flowDenominator === 0 ? (
                  <div className="h-full w-full bg-white/15" />
                ) : (
                  <>
                    {stats.new > 0 ? (
                      <div
                        className="h-full bg-[#3b82f6]"
                        style={{ width: `${Math.max(8, newPct)}%` }}
                      />
                    ) : null}
                    {stats.printing > 0 ? (
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${Math.max(8, printingPct)}%` }}
                      />
                    ) : null}
                    {stats.completedToday > 0 ? (
                      <div
                        className="h-full bg-emerald-400"
                        style={{ width: `${Math.max(8, completedPct)}%` }}
                      />
                    ) : null}
                  </>
                )}
              </div>
            </div>

            <div className="qx-dash-mono flex items-center justify-between text-[11px] text-[#cbd5e1]">
              <span>New {stats.new}</span>
              <span>Print {stats.printing}</span>
              <span>Done {stats.completedToday}</span>
            </div>

            <Link
              href="/dashboard/orders"
              className="mt-1 inline-flex w-full items-center justify-between rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/15"
            >
              <span>Inspect full queue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </section>

      {/* Recent Orders Platter */}
      <section className="qx-dash-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(17,19,24,0.08)] bg-[#faf9f6] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <h2 className="qx-dash-display text-base font-semibold text-[#111318]">
              Recent orders
            </h2>
            <span className="qx-dash-mono rounded-full border border-[rgba(17,19,24,0.1)] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#4b5262]">
              {recent.orders.length} latest
            </span>
          </div>
          <Link
            href="/dashboard/orders"
            className="inline-flex items-center gap-1 rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#f2f0e9]"
          >
            <span>View all</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>

        {recent.orders.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] text-[#4b5262]">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#111318]">No orders yet</p>
            <p className="mt-1 text-xs text-[#666d7d]">
              Share or scan your QR code to test your first order.
            </p>
            <Link
              href="/dashboard/qr"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
            >
              <span>Open QR studio</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-[rgba(17,19,24,0.07)]">
            {recent.orders.map((order, idx) => (
              <li
                key={order.id}
                style={{ "--qx-idx": Math.min(idx, 5) } as React.CSSProperties}
                className="qx-dash-stagger-item"
              >
                <Link
                  href={`/dashboard/orders/${order.id}`}
                  className="group flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm transition-colors hover:bg-[#faf9f6] sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="qx-dash-mono rounded-lg border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] px-2.5 py-1 text-xs font-semibold text-[#111318]">
                      {order.orderNumber}
                    </span>
                    <span className="truncate font-medium text-[#111318]">
                      {order.customerName}
                    </span>
                    <span className="qx-dash-mono rounded-md bg-[#f2f0e9] px-2 py-0.5 text-[11px] text-[#4b5262]">
                      {order.fileCount} {order.fileCount === 1 ? "file" : "files"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.status} />
                    <ArrowRight
                      className="h-3.5 w-3.5 text-[#8b95a6] opacity-60 transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-[#111318] group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Bottom Action Dock */}
      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href="/dashboard/qr"
          className="qx-dash-card-interactive group flex items-center gap-4 overflow-hidden rounded-2xl p-4 sm:p-5"
        >
          <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-[rgba(17,19,24,0.1)] bg-[#f2f0e9]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/home/step-scan-3d.jpg"
              alt=""
              aria-hidden="true"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="qx-dash-display font-semibold text-[#111318]">Your QR code</h2>
              <ArrowUpRight
                className="h-4 w-4 text-[#8b95a6] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#111318]"
                aria-hidden="true"
              />
            </div>
            <p className="mt-1 text-sm text-[#4b5262]">
              Download PNG, copy your upload link, or print an A4/A5 poster.
            </p>
          </div>
        </Link>

        <Link
          href="/dashboard/settings"
          className="qx-dash-card-interactive group flex items-center gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div
            className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border ${
              profile.status === "active"
                ? "border-emerald-200/80 bg-emerald-50 text-emerald-700"
                : profile.status === "paused"
                  ? "border-amber-200/80 bg-amber-50 text-amber-800"
                  : "border-red-200/80 bg-red-50 text-red-700"
            }`}
          >
            <SlidersHorizontal className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="qx-dash-display font-semibold text-[#111318]">
                Uploads: {profile.status === "active" ? "Accepting" : profile.status}
              </h2>
              <ArrowUpRight
                className="h-4 w-4 text-[#8b95a6] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#111318]"
                aria-hidden="true"
              />
            </div>
            <p className="mt-1 text-sm text-[#4b5262]">
              Manage store availability and device notification preferences.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
