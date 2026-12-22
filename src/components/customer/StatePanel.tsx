import Link from "next/link";
import { CircleAlert, MapPin, PauseCircle } from "lucide-react";

export function StatePanel({
  variant,
  storeName,
  address,
}: {
  variant: "not-found" | "paused" | "unavailable";
  storeName?: string | null;
  address?: string | null;
}) {
  if (variant === "not-found") {
    return (
      <section className="qx-cust-card qx-cust-crop qx-cust-crop-light qx-cust-enter rounded-2xl p-7 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] text-[#4b5262]">
          <CircleAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="qx-cust-line-rise mt-4 text-xl font-bold tracking-tight text-[#111318]">
          We couldn&apos;t find this store
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#4b5262]">
          Please scan the QR code at the shop again, or ask the staff for help.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center justify-center rounded-full border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] px-4 py-2 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#eceae2]"
        >
          Back to QR Xerox
        </Link>
      </section>
    );
  }

  if (variant === "paused") {
    return (
      <section className="qx-cust-card qx-cust-crop qx-cust-crop-light qx-cust-enter overflow-hidden rounded-2xl">
        {storeName || address ? (
          <div className="bg-[#0a0d12] p-5 text-[#f5f6f8] sm:p-6">
            {storeName ? (
              <h1 className="qx-cust-line-rise text-xl font-bold tracking-tight text-white">
                {storeName}
              </h1>
            ) : null}
            {address ? (
              <p className="mt-1.5 flex items-start gap-1.5 text-sm whitespace-pre-line text-[#cbd5e1]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#60a5fa]" aria-hidden="true" />
                <span>{address}</span>
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-3 rounded-xl border border-amber-300/80 bg-amber-50/90 p-4 text-amber-950">
            <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Not accepting uploads right now</p>
              <p className="mt-1 text-sm text-amber-900">Please ask at the counter.</p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="qx-cust-card qx-cust-crop qx-cust-crop-light qx-cust-enter rounded-2xl p-7 text-center sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] text-[#4b5262]">
        <CircleAlert className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="qx-cust-line-rise mt-4 text-xl font-bold tracking-tight text-[#111318]">
        This store is not available
      </h1>
      <p className="mt-2 text-sm text-[#4b5262]">Please ask at the counter.</p>
    </section>
  );
}
