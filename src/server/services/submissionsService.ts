import "server-only";
import { randomUUID } from "node:crypto";
import {
  PRIVACY_NOTICE_VERSION,
  RETENTION_ACTIVE_CAP_HOURS,
  SUBMISSION_ABANDON_MINUTES,
  SUBMISSION_EXPIRES_HOURS,
} from "@/lib/constants";
import { AppError, type ErrorCode } from "@/lib/domain/errors";
import { normalizeAllowedFileType, sanitizeFilename } from "@/lib/domain/files";
import { normalizeAndValidateSlug } from "@/lib/domain/slug";
import {
  FinalizeSchema,
  SubmissionIntentSchema,
  buildCanonicalManifestString,
} from "@/lib/validation/submission";
import { sha256Hex } from "@/server/infra/crypto";
import { log } from "@/server/infra/logger";
import type { RequestContext } from "@/server/infra/requestContext";
import { createSignedDocumentUploadUrl } from "@/server/infra/storage";
import { storesRepo } from "@/server/repos/storesRepo";
import {
  submissionsRepo,
  type ManifestFileItem,
  type ReceiptRecord,
} from "@/server/repos/submissionsRepo";
import { recordAuditEvent } from "@/server/services/auditService";
import { verifySubmissionObjects } from "@/server/services/fileVerification";
import { checkRateLimit, getRateLimitConfig } from "@/server/services/rateLimitService";

export type SignedUploadTarget = {
  clientFileId: string;
  fileId: string;
  signedUrl: string;
  token: string;
  contentType: string;
};

export type IntentResult =
  | {
      httpStatus: 201 | 200;
      body: {
        submissionId: string;
        status: "pending";
        expiresAt: string;
        uploads: SignedUploadTarget[];
      };
    }
  | {
      httpStatus: 200;
      body: {
        status: "finalized";
        receipt: ReceiptRecord;
      };
    };

function mapIntentZodFailure(
  issues: readonly { path: PropertyKey[]; message: string }[],
): AppError {
  const fileErrors: { index: number; code: ErrorCode; reason?: string }[] = [];
  const fields: Record<string, string> = {};

  for (const issue of issues) {
    if (issue.message === "TOO_MANY_FILES") {
      return new AppError("TOO_MANY_FILES");
    }
    if (issue.message === "ORDER_TOO_LARGE") {
      return new AppError("ORDER_TOO_LARGE");
    }
    if (issue.message === "FILE_EMPTY" || issue.message === "FILE_TOO_LARGE") {
      const idx = typeof issue.path[1] === "number" ? issue.path[1] : 0;
      fileErrors.push({ index: idx, code: issue.message });
      continue;
    }
    if (issue.message === "FILE_TYPE_NOT_ALLOWED:heic") {
      const idx = typeof issue.path[1] === "number" ? issue.path[1] : 0;
      fileErrors.push({ index: idx, code: "FILE_TYPE_NOT_ALLOWED", reason: "heic" });
      continue;
    }
    if (issue.message === "FILE_TYPE_NOT_ALLOWED") {
      const idx = typeof issue.path[1] === "number" ? issue.path[1] : 0;
      fileErrors.push({ index: idx, code: "FILE_TYPE_NOT_ALLOWED" });
      continue;
    }

    const pathKey = issue.path.map(String).join(".") || "form";
    if (!fields[pathKey]) {
      fields[pathKey] = issue.message;
    }
  }

  if (fileErrors.length > 0) {
    const first = fileErrors[0];
    return new AppError(first?.code ?? "FILE_TYPE_NOT_ALLOWED", {
      ...(first?.reason ? { reason: first.reason } : {}),
      files: fileErrors,
    });
  }

  return new AppError("VALIDATION_FAILED", { fields });
}

async function signManifestTargets(
  manifest: readonly ManifestFileItem[],
): Promise<SignedUploadTarget[]> {
  return Promise.all(
    manifest.map(async (item) => {
      const target = await createSignedDocumentUploadUrl(item.storage_path);
      return {
        clientFileId: item.client_file_id,
        fileId: item.file_id,
        signedUrl: target.signedUrl,
        token: target.token,
        contentType: item.mime_type,
      };
    }),
  );
}

export async function createSubmissionIntent(
  rawSlug: string,
  rawBody: unknown,
  requestContext: RequestContext,
): Promise<IntentResult> {
  const limits = getRateLimitConfig();
  await checkRateLimit({
    key: `intent:ip:${requestContext.ipHash}`,
    windowSeconds: 600,
    maxRequests: limits.intentPerIp,
    scope: "intent.ip",
    ipHash: requestContext.ipHash,
    requestId: requestContext.requestId,
  });

  const slug = normalizeAndValidateSlug(rawSlug);
  if (!slug) {
    throw new AppError("STORE_NOT_FOUND");
  }

  const store = await storesRepo.findPublicWithIdBySlug(slug);
  if (!store) {
    throw new AppError("STORE_NOT_FOUND");
  }

  await checkRateLimit({
    key: `intent:store:${store.id}`,
    windowSeconds: 3600,
    maxRequests: limits.intentPerStore,
    scope: "intent.store",
    storeId: store.id,
    ipHash: requestContext.ipHash,
    requestId: requestContext.requestId,
  });

  if (store.status === "paused") {
    throw new AppError("STORE_PAUSED");
  }
  if (store.status !== "active") {
    throw new AppError("STORE_UNAVAILABLE");
  }

  const parsed = SubmissionIntentSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw mapIntentZodFailure(parsed.error.issues);
  }

  const input = parsed.data;
  const prefs = input.preferences ?? {
    printMode: "unspecified" as const,
    copies: 1,
    sides: "unspecified" as const,
  };

  const manifestHash = sha256Hex(
    buildCanonicalManifestString({
      customer: input.customer,
      preferences: prefs,
      instructions: input.instructions,
      files: input.files,
    }),
  );

  const existing = await submissionsRepo.findByIdempotencyKey(store.id, input.idempotencyKey);
  if (existing) {
    if (existing.status === "finalized") {
      const receipt = await submissionsRepo.findOrderReceipt(store.id, existing.order_id);
      if (!receipt) {
        throw new AppError("INTERNAL");
      }
      return {
        httpStatus: 200,
        body: { status: "finalized", receipt },
      };
    }

    if (existing.status !== "pending" || new Date(existing.expires_at).getTime() <= Date.now()) {
      throw new AppError("SUBMISSION_EXPIRED");
    }

    if (existing.manifest_hash !== manifestHash) {
      throw new AppError("IDEMPOTENCY_CONFLICT");
    }

    const manifest = existing.file_manifest as unknown as ManifestFileItem[];
    const uploads = await signManifestTargets(manifest);
    log("info", "submission.intent_replayed", {
      requestId: requestContext.requestId,
      storeId: store.id,
      submissionId: existing.id,
      fileCount: existing.file_count,
    });

    return {
      httpStatus: 200,
      body: {
        submissionId: existing.id,
        status: "pending",
        expiresAt: existing.expires_at,
        uploads,
      },
    };
  }

  const orderId = randomUUID();
  const fileManifest: ManifestFileItem[] = input.files.map((file, index) => {
    const resolved = normalizeAllowedFileType(file.name, file.type);
    if (!resolved) {
      throw new AppError("FILE_TYPE_NOT_ALLOWED");
    }
    const fileId = randomUUID();
    return {
      file_id: fileId,
      client_file_id: file.clientFileId,
      original_filename: sanitizeFilename(file.name, resolved.ext),
      ext: resolved.ext,
      mime_type: resolved.mime,
      size_bytes: file.size,
      storage_path: `${store.id}/${orderId}/${fileId}.${resolved.ext}`,
      sort_index: index,
      ...(file.printMode ? { print_mode: file.printMode } : {}),
      ...(file.sides ? { sides: file.sides } : {}),
      ...(file.copies !== undefined ? { copies: file.copies } : {}),
      ...(file.instructions ? { instructions: file.instructions } : {}),
    };
  });

  const totalSizeBytes = fileManifest.reduce((sum, f) => sum + f.size_bytes, 0);
  const expiresAt = new Date(Date.now() + SUBMISSION_EXPIRES_HOURS * 60 * 60 * 1000).toISOString();

  const insertRes = await submissionsRepo.insertPending(store.id, {
    idempotencyKey: input.idempotencyKey,
    manifestHash,
    orderId,
    customerName: input.customer.name,
    customerPhone: input.customer.phone,
    instructions: input.instructions ?? null,
    printMode: prefs.printMode,
    copies: prefs.copies,
    sides: prefs.sides,
    fileManifest,
    fileCount: fileManifest.length,
    totalSizeBytes,
    clientIpHash: requestContext.ipHash,
    privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
    expiresAt,
  });

  let created = insertRes.inserted;
  if (insertRes.conflict) {
    const raced = await submissionsRepo.findByIdempotencyKey(store.id, input.idempotencyKey);
    if (!raced) {
      throw new AppError("INTERNAL");
    }
    if (raced.manifest_hash !== manifestHash) {
      throw new AppError("IDEMPOTENCY_CONFLICT");
    }
    created = raced;
  }

  if (!created) {
    throw new AppError("INTERNAL");
  }

  const uploads = await signManifestTargets(created.file_manifest as unknown as ManifestFileItem[]);

  log("info", "submission.intent_created", {
    requestId: requestContext.requestId,
    storeId: store.id,
    submissionId: created.id,
    orderId,
    fileCount: created.file_count,
    totalBytes: created.total_size_bytes,
    ipHash: requestContext.ipHash,
  });

  return {
    httpStatus: insertRes.conflict ? 200 : 201,
    body: {
      submissionId: created.id,
      status: "pending",
      expiresAt: created.expires_at,
      uploads,
    },
  };
}

export async function finalizeSubmission(
  submissionId: string,
  rawBody: unknown,
  requestContext: RequestContext,
): Promise<{ httpStatus: 201 | 200; receipt: ReceiptRecord }> {
  const limits = getRateLimitConfig();
  await checkRateLimit({
    key: `finalize:ip:${requestContext.ipHash}`,
    windowSeconds: 600,
    maxRequests: limits.finalizePerIp,
    scope: "finalize.ip",
    ipHash: requestContext.ipHash,
    requestId: requestContext.requestId,
  });

  const uuidCheck = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    submissionId,
  );
  if (!uuidCheck) {
    throw new AppError("NOT_FOUND");
  }

  const parsed = FinalizeSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED");
  }

  const submission = await submissionsRepo.findByIdAndKey(submissionId, parsed.data.idempotencyKey);
  if (!submission) {
    throw new AppError("NOT_FOUND");
  }

  if (submission.status === "finalized") {
    const receipt = await submissionsRepo.findOrderReceipt(
      submission.store_id,
      submission.order_id,
    );
    if (!receipt) {
      throw new AppError("INTERNAL");
    }
    return { httpStatus: 200, receipt };
  }

  const abandonDeadlineMs =
    new Date(submission.created_at).getTime() + SUBMISSION_ABANDON_MINUTES * 60 * 1000;
  if (submission.status !== "pending" || Date.now() > abandonDeadlineMs) {
    throw new AppError("SUBMISSION_EXPIRED");
  }

  const store = await storesRepo.findProfileById(submission.store_id);
  if (!store) {
    throw new AppError("NOT_FOUND");
  }
  if (store.status === "paused") {
    throw new AppError("STORE_PAUSED");
  }
  if (store.status !== "active") {
    throw new AppError("STORE_UNAVAILABLE");
  }

  const manifest = submission.file_manifest as unknown as ManifestFileItem[];
  try {
    await verifySubmissionObjects(manifest);
  } catch (err) {
    if (err instanceof AppError) {
      await recordAuditEvent({
        actorType: "customer",
        action: "submission.rejected",
        storeId: submission.store_id,
        ipHash: requestContext.ipHash,
        requestId: requestContext.requestId,
        metadata: { code: err.code, fileCount: submission.file_count },
      });
    }
    throw err;
  }

  const rpcResult = await submissionsRepo.finalizeRpc({
    submissionId: submission.id,
    idempotencyKey: parsed.data.idempotencyKey,
    clientFillMs: parsed.data.clientFillMs ?? null,
    activeFileTtlHours: RETENTION_ACTIVE_CAP_HOURS,
  });

  log("info", "submission.finalized", {
    requestId: requestContext.requestId,
    storeId: submission.store_id,
    orderId: rpcResult.orderId,
    fileCount: rpcResult.fileCount,
    totalBytes: submission.total_size_bytes,
    replayed: rpcResult.replayed,
  });

  return {
    httpStatus: rpcResult.replayed ? 200 : 201,
    receipt: {
      orderNumber: rpcResult.orderNumber,
      submittedAt: rpcResult.submittedAt,
      fileCount: rpcResult.fileCount,
      store: {
        name: store.name,
        slug: store.slug,
      },
    },
  };
}
