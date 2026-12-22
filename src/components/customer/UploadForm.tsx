"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CircleAlert,
  FileText,
  Image as ImageIcon,
  RotateCw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { ApiError, apiFetch } from "@/client/apiFetch";
import {
  clearSubmissionSession,
  hashManifestClient,
  loadSubmissionSession,
  saveReceipt,
  saveSubmissionSession,
} from "@/client/submissionSession";
import { uploadFilesBatch, type FileUploadProgress } from "@/client/uploadManager";
import { StatePanel } from "@/components/customer/StatePanel";
import {
  FILE_INSTRUCTIONS_MAX,
  INSTRUCTIONS_MAX,
  MAX_FILES_PER_ORDER,
  MAX_FILE_BYTES,
  MAX_ORDER_BYTES,
  PRIVACY_NOTICE_VERSION,
} from "@/lib/constants";
import { getErrorMessage, getFieldMessage } from "@/lib/copy/messages.en";
import { isHeicExtensionOrMime, normalizeAllowedFileType } from "@/lib/domain/files";
import {
  formatCompactPrintPreferences,
  type PrintMode,
  type PrintSides,
} from "@/lib/domain/printPreferences";
import { SubmissionIntentSchema, buildCanonicalManifestString } from "@/lib/validation/submission";

type ClientPhase =
  | "Editing"
  | "Preparing"
  | "Uploading"
  | "PartialFailure"
  | "Finalizing"
  | "RetryableError"
  | "Expired"
  | "Blocked";

type SelectedFileItem = {
  clientFileId: string;
  file: File;
  errorMessage?: string;
  optionsOpen?: boolean;
  printMode?: PrintMode;
  sides?: PrintSides;
  copies?: number;
  instructions?: string;
};

type SignedTarget = {
  clientFileId: string;
  fileId: string;
  signedUrl: string;
  token: string;
  contentType: string;
};

type IntentResponse =
  | {
      submissionId: string;
      status: "pending";
      expiresAt: string;
      uploads: SignedTarget[];
    }
  | {
      status: "finalized";
      receipt: {
        orderNumber: string;
        submittedAt: string;
        fileCount: number;
        store: { name: string; slug: string };
      };
    };

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function validateSingleBrowserFile(file: File): string | undefined {
  if (file.size === 0) {
    return getErrorMessage("FILE_EMPTY");
  }
  if (file.size > MAX_FILE_BYTES) {
    return getErrorMessage("FILE_TOO_LARGE");
  }
  if (isHeicExtensionOrMime(file.name, file.type)) {
    return "iPhone HEIC photos can't be sent. Pick the photo from Photos instead of Files, or send a screenshot of it.";
  }
  if (!normalizeAllowedFileType(file.name, file.type)) {
    return "Only PDF, JPG and PNG files can be sent.";
  }
  return undefined;
}

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

const NOOP_SUBSCRIBE = () => () => undefined;

function computeElapsedMs(startedAt: number | null): number | undefined {
  if (startedAt === null) return undefined;
  return Math.min(3_600_000, Math.max(0, Math.round(performance.now() - startedAt)));
}

export function UploadForm({
  storeSlug,
  storeName,
  showPrintPreferences,
}: {
  storeSlug: string;
  storeName: string;
  showPrintPreferences: boolean;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const consentInputRef = useRef<HTMLInputElement | null>(null);
  const abortSignalsRef = useRef<Map<string, AbortController>>(new Map());
  const firstInteractionAtRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<ClientPhase>("Editing");
  const [blockedVariant, setBlockedVariant] = useState<"paused" | "unavailable">("paused");
  const [interruptedDismissed, setInterruptedDismissed] = useState(false);

  const hasSavedSession = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => Boolean(loadSubmissionSession(storeSlug)),
    () => false,
  );
  const interruptedBanner = hasSavedSession && !interruptedDismissed;

  const isOffline = useSyncExternalStore(
    subscribeOnlineStatus,
    () => !navigator.onLine,
    () => false,
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [files, setFiles] = useState<SelectedFileItem[]>([]);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [showOptions, setShowOptions] = useState(false);
  const [printMode, setPrintMode] = useState<"unspecified" | "bw" | "colour">("unspecified");
  const [sides, setSides] = useState<"unspecified" | "single" | "double">("unspecified");
  const [copies, setCopies] = useState(1);
  const [instructions, setInstructions] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formAlert, setFormAlert] = useState<string | null>(null);
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<Record<string, FileUploadProgress>>({});
  const [activeSubmissionId, setActiveSubmissionId] = useState<string | null>(null);
  const [activeTargets, setActiveTargets] = useState<SignedTarget[]>([]);
  const [activeIdempotencyKey, setActiveIdempotencyKey] = useState<string | null>(null);

  useEffect(() => {
    if (phase !== "Uploading" && phase !== "Finalizing") return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [phase]);

  const markInteraction = () => {
    if (firstInteractionAtRef.current === null) {
      firstInteractionAtRef.current = performance.now();
    }
  };

  const totalBytes = useMemo(() => files.reduce((sum, item) => sum + item.file.size, 0), [files]);
  const validFilesCount = useMemo(() => files.filter((item) => !item.errorMessage).length, [files]);

  const overallProgress = useMemo(() => {
    const entries = Object.values(uploadProgress);
    if (entries.length === 0) return { pct: 0, doneCount: 0, totalCount: 0 };
    const total = entries.reduce((sum, e) => sum + e.total, 0);
    const loaded = entries.reduce((sum, e) => sum + e.loaded, 0);
    const doneCount = entries.filter((e) => e.status === "uploaded").length;
    const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
    return { pct, doneCount, totalCount: entries.length };
  }, [uploadProgress]);

  const updateFileOption = (
    clientFileId: string,
    patch: Partial<
      Pick<SelectedFileItem, "optionsOpen" | "printMode" | "sides" | "copies" | "instructions">
    >,
  ) => {
    setFiles((prev) =>
      prev.map((item) => (item.clientFileId === clientFileId ? { ...item, ...patch } : item)),
    );
  };

  const handleFilesSelected = (pickedList: FileList | null) => {
    if (!pickedList || pickedList.length === 0) return;
    markInteraction();
    setFormAlert(null);
    setDuplicateNotice(null);

    const nextFiles = [...files];
    let skippedDup = false;

    for (const file of Array.from(pickedList)) {
      const duplicate = nextFiles.some(
        (existing) =>
          existing.file.name === file.name &&
          existing.file.size === file.size &&
          existing.file.lastModified === file.lastModified,
      );
      if (duplicate) {
        skippedDup = true;
        continue;
      }
      if (nextFiles.length >= MAX_FILES_PER_ORDER) {
        setFormAlert(getErrorMessage("TOO_MANY_FILES"));
        break;
      }
      nextFiles.push({
        clientFileId: `f-${crypto.randomUUID().slice(0, 12)}`,
        file,
        errorMessage: validateSingleBrowserFile(file),
      });
    }

    if (skippedDup) {
      setDuplicateNotice("Already added");
    }
    setFiles(nextFiles);
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy.files;
      return copy;
    });
  };

  const handleRemoveFile = (clientFileId: string) => {
    const controller = abortSignalsRef.current.get(clientFileId);
    if (controller) {
      controller.abort();
      abortSignalsRef.current.delete(clientFileId);
    }
    setFiles((prev) => prev.filter((f) => f.clientFileId !== clientFileId));
    setFormAlert(null);
    if (phase === "PartialFailure") {
      setPhase("Editing");
    }
  };

  const runFinalize = async (
    submissionId: string,
    idempotencyKey: string,
    currentFiles: readonly SelectedFileItem[],
  ) => {
    setPhase("Finalizing");
    const clientFillMs = computeElapsedMs(firstInteractionAtRef.current);

    try {
      const res = await apiFetch<{
        receipt: {
          orderNumber: string;
          submittedAt: string;
          fileCount: number;
          store: { name: string; slug: string };
        };
      }>(`/api/public/submissions/${submissionId}/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotencyKey, clientFillMs }),
      });

      clearSubmissionSession(storeSlug);
      saveReceipt(storeSlug, {
        orderNumber: res.receipt.orderNumber,
        submittedAt: res.receipt.submittedAt,
        fileCount: res.receipt.fileCount,
        fileNames: currentFiles.map((f) => f.file.name),
        storeName: res.receipt.store.name,
        storeSlug: res.receipt.store.slug,
      });
      router.push(`/s/${storeSlug}/success`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "STORE_PAUSED") {
          setBlockedVariant("paused");
          setPhase("Blocked");
          return;
        }
        if (err.code === "STORE_UNAVAILABLE") {
          setBlockedVariant("unavailable");
          setPhase("Blocked");
          return;
        }
        if (err.code === "SUBMISSION_EXPIRED") {
          clearSubmissionSession(storeSlug);
          setFormAlert("This upload took too long. Please send again.");
          setPhase("Expired");
          return;
        }
        if (err.code === "UPLOAD_INCOMPLETE") {
          const missingIds = new Set(
            ((err.details?.files as { clientFileId: string }[] | undefined) ?? []).map(
              (f) => f.clientFileId,
            ),
          );
          const missingTargets = activeTargets.filter((t) => missingIds.has(t.clientFileId));
          if (missingTargets.length > 0) {
            await runUploadBatch(submissionId, idempotencyKey, missingTargets, currentFiles);
            return;
          }
        }
        if (
          err.code === "FILE_CONTENT_MISMATCH" ||
          err.code === "FILE_CORRUPT" ||
          err.code === "FILE_SIZE_MISMATCH"
        ) {
          clearSubmissionSession(storeSlug);
          const failedMap = new Map(
            (
              (err.details?.files as { clientFileId: string; code: string }[] | undefined) ?? []
            ).map((f) => [f.clientFileId, getErrorMessage(f.code)]),
          );
          setFiles((prev) =>
            prev.map((item) =>
              failedMap.has(item.clientFileId)
                ? { ...item, errorMessage: failedMap.get(item.clientFileId) }
                : item,
            ),
          );
          setFormAlert("One of your files could not be read. Please choose a different file.");
          setPhase("Editing");
          return;
        }
        if (err.code === "SERVICE_UNAVAILABLE") {
          setFormAlert("Something went wrong. Your files are safe. Try again.");
          setPhase("RetryableError");
          return;
        }
        setFormAlert(err.message);
        setPhase("RetryableError");
        return;
      }

      setFormAlert(getErrorMessage("NETWORK_ERROR"));
      setPhase("RetryableError");
    }
  };

  const runUploadBatch = async (
    submissionId: string,
    idempotencyKey: string,
    targets: readonly SignedTarget[],
    currentFiles: readonly SelectedFileItem[],
  ) => {
    setPhase("Uploading");
    const tasks = targets
      .map((target) => {
        const match = currentFiles.find((f) => f.clientFileId === target.clientFileId);
        if (!match) return null;
        return {
          clientFileId: target.clientFileId,
          file: match.file,
          signedUrl: target.signedUrl,
          contentType: target.contentType,
        };
      })
      .filter((t): t is NonNullable<typeof t> => t !== null);

    const { allSucceeded } = await uploadFilesBatch({
      tasks,
      abortSignals: abortSignalsRef.current,
      onUpdate: setUploadProgress,
    });

    if (!allSucceeded) {
      setPhase("PartialFailure");
      return;
    }

    await runFinalize(submissionId, idempotencyKey, currentFiles);
  };

  const startSubmission = async () => {
    setFormAlert(null);
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    if (files.some((f) => Boolean(f.errorMessage))) {
      setFormAlert("Remove the highlighted files before sending.");
    }
    if (files.length === 0) {
      nextFieldErrors.files = getFieldMessage("field.files.required");
    }
    if (totalBytes > MAX_ORDER_BYTES) {
      setFormAlert(getErrorMessage("ORDER_TOO_LARGE"));
    }

    const candidatePayload = {
      idempotencyKey: crypto.randomUUID(),
      customer: { name, phone },
      preferences: showPrintPreferences ? { printMode, copies, sides } : undefined,
      instructions: showPrintPreferences && instructions.trim() ? instructions : undefined,
      consent: {
        accepted: consentAccepted,
        noticeVersion: PRIVACY_NOTICE_VERSION,
      },
      files: files.map((item) => ({
        clientFileId: item.clientFileId,
        name: item.file.name,
        size: item.file.size,
        type: item.file.type,
        ...(item.printMode !== undefined ? { printMode: item.printMode } : {}),
        ...(item.sides !== undefined ? { sides: item.sides } : {}),
        ...(item.copies !== undefined ? { copies: item.copies } : {}),
        ...(item.instructions?.trim() ? { instructions: item.instructions } : {}),
      })),
    };

    const parsed = SubmissionIntentSchema.safeParse(candidatePayload);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.map(String).join(".");
        if (key === "customer.name" && !nextFieldErrors.name) {
          nextFieldErrors.name = getFieldMessage(issue.message);
        } else if (key === "customer.phone" && !nextFieldErrors.phone) {
          nextFieldErrors.phone = getFieldMessage(issue.message);
        } else if (key === "consent.accepted" && !nextFieldErrors.consent) {
          nextFieldErrors.consent = getFieldMessage(issue.message);
        } else if (key === "files" && !nextFieldErrors.files) {
          nextFieldErrors.files = getFieldMessage(issue.message);
        }
      }
      setFieldErrors(nextFieldErrors);

      if (nextFieldErrors.name) {
        nameInputRef.current?.focus();
      } else if (nextFieldErrors.phone) {
        phoneInputRef.current?.focus();
      } else if (nextFieldErrors.files) {
        fileInputRef.current?.focus();
      } else if (nextFieldErrors.consent) {
        consentInputRef.current?.focus();
      }
      return;
    }

    if (files.some((f) => Boolean(f.errorMessage)) || totalBytes > MAX_ORDER_BYTES) {
      return;
    }

    setPhase("Preparing");

    const canonical = buildCanonicalManifestString({
      customer: parsed.data.customer,
      preferences: parsed.data.preferences,
      instructions: parsed.data.instructions,
      files: parsed.data.files,
    });
    const manifestHash = await hashManifestClient(canonical);
    const saved = loadSubmissionSession(storeSlug);
    const idempotencyKey =
      saved && saved.manifestHash === manifestHash ? saved.key : parsed.data.idempotencyKey;

    saveSubmissionSession(storeSlug, {
      key: idempotencyKey,
      manifestHash,
      submissionId: saved?.submissionId,
    });
    setActiveIdempotencyKey(idempotencyKey);

    try {
      const intentRes = await apiFetch<IntentResponse>(
        `/api/public/stores/${storeSlug}/submissions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...candidatePayload, idempotencyKey }),
        },
      );

      if (intentRes.status === "finalized") {
        clearSubmissionSession(storeSlug);
        saveReceipt(storeSlug, {
          orderNumber: intentRes.receipt.orderNumber,
          submittedAt: intentRes.receipt.submittedAt,
          fileCount: intentRes.receipt.fileCount,
          fileNames: files.map((f) => f.file.name),
          storeName: intentRes.receipt.store.name,
          storeSlug: intentRes.receipt.store.slug,
        });
        router.push(`/s/${storeSlug}/success`);
        return;
      }

      saveSubmissionSession(storeSlug, {
        key: idempotencyKey,
        manifestHash,
        submissionId: intentRes.submissionId,
      });
      setActiveSubmissionId(intentRes.submissionId);
      setActiveTargets(intentRes.uploads);
      setInterruptedDismissed(true);

      await runUploadBatch(intentRes.submissionId, idempotencyKey, intentRes.uploads, files);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "STORE_PAUSED") {
          setBlockedVariant("paused");
          setPhase("Blocked");
          return;
        }
        if (err.code === "STORE_UNAVAILABLE") {
          setBlockedVariant("unavailable");
          setPhase("Blocked");
          return;
        }
        if (err.code === "IDEMPOTENCY_CONFLICT" || err.code === "SUBMISSION_EXPIRED") {
          clearSubmissionSession(storeSlug);
          setFormAlert(err.message);
          setPhase(err.code === "SUBMISSION_EXPIRED" ? "Expired" : "Editing");
          return;
        }
        if (err.code === "VALIDATION_FAILED") {
          setFormAlert(err.message);
          setPhase("Editing");
          return;
        }
        setFormAlert(err.message);
        setPhase("RetryableError");
        return;
      }

      setFormAlert(getErrorMessage("NETWORK_ERROR"));
      setPhase("RetryableError");
    }
  };

  if (phase === "Blocked") {
    return <StatePanel variant={blockedVariant} storeName={storeName} />;
  }

  const isBusy = phase === "Preparing" || phase === "Uploading" || phase === "Finalizing";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void startSubmission();
      }}
      className="qx-cust-enter space-y-5 pb-28 md:pb-8"
      noValidate
    >
      {interruptedBanner ? (
        <div
          role="status"
          className="rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-sm font-medium text-amber-950 shadow-xs"
        >
          Your previous upload was interrupted. Choose the same files again to continue.
        </div>
      ) : null}

      {isOffline && isBusy ? (
        <div
          role="status"
          className="rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-sm font-medium text-amber-950 shadow-xs"
        >
          Waiting for connection…
        </div>
      ) : null}

      {formAlert ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 px-4 py-3.5 text-sm font-medium text-red-800 shadow-xs"
        >
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <div className="flex-1">
            <p>{formAlert}</p>
            {(phase === "RetryableError" || phase === "Expired") && (
              <button
                type="button"
                onClick={() => {
                  if (phase === "RetryableError" && activeSubmissionId && activeIdempotencyKey) {
                    void runFinalize(activeSubmissionId, activeIdempotencyKey, files);
                  } else {
                    void startSubmission();
                  }
                }}
                className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-red-700 px-3 py-1 text-xs font-semibold text-white hover:bg-red-800"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{phase === "Expired" ? "Send again" : "Try again"}</span>
              </button>
            )}
          </div>
        </div>
      ) : null}

      {/* Main Counter Upload Platter */}
      <section className="qx-cust-card qx-cust-crop qx-cust-crop-light space-y-6 rounded-2xl p-5 sm:p-7">
        <div className="flex items-center justify-between gap-2 border-b border-[rgba(17,19,24,0.08)] pb-4">
          <div>
            <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#666d7d] uppercase">
              Print Intake
            </p>
            <h2 className="mt-0.5 text-lg font-bold tracking-tight text-[#111318] sm:text-xl">
              Send your files to print
            </h2>
          </div>
          <span className="rounded-full border border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#4b5262] tabular-nums">
            {MAX_FILES_PER_ORDER} files max
          </span>
        </div>

        {/* Name + Phone Cluster */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="customer-name"
              className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
            >
              Your name
            </label>
            <input
              ref={nameInputRef}
              id="customer-name"
              type="text"
              autoComplete="name"
              disabled={isBusy}
              value={name}
              onChange={(e) => {
                markInteraction();
                setName(e.target.value);
              }}
              placeholder="Priya"
              className="mt-2 h-11 w-full rounded-xl border border-[rgba(17,19,24,0.13)] bg-[#faf9f6] px-3.5 text-base font-medium text-[#111318] placeholder:text-[#8b95a6] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none disabled:opacity-60"
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {fieldErrors.name ? (
              <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.name}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="customer-phone"
              className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
            >
              Phone number
            </label>
            <div className="mt-2 flex items-center">
              <span className="flex h-11 items-center rounded-l-xl border border-r-0 border-[rgba(17,19,24,0.13)] bg-[#eceae2] px-3 font-mono text-sm font-semibold text-[#4b5262]">
                +91
              </span>
              <input
                ref={phoneInputRef}
                id="customer-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                disabled={isBusy}
                value={phone}
                onChange={(e) => {
                  markInteraction();
                  setPhone(e.target.value);
                }}
                placeholder="98765 43210"
                className="h-11 w-full rounded-r-xl border border-[rgba(17,19,24,0.13)] bg-[#faf9f6] px-3.5 font-mono text-base font-medium text-[#111318] placeholder:font-sans placeholder:text-[#8b95a6] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none disabled:opacity-60"
                aria-invalid={Boolean(fieldErrors.phone)}
              />
            </div>
            <p className="mt-1.5 text-xs text-[#666d7d]">The shop may call you about this order.</p>
            {fieldErrors.phone ? (
              <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.phone}</p>
            ) : null}
          </div>
        </div>

        {/* Interactive 3D Paper-Tray File Dropzone */}
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="customer-files"
              className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
            >
              Files
            </label>
            <span className="font-mono text-[11px] text-[#666d7d]">
              PDF · JPG · PNG (up to 20 MB each)
            </span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isBusy && !isDragOver) setIsDragOver(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setIsDragOver(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              if (!isBusy) handleFilesSelected(e.dataTransfer.files);
            }}
            className={`group relative mt-2 overflow-hidden rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragOver
                ? "border-[#2563EB] bg-blue-50/70"
                : "border-[rgba(17,19,24,0.16)] bg-[#faf9f6] hover:border-[rgba(17,19,24,0.28)] hover:bg-[#f5f3ec]"
            }`}
          >
            {isDragOver ? (
              <div
                aria-hidden="true"
                className="qx-cust-scan-rail pointer-events-none absolute top-0 right-4 left-4 h-0.5 bg-[#2563EB] shadow-[0_0_12px_2px_rgba(37,99,235,0.6)]"
              />
            ) : null}

            <input
              ref={fileInputRef}
              id="customer-files"
              type="file"
              multiple
              disabled={isBusy || files.length >= MAX_FILES_PER_ORDER}
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.currentTarget.value = "";
              }}
              className="sr-only"
            />

            {/* CSS 3D Floating Sheet Stack Illustration */}
            <div aria-hidden="true" className="mx-auto mb-3.5 flex justify-center">
              <div className="relative h-14 w-14">
                <div className="qx-cust-sheet-float absolute inset-1 rounded-xl border border-[rgba(17,19,24,0.12)] bg-[#eceae2]" />
                <div className="qx-cust-sheet-float-front absolute inset-0 flex flex-col justify-between rounded-xl border border-[rgba(17,19,24,0.14)] bg-white p-2.5 shadow-sm transition-transform duration-200 group-hover:-translate-y-1">
                  <div className="flex items-center justify-between">
                    <span className="h-1.5 w-4 rounded-full bg-[#2563EB]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  </div>
                  <div className="space-y-1">
                    <span className="block h-1 w-full rounded-full bg-[#eceae2]" />
                    <span className="block h-1 w-3/4 rounded-full bg-[#eceae2]" />
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isBusy || files.length >= MAX_FILES_PER_ORDER}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#111318] px-5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#2563EB] active:scale-[0.98] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>
                {files.length >= MAX_FILES_PER_ORDER
                  ? `Maximum ${MAX_FILES_PER_ORDER} files`
                  : files.length > 0
                    ? "Add more files"
                    : "Choose files"}
              </span>
            </button>
            <p className="mt-2 text-xs text-[#666d7d]">
              Tap to browse documents or drop PDF, JPG &amp; PNG files here
            </p>
          </div>

          {duplicateNotice ? (
            <p className="mt-2 text-xs font-medium text-[#666d7d]">{duplicateNotice}</p>
          ) : null}
          {fieldErrors.files ? (
            <p className="mt-2 text-xs font-medium text-red-600">{fieldErrors.files}</p>
          ) : null}

          {files.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              <ul className="space-y-2.5">
                {files.map((item) => {
                  const prog = uploadProgress[item.clientFileId];
                  const isPdf = item.file.name.toLowerCase().endsWith(".pdf");
                  const pct =
                    prog && prog.total > 0
                      ? Math.min(100, Math.round((prog.loaded / prog.total) * 100))
                      : 0;

                  return (
                    <li
                      key={item.clientFileId}
                      className={`qx-cust-enter rounded-xl border p-3.5 transition-colors ${
                        item.errorMessage || prog?.status === "failed"
                          ? "border-red-300 bg-red-50/70"
                          : "border-[rgba(17,19,24,0.1)] bg-white shadow-xs"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                              isPdf
                                ? "border-blue-200/80 bg-blue-50 text-[#2563EB]"
                                : "border-[rgba(17,19,24,0.1)] bg-[#f7f6f2] text-[#4b5262]"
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
                              {item.file.name}
                            </p>
                            <p className="font-mono text-xs text-[#666d7d] tabular-nums">
                              {formatFileSize(item.file.size)}
                              {prog?.status === "uploaded" ? " · Uploaded" : ""}
                              {prog?.status === "uploading" ? ` · ${pct}%` : ""}
                              {prog?.status === "waiting" ? " · Waiting" : ""}
                              {prog?.status === "failed" ? " · Couldn't upload" : ""}
                            </p>
                          </div>
                        </div>

                        {prog?.status !== "uploaded" ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(item.clientFileId)}
                            aria-label={`Remove ${item.file.name}`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#666d7d] transition-colors hover:bg-[#f2f0e9] hover:text-[#111318]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>

                      {prog?.status === "uploading" ? (
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#eceae2]">
                          <div
                            className="h-full rounded-full bg-[#2563EB] transition-all duration-150"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      ) : null}

                      {item.errorMessage ? (
                        <p className="mt-2 text-xs font-medium text-red-600">{item.errorMessage}</p>
                      ) : showPrintPreferences ? (
                        <div className="mt-3 border-t border-dashed border-[rgba(17,19,24,0.12)] pt-2.5">
                          {(() => {
                            const perFileSummary = formatCompactPrintPreferences({
                              printMode: item.printMode ?? null,
                              sides: item.sides ?? null,
                              copies: item.copies ?? null,
                            });
                            const hasNote = Boolean(item.instructions?.trim());
                            const hasCustom = Boolean(perFileSummary) || hasNote;

                            return (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  {!isBusy ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateFileOption(item.clientFileId, {
                                          optionsOpen: !item.optionsOpen,
                                        })
                                      }
                                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                                    >
                                      {item.optionsOpen
                                        ? "− Hide file options"
                                        : hasCustom
                                          ? "Edit file options"
                                          : "+ Print options for this file (optional)"}
                                    </button>
                                  ) : (
                                    <span className="text-xs text-[#666d7d]">File options</span>
                                  )}

                                  {hasCustom ? (
                                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1d4ed8]">
                                      {[perFileSummary, hasNote ? "Note" : ""]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    </span>
                                  ) : null}
                                </div>

                                {item.optionsOpen && !isBusy ? (
                                  <div className="qx-cust-enter mt-3 space-y-3 rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-3.5 text-xs">
                                    <div>
                                      <span className="block font-semibold text-[#4b5262]">
                                        Colour
                                      </span>
                                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                                        {(
                                          [
                                            [undefined, "Order default"],
                                            ["bw", "B&W"],
                                            ["colour", "Colour"],
                                          ] as const
                                        ).map(([value, label]) => (
                                          <button
                                            key={label}
                                            type="button"
                                            onClick={() =>
                                              updateFileOption(item.clientFileId, {
                                                printMode: value,
                                              })
                                            }
                                            className={`rounded-full border px-3 py-1 font-medium transition-colors ${
                                              item.printMode === value
                                                ? "border-[#2563EB] bg-blue-50 font-semibold text-[#1d4ed8]"
                                                : "border-[rgba(17,19,24,0.12)] bg-white text-[#111318] hover:bg-[#f2f0e9]"
                                            }`}
                                          >
                                            {label}
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    <div>
                                      <span className="block font-semibold text-[#4b5262]">
                                        Sides
                                      </span>
                                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                                        {(
                                          [
                                            [undefined, "Order default"],
                                            ["single", "Single-sided"],
                                            ["double", "Double-sided"],
                                          ] as const
                                        ).map(([value, label]) => (
                                          <button
                                            key={label}
                                            type="button"
                                            onClick={() =>
                                              updateFileOption(item.clientFileId, { sides: value })
                                            }
                                            className={`rounded-full border px-3 py-1 font-medium transition-colors ${
                                              item.sides === value
                                                ? "border-[#2563EB] bg-blue-50 font-semibold text-[#1d4ed8]"
                                                : "border-[rgba(17,19,24,0.12)] bg-white text-[#111318] hover:bg-[#f2f0e9]"
                                            }`}
                                          >
                                            {label}
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    <div>
                                      <span className="block font-semibold text-[#4b5262]">
                                        Copies
                                      </span>
                                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateFileOption(item.clientFileId, {
                                              copies: undefined,
                                            })
                                          }
                                          className={`rounded-full border px-3 py-1 font-medium transition-colors ${
                                            item.copies === undefined
                                              ? "border-[#2563EB] bg-blue-50 font-semibold text-[#1d4ed8]"
                                              : "border-[rgba(17,19,24,0.12)] bg-white text-[#111318] hover:bg-[#f2f0e9]"
                                          }`}
                                        >
                                          Order default
                                        </button>
                                        <div className="flex items-center gap-1 rounded-full border border-[rgba(17,19,24,0.12)] bg-white p-0.5">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              updateFileOption(item.clientFileId, {
                                                copies: Math.max(1, (item.copies ?? 1) - 1),
                                              })
                                            }
                                            aria-label={`Decrease copies for ${item.file.name}`}
                                            className="flex h-6 w-6 items-center justify-center rounded-full font-bold text-[#111318] hover:bg-[#f2f0e9]"
                                          >
                                            −
                                          </button>
                                          <input
                                            type="number"
                                            min={1}
                                            max={99}
                                            aria-label={`Copies for ${item.file.name}`}
                                            value={item.copies ?? ""}
                                            placeholder="1"
                                            onChange={(e) => {
                                              if (e.target.value === "") {
                                                updateFileOption(item.clientFileId, {
                                                  copies: undefined,
                                                });
                                                return;
                                              }
                                              const val = Number(e.target.value);
                                              if (Number.isFinite(val)) {
                                                updateFileOption(item.clientFileId, {
                                                  copies: Math.min(
                                                    99,
                                                    Math.max(1, Math.round(val)),
                                                  ),
                                                });
                                              }
                                            }}
                                            className="h-6 w-10 [appearance:textfield] text-center font-mono text-xs font-semibold text-[#111318] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                          />
                                          <button
                                            type="button"
                                            onClick={() =>
                                              updateFileOption(item.clientFileId, {
                                                copies: Math.min(99, (item.copies ?? 0) + 1),
                                              })
                                            }
                                            aria-label={`Increase copies for ${item.file.name}`}
                                            className="flex h-6 w-6 items-center justify-center rounded-full font-bold text-[#111318] hover:bg-[#f2f0e9]"
                                          >
                                            +
                                          </button>
                                        </div>
                                      </div>
                                    </div>

                                    <div>
                                      <label
                                        htmlFor={`file-note-${item.clientFileId}`}
                                        className="block font-semibold text-[#4b5262]"
                                      >
                                        Note for this file (optional)
                                      </label>
                                      <textarea
                                        id={`file-note-${item.clientFileId}`}
                                        rows={2}
                                        maxLength={FILE_INSTRUCTIONS_MAX}
                                        value={item.instructions ?? ""}
                                        onChange={(e) =>
                                          updateFileOption(item.clientFileId, {
                                            instructions: e.target.value,
                                          })
                                        }
                                        placeholder="e.g. Print pages 1–4 only, staple"
                                        className="mt-1.5 w-full rounded-xl border border-[rgba(17,19,24,0.12)] bg-white px-3 py-2 text-xs text-[#111318] focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none"
                                      />
                                      <p className="mt-0.5 text-right font-mono text-[11px] text-[#666d7d]">
                                        {(item.instructions ?? "").length} / {FILE_INSTRUCTIONS_MAX}
                                      </p>
                                    </div>
                                  </div>
                                ) : null}
                              </>
                            );
                          })()}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              <p
                className={`font-mono text-xs font-medium tabular-nums ${
                  totalBytes > MAX_ORDER_BYTES ? "text-red-600" : "text-[#4b5262]"
                }`}
              >
                {validFilesCount} {validFilesCount === 1 ? "file" : "files"} ready ·{" "}
                {formatFileSize(totalBytes)} of 50 MB
              </p>
            </div>
          ) : null}

          {phase === "PartialFailure" && activeSubmissionId && activeIdempotencyKey ? (
            <button
              type="button"
              onClick={() => {
                const failedTargets = activeTargets.filter(
                  (t) => uploadProgress[t.clientFileId]?.status !== "uploaded",
                );
                void runUploadBatch(activeSubmissionId, activeIdempotencyKey, failedTargets, files);
              }}
              className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.14)] bg-white px-4 text-sm font-semibold text-[#111318] hover:bg-[#f2f0e9]"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry failed files</span>
            </button>
          ) : null}
        </div>

        {/* Order-Wide Print Preferences Accordion */}
        {showPrintPreferences ? (
          <div className="border-t border-[rgba(17,19,24,0.08)] pt-4">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setShowOptions((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.1)] bg-[#faf9f6] px-3.5 py-1.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#eceae2]"
            >
              {showOptions
                ? "− Hide instructions and print preferences"
                : "+ Add instructions or print preferences (optional)"}
            </button>

            {showOptions ? (
              <div className="qx-cust-enter mt-4 space-y-5 rounded-2xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-4 sm:p-5">
                <div>
                  <span className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase">
                    Colour
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(
                      [
                        ["unspecified", "Not specified"],
                        ["bw", "Black & white"],
                        ["colour", "Colour"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setPrintMode(value)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                          printMode === value
                            ? "border-[#2563EB] bg-[#2563EB] text-white shadow-xs"
                            : "border-[rgba(17,19,24,0.12)] bg-white text-[#111318] hover:bg-[#f2f0e9]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase">
                    Sides
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(
                      [
                        ["unspecified", "Not specified"],
                        ["single", "Single-sided"],
                        ["double", "Double-sided"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setSides(value)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                          sides === value
                            ? "border-[#2563EB] bg-[#2563EB] text-white shadow-xs"
                            : "border-[rgba(17,19,24,0.12)] bg-white text-[#111318] hover:bg-[#f2f0e9]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="order-copies"
                    className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
                  >
                    Copies
                  </label>
                  <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-[rgba(17,19,24,0.12)] bg-white p-1 shadow-xs">
                    <button
                      type="button"
                      disabled={isBusy || copies <= 1}
                      onClick={() => setCopies((c) => Math.max(1, c - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-base font-bold text-[#111318] hover:bg-[#f2f0e9] disabled:opacity-40"
                      aria-label="Decrease copies"
                    >
                      −
                    </button>
                    <input
                      id="order-copies"
                      type="number"
                      min={1}
                      max={99}
                      disabled={isBusy}
                      value={copies}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          setCopies(Math.min(99, Math.max(1, Math.round(val))));
                        }
                      }}
                      className="h-8 w-12 [appearance:textfield] text-center font-mono text-sm font-bold text-[#111318] tabular-nums focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy || copies >= 99}
                      onClick={() => setCopies((c) => Math.min(99, c + 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-base font-bold text-[#111318] hover:bg-[#f2f0e9] disabled:opacity-40"
                      aria-label="Increase copies"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="order-instructions"
                    className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
                  >
                    Instructions
                  </label>
                  <textarea
                    id="order-instructions"
                    rows={3}
                    maxLength={INSTRUCTIONS_MAX}
                    disabled={isBusy}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="For example: staple, print on one side. Don't share passwords or personal details here."
                    className="mt-2 w-full rounded-xl border border-[rgba(17,19,24,0.12)] bg-white px-3.5 py-2.5 text-sm text-[#111318] placeholder:text-[#8b95a6] focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none"
                  />
                  <p className="mt-1 text-right font-mono text-[11px] text-[#666d7d] tabular-nums">
                    {instructions.length} / {INSTRUCTIONS_MAX}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Privacy & Consent Tray */}
        <div className="space-y-3 border-t border-[rgba(17,19,24,0.08)] pt-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-3.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-[#4b5262]">
              Your name, phone number and files go only to {storeName} so they can print your order.
              Files are deleted automatically after printing (within 7 days at most). Don&apos;t
              upload anything you don&apos;t want this shop to see.{" "}
              <Link href="/privacy" className="font-semibold text-[#2563EB] underline">
                Privacy details
              </Link>
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[rgba(17,19,24,0.1)] bg-white px-3.5 py-3 text-sm font-medium text-[#111318] transition-colors hover:bg-[#faf9f6]">
            <input
              ref={consentInputRef}
              type="checkbox"
              disabled={isBusy}
              checked={consentAccepted}
              onChange={(e) => {
                markInteraction();
                setConsentAccepted(e.target.checked);
              }}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-[rgba(17,19,24,0.25)] accent-[#2563EB]"
            />
            <span>I agree to send these files to {storeName}.</span>
          </label>
          {fieldErrors.consent ? (
            <p className="text-xs font-medium text-red-600">{fieldErrors.consent}</p>
          ) : null}
        </div>
      </section>

      {/* Active Upload Progress Platter */}
      {isBusy ? (
        <div
          role="status"
          aria-live="polite"
          className="qx-cust-card qx-cust-enter rounded-2xl p-4 sm:p-5"
        >
          <p className="text-sm font-bold text-[#111318]">
            {phase === "Preparing"
              ? "Preparing upload…"
              : phase === "Finalizing"
                ? "Almost done. Checking your files…"
                : `Sending to ${storeName}… ${overallProgress.pct}%`}
          </p>
          {phase === "Uploading" ? (
            <>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#eceae2]">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-all duration-150"
                  style={{ width: `${overallProgress.pct}%` }}
                />
              </div>
              <p className="mt-2 font-mono text-xs text-[#666d7d] tabular-nums">
                {overallProgress.doneCount} of {overallProgress.totalCount} files · Keep this page
                open
              </p>
            </>
          ) : null}
        </div>
      ) : null}

      {/* Floating Glass Mobile / Desktop Primary CTA */}
      <div className="fixed right-0 bottom-0 left-0 z-10 border-t border-[rgba(17,19,24,0.09)] bg-[#f7f6f2]/90 p-3 backdrop-blur-md md:static md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto max-w-[600px]">
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2563EB] px-6 text-base font-semibold text-white shadow-[0_12px_28px_-10px_rgba(37,99,235,0.65)] transition-all duration-150 hover:bg-[#1d4ed8] active:scale-[0.99] disabled:opacity-60"
          >
            <span>{isBusy ? `Sending to ${storeName}…` : `Send to ${storeName}`}</span>
            {!isBusy ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </button>
        </div>
      </div>
    </form>
  );
}
