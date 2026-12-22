"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Check, CircleCheck, Copy, FileText, ShieldCheck } from "lucide-react";
import { loadReceipt, type SavedReceipt } from "@/client/submissionSession";

const NOOP_SUBSCRIBE = () => () => undefined;

export function ReceiptCard({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  const receiptJson = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => JSON.stringify(loadReceipt(slug)),
    () => "__SSR__",
  );

  const isLoading = receiptJson === "__SSR__";
  const receipt: SavedReceipt | null = isLoading
    ? null
    : (JSON.parse(receiptJson) as SavedReceipt | null);

  const handleCopy = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.orderNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable; order number is visible on screen
    }
  };

  if (isLoading) {
    return (
      <div className="qx-cust-card rounded-2xl p-6">
        <div className="h-5 w-44 animate-pulse rounded bg-[#eceae2]" />
        <div className="mt-4 h-24 animate-pulse rounded-xl bg-[#f7f6f2]" />
      </div>
    );
  }

  if (receipt === null) {
    return (
      <section className="qx-cust-card qx-cust-crop qx-cust-crop-light qx-cust-enter space-y-4 rounded-2xl p-6 sm:p-7">
        <div className="flex items-center gap-2.5 text-emerald-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50">
            <CircleCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="qx-cust-line-rise text-xl font-bold tracking-tight text-[#111318]">
            Your files have been sent
          </h1>
        </div>
        <p className="text-sm text-[#4b5262]">If you need help, ask at the counter.</p>
        <p className="text-xs text-[#666d7d]">
          Files are deleted automatically after printing.{" "}
          <Link href="/privacy" className="font-medium text-[#2563EB] underline">
            Privacy details
          </Link>
        </p>
        <Link
          href={`/s/${slug}`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#111318] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB]"
        >
          <span>Send more files</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    );
  }

  const formattedTime = new Intl.DateTimeFormat("en-IN", {
    timeStyle: "short",
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(new Date(receipt.submittedAt));

  return (
    <section className="qx-cust-card qx-cust-enter overflow-hidden rounded-2xl">
      {/* Obsidian Ticket Top Band */}
      <div className="relative bg-[#0a0d12] p-6 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 right-0 h-32 w-32 rounded-full bg-emerald-500/20 blur-2xl"
        />
        <div className="relative z-10 flex items-center gap-3">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
            <CircleCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-emerald-300 uppercase">
              Print Ticket Confirmed
            </p>
            <h1 className="qx-cust-line-rise mt-0.5 text-xl font-bold tracking-tight text-white">
              Sent to {receipt.storeName}
            </h1>
          </div>
        </div>
      </div>

      {/* Perforated Divider */}
      <div className="qx-cust-perforation border-t border-dashed border-[rgba(17,19,24,0.16)] bg-white" />

      {/* Ticket Stub Body */}
      <div className="space-y-5 p-6">
        <div className="rounded-2xl border border-[rgba(17,19,24,0.1)] bg-[#faf9f6] p-5 text-center">
          <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#666d7d] uppercase">
            Your order number
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
            <span className="font-mono text-3xl font-bold tracking-wider whitespace-nowrap text-[#111318] tabular-nums sm:text-4xl">
              {receipt.orderNumber}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy order number"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.14)] bg-white px-3 text-xs font-semibold text-[#111318] shadow-xs transition-colors hover:bg-[#f2f0e9]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
          <p className="mt-2.5 text-sm text-[#4b5262]">
            Show this number at the counter to collect your prints.
          </p>
        </div>

        <div className="rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-4">
          <p className="font-mono text-xs font-medium text-[#4b5262] tabular-nums">
            {receipt.fileCount} {receipt.fileCount === 1 ? "file" : "files"} · {formattedTime}
          </p>
          {receipt.fileNames.length > 0 ? (
            <ul className="mt-2.5 space-y-1.5 text-sm text-[#111318]">
              {receipt.fileNames.map((name, idx) => (
                <li key={`${name}-${idx}`} className="flex items-center gap-2 truncate">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" aria-hidden="true" />
                  <span className="truncate font-medium">{name}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(17,19,24,0.08)] pt-4">
          <p className="inline-flex items-center gap-1.5 text-xs text-[#666d7d]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" aria-hidden="true" />
            <span>
              Auto-deleted after printing ·{" "}
              <Link href="/privacy" className="font-medium text-[#2563EB] underline">
                Privacy details
              </Link>
            </span>
          </p>
          <Link
            href={`/s/${slug}`}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#111318] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
          >
            <span>Send more files</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
