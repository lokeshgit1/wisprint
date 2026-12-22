import Link from "next/link";
import { ArrowLeft, EyeOff, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { PRIVACY_NOTICE_VERSION } from "@/lib/constants";
import { messages } from "@/lib/copy/messages.en";
import "../s/customer.css";

const DEFAULT_SUPPORT_EMAIL = "wisboxcloud@gmail.com";

export default function PrivacyPage() {
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || DEFAULT_SUPPORT_EMAIL;

  return (
    <div className="qx-cust-page">
      <div className="border-b border-[rgba(17,19,24,0.08)] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111318] transition-colors hover:text-[#2563EB]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{messages.brand.name}</span>
          </Link>
          <span className="font-mono text-[11px] text-[#666d7d]">
            Notice v{PRIVACY_NOTICE_VERSION}
          </span>
        </div>
      </div>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <header className="qx-cust-crop qx-cust-crop-dark qx-cust-enter rounded-2xl border border-white/10 bg-[#0a0d12] p-6 text-[#f5f6f8] shadow-[0_22px_48px_-18px_rgba(10,13,18,0.4)] sm:p-8">
          <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-[#60a5fa] uppercase">
            Privacy Architecture
          </p>
          <h1 className="qx-cust-line-rise mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Privacy and file retention
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#b4bcc9]">
            Your documents go only to the print counter whose QR you scanned, and are cleaned up
            automatically on strict timers.
          </p>

          {/* Visual Retention Schedule Strip */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
              <p className="font-mono text-lg font-bold text-white">72h</p>
              <p className="mt-0.5 text-[11px] text-[#98a2b3]">After completion</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
              <p className="font-mono text-lg font-bold text-white">24h</p>
              <p className="mt-0.5 text-[11px] text-[#98a2b3]">After cancellation</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
              <p className="font-mono text-lg font-bold text-white">7d</p>
              <p className="mt-0.5 text-[11px] text-[#98a2b3]">Maximum file cap</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
              <p className="font-mono text-lg font-bold text-white">90d</p>
              <p className="mt-0.5 text-[11px] text-[#98a2b3]">Customer PII scrub</p>
            </div>
          </div>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          <section className="qx-cust-card qx-cust-enter rounded-2xl p-6 text-sm leading-relaxed">
            <div className="flex items-center gap-2.5 text-[#111318]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-semibold">What we collect</h2>
            </div>
            <p className="mt-3 text-[#4b5262]">
              When you scan a shop&apos;s QR code, we collect your name, mobile number, the files
              you choose to print, and optional print preferences or instructions. We also compute a
              one-way hashed network identifier for rate limiting and abuse prevention. No customer
              account or GPS location is collected.
            </p>
          </section>

          <section className="qx-cust-card qx-cust-enter rounded-2xl p-6 text-sm leading-relaxed">
            <div className="flex items-center gap-2.5 text-[#111318]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-semibold">Who sees your files</h2>
            </div>
            <p className="mt-3 text-[#4b5262]">
              Only the shop whose QR code you scanned can view and download your files to print your
              order. Platform support accesses order metadata only during support incidents, and
              every access is recorded.
            </p>
          </section>
        </div>

        <section className="qx-cust-card qx-cust-crop qx-cust-crop-light qx-cust-enter space-y-5 rounded-2xl p-6 text-sm leading-relaxed">
          <div>
            <div className="flex items-center gap-2.5 text-[#111318]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f7f6f2] text-[#111318]">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-semibold">How long data is kept</h2>
            </div>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[#4b5262]">
              <li>Uploaded files: deleted automatically 72 hours after order completion.</li>
              <li>Cancelled orders: deleted automatically 24 hours after cancellation.</li>
              <li>
                Maximum file cap: all uploaded files are deleted at most 7 days after submission.
              </li>
              <li>Customer name, phone and instructions: scrubbed 90 days after submission.</li>
            </ul>
          </div>

          <div className="border-t border-[rgba(17,19,24,0.08)] pt-4">
            <div className="flex items-center gap-2.5 text-[#111318]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f7f6f2] text-[#111318]">
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-semibold">What we never do</h2>
            </div>
            <p className="mt-2.5 text-[#4b5262]">
              We never sell your data, never use your phone number for marketing, and never share
              your documents with other shops.
            </p>
          </div>

          <div className="border-t border-[rgba(17,19,24,0.08)] pt-4">
            <h2 className="text-base font-semibold text-[#111318]">Early deletion requests</h2>
            <p className="mt-2 text-[#4b5262]">
              Ask the print shop counter to mark or cancel your order, or email{" "}
              <a
                href={`mailto:${supportEmail}?subject=Early%20Deletion%20Request`}
                className="font-medium text-[#2563EB] underline underline-offset-2 hover:text-[#1d4ed8]"
              >
                {supportEmail}
              </a>{" "}
              with your order number (for example{" "}
              <span className="rounded bg-[#f7f6f2] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#111318]">
                XR-7K4P2M
              </span>
              ) to request immediate removal.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
