import { CircleCheck, CircleDot, CircleX, Printer } from "lucide-react";
import { getStatusLabel, type OrderStatus } from "@/lib/domain/orderStatus";

export function StatusBadge({ status }: { status: OrderStatus }) {
  const label = getStatusLabel(status);

  switch (status) {
    case "NEW":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/90 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#1e40af]">
          <CircleDot className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case "PRINTING":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
          <Printer className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case "COMPLETED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
          <CircleCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case "CANCELLED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.12)] bg-[#f2f0e9] px-2.5 py-0.5 text-xs font-semibold text-[#4b5262]">
          <CircleX className="h-3.5 w-3.5 shrink-0 text-[#666d7d]" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
  }
}
