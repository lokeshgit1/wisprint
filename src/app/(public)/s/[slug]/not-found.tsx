import Link from "next/link";
import { StatePanel } from "@/components/customer/StatePanel";
import "../customer.css";

export default function PublicStoreNotFound() {
  return (
    <div className="qx-cust-page">
      <div className="border-b border-[rgba(17,19,24,0.08)] bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex h-11 max-w-[600px] items-center justify-between px-4 text-xs">
          <Link href="/" className="inline-flex items-center gap-2 font-semibold text-[#111318]">
            <span
              className="grid h-4 w-4 grid-cols-2 grid-rows-2 gap-0.5 rounded-[3px] bg-[#0a0d12] p-0.5"
              aria-hidden="true"
            >
              <span className="rounded-[1px] border border-white/80" />
              <span className="rounded-[1px] border border-white/80" />
              <span className="rounded-[1px] border border-white/80" />
              <span className="rounded-[1px] bg-[#2563EB]" />
            </span>
            <span>QR Xerox</span>
          </Link>
        </div>
      </div>
      <main className="mx-auto max-w-[600px] px-4 py-12">
        <StatePanel variant="not-found" />
      </main>
    </div>
  );
}
