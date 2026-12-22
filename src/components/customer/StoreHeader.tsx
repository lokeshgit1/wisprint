import { MapPin, Phone, ShieldCheck } from "lucide-react";
import { formatIndianPhoneDisplay } from "@/lib/validation/phone";
import type { PublicStorePayload } from "@/server/services/publicStoreService";

export function StoreHeader({ store }: { store: PublicStorePayload["store"] }) {
  const initial = (store.name?.trim().charAt(0) || "Q").toUpperCase();

  return (
    <header className="qx-cust-crop qx-cust-crop-dark qx-cust-enter relative overflow-hidden rounded-2xl border border-white/10 bg-[#0a0d12] p-5 text-[#f5f6f8] shadow-[0_22px_48px_-18px_rgba(10,13,18,0.45)] sm:p-6">
      {/* Decorative architectural dot glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-[#2563EB]/20 blur-2xl"
      />

      {/* Lightweight CSS 3D Floating Document Stack accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-5 bottom-4 hidden sm:block"
      >
        <div className="relative h-14 w-12">
          <div className="qx-cust-sheet-float absolute inset-0 rounded-lg border border-white/15 bg-white/10" />
          <div className="qx-cust-sheet-float-front absolute inset-0 translate-x-1.5 -translate-y-1 rounded-lg border border-white/25 bg-[#18202d] p-2 shadow-lg">
            <span className="block h-1 w-5 rounded-full bg-[#60a5fa]" />
            <span className="mt-1.5 block h-1 w-7 rounded-full bg-white/30" />
            <span className="mt-1 block h-1 w-6 rounded-full bg-white/20" />
          </div>
        </div>
      </div>

      {/* Live Counter Badge Rail */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
          <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
            <span className="qx-cust-live-dot absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
          </span>
          Accepting print files
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#b4bcc9]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#60a5fa]" aria-hidden="true" />
          <span>Auto-deletes after printing</span>
        </span>
      </div>

      {/* Store Identity Row */}
      <div className="relative z-10 mt-4 flex items-start gap-3.5 pr-0 sm:pr-16">
        {store.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={store.logoUrl}
            alt=""
            width={56}
            height={56}
            className="h-14 w-14 shrink-0 rounded-xl border border-white/15 bg-white object-contain p-1 shadow-xs"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-[#2563EB] to-[#1d4ed8] text-xl font-bold text-white shadow-sm"
          >
            {initial}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="qx-cust-line-rise text-xl font-bold tracking-[-0.025em] text-white sm:text-2xl">
            {store.name}
          </h1>
          {store.address ? (
            <p className="mt-1.5 flex items-start gap-1.5 text-sm leading-snug whitespace-pre-line text-[#cbd5e1]">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#60a5fa]" aria-hidden="true" />
              <span>{store.address}</span>
            </p>
          ) : null}
          {store.phone ? (
            <div className="mt-2.5">
              <a
                href={`tel:${store.phone}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-xs font-medium text-white tabular-nums transition-colors hover:bg-white/15"
              >
                <Phone className="h-3 w-3 text-[#60a5fa]" aria-hidden="true" />
                <span>{formatIndianPhoneDisplay(store.phone)}</span>
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
