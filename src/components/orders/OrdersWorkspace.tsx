"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, FileX, Inbox, Search, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/client/apiFetch";
import { mergeOrdersByVersion } from "@/client/liveOrders";
import { playNewOrderChime } from "@/client/soundPlayer";
import { useDashboardRealtime } from "@/components/dashboard/DashboardRealtimeProvider";
import { StatusBadge } from "@/components/orders/StatusBadge";
import { SEEN_BATCH_MAX, SEEN_BATCH_MS } from "@/lib/constants";
import type { OrderStatusFilter } from "@/lib/validation/dashboard";
import { formatIndianPhoneDisplay } from "@/lib/validation/phone";
import type { OrderSummaryDto } from "@/server/services/ordersService";

type StatsSnapshot = {
  new: number;
  newUnviewed: number;
  printing: number;
  completedToday: number;
  cancelledToday: number;
  receivedToday: number;
  timezone: string;
};

type DatePreset = "all" | "today" | "yesterday" | "7d";

function toDateKeyInTimezone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2027";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function formatOrderTime(iso: string, timezone: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  if (diffMs >= 0 && diffMs < 60_000) return "Just now";
  if (diffMs >= 60_000 && diffMs < 3_600_000) {
    return `${Math.floor(diffMs / 60_000)} min ago`;
  }
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: timezone,
  }).format(date);
}

export function OrdersWorkspace({
  initialOrders,
  initialNextCursor,
  initialStats,
  initialStatus,
  initialQuery,
}: {
  initialOrders: OrderSummaryDto[];
  initialNextCursor: string | null;
  initialStats: StatsSnapshot;
  initialStatus: OrderStatusFilter;
  initialQuery: string;
}) {
  const router = useRouter();
  const { registerSyncHandler, setUnviewedCount } = useDashboardRealtime();
  const [orders, setOrders] = useState<OrderSummaryDto[]>(initialOrders);
  const [stats, setStats] = useState<StatsSnapshot>(initialStats);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>(initialStatus);
  const [searchText, setSearchText] = useState(initialQuery);
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingBannerCount, setPendingBannerCount] = useState(0);

  const reportedSeenIdsRef = useRef<Set<string>>(new Set());
  const knownOrderIdsRef = useRef<Set<string>>(new Set(initialOrders.map((o) => o.id)));
  const statsRef = useRef<StatsSnapshot>(initialStats);
  const filterStateRef = useRef({
    status: initialStatus,
    q: initialQuery,
    preset: "all" as DatePreset,
  });

  useEffect(() => {
    statsRef.current = stats;
    setUnviewedCount(stats.newUnviewed);
  }, [stats, setUnviewedCount]);

  useEffect(() => {
    filterStateRef.current = {
      status: statusFilter,
      q: searchText,
      preset: datePreset,
    };
  }, [statusFilter, searchText, datePreset]);

  const markVisibleOrdersSeen = useCallback((items: readonly OrderSummaryDto[]) => {
    const unseen = items
      .map((o) => o.id)
      .filter((id) => !reportedSeenIdsRef.current.has(id))
      .slice(0, SEEN_BATCH_MAX);
    if (unseen.length === 0) return;

    for (const id of unseen) {
      reportedSeenIdsRef.current.add(id);
    }

    setTimeout(() => {
      void apiFetch("/api/dashboard/orders/seen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderIds: unseen }),
      }).catch(() => undefined);
    }, SEEN_BATCH_MS);
  }, []);

  useEffect(() => {
    markVisibleOrdersSeen(orders);
  }, [orders, markVisibleOrdersSeen]);

  const fetchOrders = useCallback(
    async (params: {
      status: OrderStatusFilter;
      q: string;
      preset: DatePreset;
      cursor?: string;
      append?: boolean;
    }) => {
      if (params.append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setErrorMsg(null);

      try {
        const sp = new URLSearchParams();
        sp.set("status", params.status);
        if (params.q.trim()) sp.set("q", params.q.trim());
        if (params.cursor) sp.set("cursor", params.cursor);

        const now = new Date();
        if (params.preset === "today") {
          const today = toDateKeyInTimezone(now, stats.timezone);
          sp.set("from", today);
          sp.set("to", today);
        } else if (params.preset === "yesterday") {
          const yday = toDateKeyInTimezone(new Date(now.getTime() - 86_400_000), stats.timezone);
          sp.set("from", yday);
          sp.set("to", yday);
        } else if (params.preset === "7d") {
          const from = toDateKeyInTimezone(
            new Date(now.getTime() - 6 * 86_400_000),
            stats.timezone,
          );
          const to = toDateKeyInTimezone(now, stats.timezone);
          sp.set("from", from);
          sp.set("to", to);
        }

        const data = await apiFetch<{
          orders: OrderSummaryDto[];
          nextCursor: string | null;
        }>(`/api/dashboard/orders?${sp.toString()}`);

        setOrders((prev) => {
          const nextList = params.append
            ? mergeOrdersByVersion(prev, [...prev, ...data.orders])
            : mergeOrdersByVersion(prev, data.orders);
          for (const order of data.orders) {
            knownOrderIdsRef.current.add(order.id);
          }
          return nextList;
        });
        setNextCursor(data.nextCursor);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Could not load orders.");
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [stats.timezone],
  );

  useEffect(() => {
    return registerSyncHandler(async () => {
      const current = filterStateRef.current;
      const isDefaultUnfiltered =
        current.status === "active" && current.q.trim().length === 0 && current.preset === "all";

      const sp = new URLSearchParams();
      sp.set("status", current.status);
      if (current.q.trim()) sp.set("q", current.q.trim());

      const [ordersData, freshStats] = await Promise.all([
        apiFetch<{ orders: OrderSummaryDto[]; nextCursor: string | null }>(
          `/api/dashboard/orders?${sp.toString()}`,
        ),
        apiFetch<StatsSnapshot>("/api/dashboard/stats"),
      ]);

      const previousNewUnviewed = statsRef.current.newUnviewed;
      setStats(freshStats);

      const newlyArrived = ordersData.orders.filter(
        (order) => !knownOrderIdsRef.current.has(order.id),
      );
      for (const order of ordersData.orders) {
        knownOrderIdsRef.current.add(order.id);
      }

      const deltaNew = Math.max(newlyArrived.length, freshStats.newUnviewed - previousNewUnviewed);

      if (deltaNew > 0) {
        playNewOrderChime();
        const leadOrder = newlyArrived[0];
        toast.info(
          leadOrder
            ? `New order ${leadOrder.orderNumber} from ${leadOrder.customerName}`
            : `${deltaNew} new ${deltaNew === 1 ? "order" : "orders"} received`,
          leadOrder
            ? {
                action: {
                  label: "Open",
                  onClick: () => router.push(`/dashboard/orders/${leadOrder.id}`),
                },
              }
            : undefined,
        );
      }

      const scrolledDown = typeof window !== "undefined" && window.scrollY > 120;
      if (deltaNew > 0 && (!isDefaultUnfiltered || scrolledDown)) {
        setPendingBannerCount((prev) => prev + deltaNew);
      }

      if (!scrolledDown || isDefaultUnfiltered) {
        setOrders((prev) => mergeOrdersByVersion(prev, ordersData.orders));
        setNextCursor(ordersData.nextCursor);
      }
    });
  }, [registerSyncHandler, router]);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstMountRef = useRef(true);

  useEffect(() => {
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void fetchOrders({ status: statusFilter, q: searchText, preset: datePreset });
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchText, statusFilter, datePreset, fetchOrders]);

  const activeCount = stats.new + stats.printing;
  const tabs: { key: OrderStatusFilter; label: string; count?: number }[] = [
    { key: "active", label: "Active", count: activeCount },
    { key: "NEW", label: "New", count: stats.new },
    { key: "PRINTING", label: "Printing", count: stats.printing },
    { key: "COMPLETED", label: "Completed" },
    { key: "CANCELLED", label: "Cancelled" },
    { key: "all", label: "All" },
  ];

  const hasFilters =
    statusFilter !== "active" || searchText.trim().length > 0 || datePreset !== "all";

  return (
    <div className="space-y-4">
      {pendingBannerCount > 0 ? (
        <div className="sticky top-20 z-20 flex justify-center">
          <button
            type="button"
            onClick={() => {
              setPendingBannerCount(0);
              setStatusFilter("active");
              setSearchText("");
              setDatePreset("all");
              if (typeof window !== "undefined") {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
              void fetchOrders({ status: "active", q: "", preset: "all" });
            }}
            className="qx-dash-dialog-enter inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-[#1d4ed8]"
          >
            <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
            <span>
              {pendingBannerCount} new {pendingBannerCount === 1 ? "order" : "orders"} · Show
            </span>
          </button>
        </div>
      ) : null}

      {/* Segmented Status Tabs & Unified Toolbar */}
      <div className="flex flex-col gap-3">
        <div
          role="group"
          aria-label="Filter by order status"
          className="inline-flex w-full flex-wrap items-center gap-1 rounded-2xl border border-[rgba(17,19,24,0.09)] bg-[#eceae2] p-1.5 sm:w-auto sm:self-start"
        >
          {tabs.map((tab) => {
            const selected = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={selected}
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all duration-150 ${
                  selected
                    ? "bg-white text-[#111318] shadow-xs"
                    : "text-[#4b5262] hover:bg-white/60 hover:text-[#111318]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined ? (
                  <span
                    className={`qx-dash-mono rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                      selected
                        ? "bg-[#2563EB] text-white"
                        : "bg-[rgba(17,19,24,0.07)] text-[#4b5262]"
                    }`}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="qx-dash-card flex flex-col gap-2 rounded-2xl p-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#666d7d]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (debounceRef.current) clearTimeout(debounceRef.current);
                  void fetchOrders({ status: statusFilter, q: searchText, preset: datePreset });
                }
              }}
              placeholder="Search order no., name or phone"
              aria-label="Search orders"
              className="h-10 w-full rounded-xl bg-[#faf9f6] pr-9 pl-10 text-sm text-[#111318] placeholder:text-[#8b95a6] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none"
            />
            {searchText.length > 0 ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchText("")}
                className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#666d7d] hover:bg-[#eceae2] hover:text-[#111318]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="relative shrink-0">
            <CalendarDays
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#666d7d]"
              aria-hidden="true"
            />
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DatePreset)}
              aria-label="Filter by date"
              className="h-10 w-full rounded-xl border border-[rgba(17,19,24,0.09)] bg-[#faf9f6] pr-8 pl-9 text-sm font-medium text-[#111318] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none sm:w-44"
            >
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="7d">Last 7 days</option>
            </select>
          </div>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm font-medium text-red-800"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() =>
              void fetchOrders({ status: statusFilter, q: searchText, preset: datePreset })
            }
            className="rounded-full bg-red-700 px-3 py-1 text-xs font-semibold text-white hover:bg-red-800"
          >
            Try again
          </button>
        </div>
      ) : null}

      {!isLoading && orders.length === 0 ? (
        <div className="qx-dash-card qx-dash-crop rounded-2xl px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] text-[#4b5262]">
            <Inbox className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="qx-dash-display mt-3.5 text-base font-semibold text-[#111318]">
            {hasFilters ? "No matching orders" : "No active orders right now"}
          </p>
          <p className="mt-1 text-sm text-[#666d7d]">
            {hasFilters
              ? "No orders match these filters."
              : "No orders waiting. New orders appear here automatically."}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("active");
                setSearchText("");
                setDatePreset("all");
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
            >
              <span>Clear filters</span>
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="qx-dash-card hidden overflow-hidden rounded-2xl md:block">
            <table className="w-full text-left text-sm">
              <thead className="qx-dash-mono border-b border-[rgba(17,19,24,0.08)] bg-[#faf9f6] text-[11px] font-medium tracking-[0.1em] text-[#666d7d] uppercase">
                <tr>
                  <th className="px-5 py-3.5">Order</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Phone</th>
                  <th className="px-4 py-3.5">Files</th>
                  <th className="px-4 py-3.5">Received</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(17,19,24,0.07)]">
                {orders.map((order, idx) => (
                  <tr
                    key={order.id}
                    style={{ "--qx-idx": Math.min(idx, 6) } as React.CSSProperties}
                    onClick={() => router.push(`/dashboard/orders/${order.id}`)}
                    className={`qx-dash-stagger-item group cursor-pointer transition-colors hover:bg-[#faf9f6] ${
                      order.isUnviewed
                        ? "border-l-4 border-l-[#2563EB] bg-blue-50/30 font-semibold"
                        : ""
                    }`}
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="qx-dash-mono rounded-lg border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] px-2.5 py-1 text-xs font-semibold text-[#111318]">
                        {order.orderNumber}
                      </span>
                      {order.isUnviewed ? (
                        <span className="ml-2 rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
                          New
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-[#111318]">{order.customerName}</td>
                    <td className="qx-dash-mono px-4 py-3.5 text-xs whitespace-nowrap text-[#4b5262]">
                      {formatIndianPhoneDisplay(order.customerPhone)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="qx-dash-mono rounded-md bg-[#f2f0e9] px-2 py-0.5 text-xs font-medium text-[#111318]">
                        {order.fileCount}
                      </span>
                      {!order.filesAvailable ? (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs text-[#666d7d]">
                          <FileX className="h-3.5 w-3.5" aria-hidden="true" />
                          Expired
                        </span>
                      ) : null}
                    </td>
                    <td className="qx-dash-mono px-4 py-3.5 text-xs whitespace-nowrap text-[#666d7d]">
                      {formatOrderTime(order.submittedAt, stats.timezone)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/dashboard/orders/${order.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-3 py-1 text-xs font-semibold text-[#111318] transition-colors group-hover:border-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-white"
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {orders.map((order, idx) => (
              <Link
                key={order.id}
                href={`/dashboard/orders/${order.id}`}
                style={{ "--qx-idx": Math.min(idx, 6) } as React.CSSProperties}
                className={`qx-dash-card-interactive qx-dash-stagger-item block rounded-2xl p-4 ${
                  order.isUnviewed ? "border-l-4 border-l-[#2563EB]" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="qx-dash-mono rounded-lg border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] px-2 py-0.5 text-xs font-bold text-[#111318]">
                      {order.orderNumber}
                    </span>
                    {order.isUnviewed ? (
                      <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-semibold text-white uppercase">
                        New
                      </span>
                    ) : null}
                  </div>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-2.5 text-sm font-semibold text-[#111318]">
                  {order.customerName} · {order.fileCount}{" "}
                  {order.fileCount === 1 ? "file" : "files"} ·{" "}
                  {formatOrderTime(order.submittedAt, stats.timezone)}
                </p>
                <p className="qx-dash-mono mt-1 text-xs text-[#666d7d]">
                  {formatIndianPhoneDisplay(order.customerPhone)}
                </p>
              </Link>
            ))}
          </div>

          {nextCursor ? (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={() =>
                  void fetchOrders({
                    status: statusFilter,
                    q: searchText,
                    preset: datePreset,
                    cursor: nextCursor,
                    append: true,
                  })
                }
                className="qx-dash-card-interactive rounded-full px-5 py-2 text-xs font-semibold text-[#111318] disabled:opacity-60"
              >
                {isLoadingMore ? "Loading…" : "Load more"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
