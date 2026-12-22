"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleCheck,
  CircleDot,
  CircleX,
  Copy,
  Download,
  Eye,
  FileText,
  FileX,
  FolderDown,
  Image as ImageIcon,
  Pencil,
  Phone,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiFetch } from "@/client/apiFetch";
import { buildAndSaveZip, downloadFilesSequentially } from "@/client/zipBuilder";
import { StatusBadge } from "@/components/orders/StatusBadge";
import { getErrorMessage } from "@/lib/copy/messages.en";
import { CANCEL_REASON_PRESETS, getStatusLabel, type OrderStatus } from "@/lib/domain/orderStatus";
import {
  formatCompactPrintPreferences,
  resolveFilePrintSettings,
} from "@/lib/domain/printPreferences";
import { formatIndianPhoneDisplay } from "@/lib/validation/phone";
import type { OrderDetailDto } from "@/server/services/ordersService";

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDateTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(iso));
}

function OrderWorkflowStepper({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-[rgba(17,19,24,0.12)] bg-[#f2f0e9] px-3 py-1.5 text-xs font-medium text-[#4b5262]">
        <CircleX className="h-3.5 w-3.5 text-[#666d7d]" aria-hidden="true" />
        <span>Order cancelled · files auto-purge after 24 hours</span>
      </div>
    );
  }

  const stepIndex = status === "NEW" ? 0 : status === "PRINTING" ? 1 : 2;
  const steps = [
    { label: "Received", icon: CircleDot },
    { label: "Printing", icon: Printer },
    { label: "Completed", icon: CircleCheck },
  ];

  return (
    <div
      aria-label="Order workflow progress"
      className="flex items-center gap-2 rounded-2xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] px-3.5 py-2"
    >
      {steps.map((step, idx) => {
        const Icon = step.icon;
        const done = idx <= stepIndex;
        const active = idx === stepIndex;
        return (
          <div key={step.label} className="flex items-center gap-2">
            {idx > 0 ? (
              <span
                className={`h-0.5 w-6 rounded-full transition-colors sm:w-10 ${
                  idx <= stepIndex ? "bg-[#2563EB]" : "bg-[rgba(17,19,24,0.12)]"
                }`}
                aria-hidden="true"
              />
            ) : null}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#2563EB] text-white shadow-xs"
                  : done
                    ? "bg-blue-50 text-[#1e40af]"
                    : "text-[#8b95a6]"
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{step.label}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function OrderDetailView({
  initialDetail,
  timezone,
  initialFileError,
}: {
  initialDetail: OrderDetailDto;
  timezone: string;
  initialFileError?: string;
}) {
  const router = useRouter();
  const [detail, setDetail] = useState<OrderDetailDto>(initialDetail);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [phoneCopied, setPhoneCopied] = useState(false);

  const [previewFile, setPreviewFile] = useState<{
    id: string;
    name: string;
    mimeType: string;
    url: string;
  } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);
  const [zipFallbackIds, setZipFallbackIds] = useState<string[] | null>(null);
  const [printingFileId, setPrintingFileId] = useState<string | null>(null);
  const [editingFileId, setEditingFileId] = useState<string | null>(null);
  const activePrintCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      activePrintCleanupRef.current?.();
      activePrintCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    void apiFetch(`/api/dashboard/orders/${detail.order.id}/viewed`, {
      method: "POST",
    }).catch(() => undefined);
  }, [detail.order.id]);

  useEffect(() => {
    if (initialFileError) {
      toast.error(getErrorMessage(initialFileError));
    }
  }, [initialFileError]);

  const refreshDetail = async () => {
    try {
      const fresh = await apiFetch<OrderDetailDto>(`/api/dashboard/orders/${detail.order.id}`);
      setDetail(fresh);
      router.refresh();
    } catch {
      router.refresh();
    }
  };

  const handleTransition = async (nextStatus: OrderStatus, reason?: string) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    try {
      await apiFetch(`/api/dashboard/orders/${detail.order.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedStatus: detail.order.status,
          status: nextStatus,
          ...(nextStatus === "CANCELLED" && reason?.trim() ? { cancelReason: reason.trim() } : {}),
        }),
      });
      setCancelOpen(false);
      toast.success(`Marked as ${getStatusLabel(nextStatus).toLowerCase()}`);
      await refreshDetail();
    } catch (err) {
      if (err instanceof ApiError && err.code === "STATUS_CONFLICT") {
        const currentStatus = err.details?.currentStatus as OrderStatus | undefined;
        if (currentStatus === nextStatus) {
          setCancelOpen(false);
          await refreshDetail();
          return;
        }
        toast.info(
          `Already changed to ${currentStatus ? getStatusLabel(currentStatus) : "another status"}`,
        );
        await refreshDetail();
        return;
      }
      toast.error(err instanceof Error ? err.message : getErrorMessage("INTERNAL"));
    } finally {
      setIsTransitioning(false);
    }
  };

  const handlePreview = async (fileId: string) => {
    setPreviewError(null);
    try {
      const data = await apiFetch<{
        url: string;
        mimeType: string;
        name: string;
      }>(`/api/dashboard/orders/${detail.order.id}/files/${fileId}/preview`);
      setPreviewFile({ id: fileId, name: data.name, mimeType: data.mimeType, url: data.url });
    } catch (err) {
      if (err instanceof ApiError && err.code === "FILE_EXPIRED") {
        toast.error(getErrorMessage("FILE_EXPIRED"));
        await refreshDetail();
        return;
      }
      setPreviewError("Preview not available. Download the file instead.");
    }
  };

  const handleDirectPrint = async (file: OrderDetailDto["files"][number]) => {
    if (printingFileId) return;
    setPrintingFileId(file.id);
    try {
      const data = await apiFetch<{ url: string; mimeType: string; name: string }>(
        `/api/dashboard/orders/${detail.order.id}/files/${file.id}/preview`,
      );

      const fileRes = await fetch(data.url);
      if (!fileRes.ok) {
        throw new Error(`Could not fetch file (${fileRes.status})`);
      }

      const rawBlob = await fileRes.blob();
      const mime = data.mimeType || file.mimeType || rawBlob.type;
      const typedBlob = rawBlob.type === mime ? rawBlob : new Blob([rawBlob], { type: mime });
      const fileBlobUrl = URL.createObjectURL(typedBlob);

      let printFrameSrc = fileBlobUrl;
      let wrapperBlobUrl: string | null = null;

      if (mime !== "application/pdf") {
        const escapedTitle = data.name.replace(/[<>&"']/g, "");
        const html = `<!doctype html><html><head><title>${escapedTitle}</title><style>@page{margin:10mm;}html,body{margin:0;padding:0;background:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;}img{max-width:100%;max-height:100vh;object-fit:contain;}</style></head><body><img src="${fileBlobUrl}" alt="${escapedTitle}" /></body></html>`;
        wrapperBlobUrl = URL.createObjectURL(new Blob([html], { type: "text/html" }));
        printFrameSrc = wrapperBlobUrl;
      }

      activePrintCleanupRef.current?.();

      const iframe = document.createElement("iframe");
      iframe.setAttribute("aria-hidden", "true");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "1px";
      iframe.style.height = "1px";
      iframe.style.opacity = "0";
      iframe.style.border = "0";
      iframe.style.pointerEvents = "none";

      let cleaned = false;
      let safetyTimer: ReturnType<typeof setTimeout> | null = null;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        if (safetyTimer) clearTimeout(safetyTimer);
        iframe.remove();
        URL.revokeObjectURL(fileBlobUrl);
        if (wrapperBlobUrl) URL.revokeObjectURL(wrapperBlobUrl);
        if (activePrintCleanupRef.current === cleanup) {
          activePrintCleanupRef.current = null;
        }
      };
      activePrintCleanupRef.current = cleanup;
      safetyTimer = setTimeout(cleanup, 60_000);

      iframe.onload = () => {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          toast.error("Could not open print dialog. Use Preview or Download instead.");
          return;
        }
        win.addEventListener("afterprint", cleanup, { once: true });
        setTimeout(() => {
          try {
            win.focus();
            win.print();
          } catch {
            cleanup();
            window.open(data.url, "_blank", "noopener,noreferrer");
          }
        }, 150);
      };

      iframe.src = printFrameSrc;
      document.body.appendChild(iframe);

      const resolvedPrint = resolveFilePrintSettings(detail.order.preferences, {
        ...(file.preferences ?? {}),
        instructions: file.instructions ?? null,
      });
      const compact = formatCompactPrintPreferences(resolvedPrint);
      const printNotice = [compact, resolvedPrint.instructions].filter(Boolean).join(" — ");
      if (printNotice) {
        toast.info(`Print settings: ${printNotice}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not print file.");
    } finally {
      setPrintingFileId(null);
    }
  };

  const handleEditExternal = async (fileId: string) => {
    if (editingFileId) return;
    setEditingFileId(fileId);
    try {
      const data = await apiFetch<{ url: string }>(
        `/api/dashboard/orders/${detail.order.id}/files/${fileId}/preview`,
      );
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open file for editing.");
    } finally {
      setEditingFileId(null);
    }
  };

  const handleDownloadAll = async () => {
    setZipFallbackIds(null);
    try {
      const manifest = await apiFetch<{
        zipName: string;
        files: { fileId: string; name: string; url: string; size: number }[];
      }>(`/api/dashboard/orders/${detail.order.id}/download-all`);

      setZipProgress({ done: 0, total: manifest.files.length });
      try {
        await buildAndSaveZip({
          zipName: manifest.zipName,
          files: manifest.files,
          onProgress: (done, total) => setZipProgress({ done, total }),
        });
      } catch {
        setZipFallbackIds(manifest.files.map((f) => f.fileId));
        toast.error("Could not bundle ZIP in browser. Use sequential download below.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed. Try again.");
    } finally {
      setZipProgress(null);
    }
  };

  const { order, files, history, allowedTransitions } = detail;
  const availableFiles = files.filter((f) => f.available);
  const hasExplicitPrefs =
    order.preferences.printMode !== "unspecified" ||
    order.preferences.sides !== "unspecified" ||
    order.preferences.copies !== 1;
  const customerInitial = order.customerName.trim().charAt(0).toUpperCase() || "C";

  return (
    <div className="space-y-6 pb-20 lg:pb-6">
      {/* Top Ticket Banner */}
      <div className="qx-dash-card qx-dash-crop rounded-2xl p-5 sm:p-6">
        <Link
          href="/dashboard/orders"
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] px-3 py-1 text-xs font-semibold text-[#4b5262] transition-colors hover:bg-[#eceae2] hover:text-[#111318]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Orders</span>
        </Link>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="qx-dash-mono qx-dash-line-rise text-2xl font-bold tracking-wider text-[#111318] sm:text-3xl">
                {order.orderNumber}
              </h1>
              <StatusBadge status={order.status} />
            </div>
            <p className="qx-dash-mono text-xs text-[#666d7d]">
              Received {formatDateTime(order.submittedAt, timezone)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allowedTransitions.includes("PRINTING") ? (
              <button
                type="button"
                disabled={isTransitioning}
                onClick={() => void handleTransition("PRINTING")}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1d4ed8] disabled:opacity-60"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start printing</span>
              </button>
            ) : null}

            {allowedTransitions.includes("COMPLETED") ? (
              <button
                type="button"
                disabled={isTransitioning}
                onClick={() => void handleTransition("COMPLETED")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                  order.status === "PRINTING"
                    ? "bg-[#2563EB] text-white shadow-xs hover:bg-[#1d4ed8]"
                    : "border border-[rgba(17,19,24,0.12)] bg-white text-[#111318] hover:bg-[#f2f0e9]"
                }`}
              >
                <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark completed</span>
              </button>
            ) : null}

            {allowedTransitions.includes("CANCELLED") ? (
              <button
                type="button"
                disabled={isTransitioning}
                onClick={() => setCancelOpen(true)}
                className="rounded-full border border-red-200 bg-red-50/80 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-60"
              >
                Cancel order
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-5 border-t border-[rgba(17,19,24,0.08)] pt-4">
          <OrderWorkflowStepper status={order.status} />
        </div>
      </div>

      {/* Modal Cancel Order Confirmation */}
      {cancelOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0d12]/50 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-dialog-title"
            className="qx-dash-card qx-dash-dialog-enter w-full max-w-md space-y-4 rounded-2xl p-6 shadow-2xl"
          >
            <div>
              <h2
                id="cancel-dialog-title"
                className="qx-dash-display text-lg font-bold text-[#111318]"
              >
                Cancel order {order.orderNumber}?
              </h2>
              <p className="mt-1 text-sm text-[#4b5262]">
                The customer is not notified. Files are deleted 24 hours after cancelling.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#4b5262] uppercase">
                Reason (optional)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {CANCEL_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCancelReason(preset)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      cancelReason === preset
                        ? "border-[#2563EB] bg-blue-50 text-[#1d4ed8]"
                        : "border-[rgba(17,19,24,0.12)] bg-[#faf9f6] text-[#4b5262] hover:bg-[#eceae2]"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                type="text"
                maxLength={200}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Other reason..."
                className="mt-3 h-10 w-full rounded-xl border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] px-3 text-sm text-[#111318] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isTransitioning}
                onClick={() => setCancelOpen(false)}
                className="rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-4 py-2 text-xs font-semibold text-[#111318] hover:bg-[#f2f0e9]"
              >
                Keep order
              </button>
              <button
                type="button"
                disabled={isTransitioning}
                onClick={() => void handleTransition("CANCELLED", cancelReason)}
                className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isTransitioning ? "Cancelling..." : "Cancel order"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Metadata Rail */}
        <div className="space-y-5 lg:col-span-4">
          <section className="qx-dash-card rounded-2xl p-5">
            <h2 className="qx-dash-mono text-[11px] font-medium tracking-[0.14em] text-[#666d7d] uppercase">
              Customer
            </h2>
            <div className="mt-3 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="qx-dash-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111318] text-base font-bold text-white"
              >
                {customerInitial}
              </span>
              <div className="min-w-0">
                <p className="qx-dash-display truncate text-lg font-bold text-[#111318]">
                  {order.customerName}
                </p>
                <p className="qx-dash-mono text-xs text-[#4b5262]">
                  {formatIndianPhoneDisplay(order.customerPhone)}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={`tel:${order.customerPhone}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] px-3.5 py-1.5 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#eceae2]"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Call</span>
              </a>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(order.customerPhone);
                    setPhoneCopied(true);
                    setTimeout(() => setPhoneCopied(false), 2000);
                  } catch {
                    // Ignore
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] px-3.5 py-1.5 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#eceae2]"
              >
                {phoneCopied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{phoneCopied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </section>

          <section className="qx-dash-card space-y-3 rounded-2xl p-5">
            <h2 className="qx-dash-mono text-[11px] font-medium tracking-[0.14em] text-[#666d7d] uppercase">
              Print preferences
            </h2>
            {hasExplicitPrefs ? (
              <dl className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-2.5">
                  <dt className="text-[11px] text-[#666d7d]">Colour</dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[#111318]">
                    {order.preferences.printMode === "bw"
                      ? "B & W"
                      : order.preferences.printMode === "colour"
                        ? "Colour"
                        : "Any"}
                  </dd>
                </div>
                <div className="rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-2.5">
                  <dt className="text-[11px] text-[#666d7d]">Sides</dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[#111318]">
                    {order.preferences.sides === "single"
                      ? "Single"
                      : order.preferences.sides === "double"
                        ? "Double"
                        : "Any"}
                  </dd>
                </div>
                <div className="rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-2.5">
                  <dt className="text-[11px] text-[#666d7d]">Copies</dt>
                  <dd className="qx-dash-mono mt-0.5 text-xs font-semibold text-[#111318]">
                    {order.preferences.copies}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-[#666d7d]">No print preferences given</p>
            )}

            {order.instructions ? (
              <div className="border-t border-[rgba(17,19,24,0.08)] pt-3">
                <h3 className="text-xs font-semibold text-[#4b5262]">Customer note</h3>
                <p className="mt-1.5 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-sm whitespace-pre-wrap text-amber-950">
                  {order.instructions}
                </p>
              </div>
            ) : null}
          </section>

          <section className="qx-dash-card rounded-2xl p-5">
            <h2 className="qx-dash-mono text-[11px] font-medium tracking-[0.14em] text-[#666d7d] uppercase">
              History
            </h2>
            <ol className="mt-4 space-y-3 border-l border-[rgba(17,19,24,0.12)] pl-4">
              {history.map((ev) => {
                let text = "Event";
                if (ev.type === "submitted") text = "Order received";
                else if (ev.type === "viewed") {
                  text = `Opened by ${ev.actor.name ?? "Staff member"}`;
                } else if (ev.type === "status_changed") {
                  const from = ev.oldStatus ? getStatusLabel(ev.oldStatus as OrderStatus) : "";
                  const to = ev.newStatus ? getStatusLabel(ev.newStatus as OrderStatus) : "";
                  text = `${from} → ${to} by ${ev.actor.name ?? "Staff member"}`;
                  if (ev.note) text += `: ${ev.note}`;
                } else if (ev.type === "files_expired") {
                  text = "Files removed after the retention period";
                } else if (ev.type === "pii_scrubbed") {
                  text = "Customer details removed after 90 days";
                }

                return (
                  <li key={ev.id} className="relative space-y-0.5 text-sm">
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 -left-[21px] h-2 w-2 rounded-full border-2 border-white bg-[#2563EB]"
                    />
                    <p className="font-medium text-[#111318]">{text}</p>
                    <p className="qx-dash-mono text-[11px] text-[#666d7d]">
                      {formatDateTime(ev.at, timezone)}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {/* Right File Action Workbench & Preview Stage */}
        <div className="space-y-5 lg:col-span-8">
          <section className="qx-dash-card overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(17,19,24,0.08)] bg-[#faf9f6] px-5 py-4">
              <div className="flex items-center gap-2">
                <h2 className="qx-dash-display text-base font-semibold text-[#111318]">
                  Files ({files.length})
                </h2>
              </div>
              {availableFiles.length > 0 ? (
                <button
                  type="button"
                  disabled={Boolean(zipProgress)}
                  onClick={() => void handleDownloadAll()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111318] shadow-xs transition-colors hover:bg-[#f2f0e9] disabled:opacity-60"
                >
                  <FolderDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {zipProgress
                      ? `Preparing ${zipProgress.done} of ${zipProgress.total}…`
                      : "Download all"}
                  </span>
                </button>
              ) : null}
            </div>

            <div className="space-y-4 p-5">
              {zipFallbackIds ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                  <span>Could not build ZIP automatically.</span>
                  <button
                    type="button"
                    onClick={() => void downloadFilesSequentially(order.id, zipFallbackIds)}
                    className="font-semibold underline"
                  >
                    Download files one by one
                  </button>
                </div>
              ) : null}

              {availableFiles.length === 0 ? (
                <div className="space-y-2 rounded-xl border border-[rgba(17,19,24,0.1)] bg-[#faf9f6] p-5 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-[#111318]">
                    <FileX className="h-5 w-5 text-[#666d7d]" aria-hidden="true" />
                    <span>Files no longer available</span>
                  </div>
                  <p className="text-[#4b5262]">
                    Files are deleted automatically 72 hours after an order is completed (24 hours
                    after cancelling, 7 days at most).
                  </p>
                  <p className="qx-dash-mono text-xs text-[#666d7d]">
                    {files.map((f) => f.name).join(" · ")}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {files.map((file) => {
                    const isPdf = file.mimeType === "application/pdf";
                    const isPreviewing = previewFile?.id === file.id;
                    return (
                      <li
                        key={file.id}
                        className={`space-y-2 rounded-xl border p-3.5 transition-colors ${
                          isPreviewing
                            ? "border-[#2563EB]/40 bg-blue-50/35"
                            : "border-[rgba(17,19,24,0.08)] bg-[#faf9f6] hover:bg-white"
                        }`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                                isPdf
                                  ? "border-blue-200/80 bg-blue-50 text-[#2563EB]"
                                  : "border-[rgba(17,19,24,0.1)] bg-white text-[#4b5262]"
                              }`}
                            >
                              {isPdf ? (
                                <FileText className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#111318]">
                                {file.name}
                              </p>
                              <p className="qx-dash-mono text-xs text-[#666d7d]">
                                {isPdf ? "PDF" : "Image"} · {formatSize(file.sizeBytes)}
                                {!file.available ? " · Expired" : ""}
                              </p>
                            </div>
                          </div>

                          {file.available ? (
                            <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-nowrap">
                              <button
                                type="button"
                                onClick={() => void handlePreview(file.id)}
                                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                  isPreviewing
                                    ? "border-[#2563EB] bg-blue-50 text-[#1d4ed8]"
                                    : "border-[rgba(17,19,24,0.12)] bg-white text-[#111318] hover:bg-[#f2f0e9]"
                                }`}
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Preview</span>
                              </button>
                              <a
                                href={`/api/dashboard/orders/${order.id}/files/${file.id}/download`}
                                className="inline-flex items-center gap-1 rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-3 py-1.5 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#f2f0e9]"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Download</span>
                              </a>
                              <button
                                type="button"
                                disabled={editingFileId === file.id}
                                onClick={() => void handleEditExternal(file.id)}
                                className="inline-flex items-center gap-1 rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-3 py-1.5 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#f2f0e9] disabled:opacity-60"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{editingFileId === file.id ? "Opening…" : "Edit"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={printingFileId === file.id}
                                onClick={() => void handleDirectPrint(file)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1d4ed8] disabled:opacity-60"
                              >
                                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{printingFileId === file.id ? "Preparing…" : "Print"}</span>
                              </button>
                            </div>
                          ) : null}
                        </div>
                        {file.available
                          ? (() => {
                              const resolved = resolveFilePrintSettings(order.preferences, {
                                ...(file.preferences ?? {}),
                                instructions: file.instructions ?? null,
                              });
                              const filePrefsText = formatCompactPrintPreferences(resolved);
                              if (!filePrefsText && !resolved.instructions) {
                                return null;
                              }
                              return (
                                <div className="flex flex-wrap items-center gap-2 border-t border-[rgba(17,19,24,0.06)] pt-2 text-xs">
                                  {resolved.hasCustomPreferences ? (
                                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1d4ed8]">
                                      Custom
                                    </span>
                                  ) : null}
                                  {filePrefsText ? (
                                    <span className="text-[#4b5262]">{filePrefsText}</span>
                                  ) : null}
                                  {resolved.instructions ? (
                                    <span className="font-medium text-[#111318]">
                                      Note: {resolved.instructions}
                                    </span>
                                  ) : null}
                                </div>
                              );
                            })()
                          : null}
                      </li>
                    );
                  })}
                </ul>
              )}

              {previewError ? (
                <p role="alert" className="text-sm font-medium text-red-700">
                  {previewError}
                </p>
              ) : null}

              {previewFile ? (
                <div
                  key={previewFile.id}
                  className="qx-dash-page-enter qx-dash-crop rounded-2xl border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] p-4"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <p className="qx-dash-display truncate text-sm font-semibold text-[#111318]">
                      Preview: {previewFile.name}
                    </p>
                    <a
                      href={previewFile.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-3 py-1 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#eceae2]"
                    >
                      <span>Open in new tab</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  {previewFile.mimeType === "application/pdf" ? (
                    <iframe
                      src={previewFile.url}
                      title={`Preview of ${previewFile.name}`}
                      className="h-[500px] w-full rounded-xl border border-[rgba(17,19,24,0.1)] bg-white"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewFile.url}
                      alt={previewFile.name}
                      className="max-h-[540px] w-full rounded-xl border border-[rgba(17,19,24,0.1)] bg-white object-contain"
                    />
                  )}
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
