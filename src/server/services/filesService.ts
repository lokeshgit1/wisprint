import "server-only";
import { DOWNLOAD_ALL_URL_TTL_S, DOWNLOAD_URL_TTL_S, PREVIEW_URL_TTL_S } from "@/lib/constants";
import { AppError } from "@/lib/domain/errors";
import { dedupeNames, sanitizeFilename } from "@/lib/domain/files";
import { UuidParamSchema } from "@/lib/validation/common";
import { assertPermission, type AuthContext } from "@/server/auth/authContext";
import { log } from "@/server/infra/logger";
import { createSignedDocumentReadUrl } from "@/server/infra/storage";
import { filesRepo, type OrderFileRow } from "@/server/repos/filesRepo";
import { ordersRepo } from "@/server/repos/ordersRepo";
import { recordAuditEvent } from "@/server/services/auditService";

async function recordStrictAuditOrThrow(
  input: Parameters<typeof recordAuditEvent>[0],
): Promise<void> {
  try {
    await recordAuditEvent({ ...input, strict: true });
  } catch {
    throw new AppError("SERVICE_UNAVAILABLE");
  }
}

async function resolveActiveFileWithSafeName(
  ctx: AuthContext,
  orderId: string,
  fileId: string,
  route: string,
  requestId?: string,
): Promise<{ file: OrderFileRow; safeName: string }> {
  if (!UuidParamSchema.safeParse(orderId).success || !UuidParamSchema.safeParse(fileId).success) {
    throw new AppError("NOT_FOUND");
  }

  const file = await filesRepo.findForOrder(ctx.storeId, orderId, fileId);
  if (!file) {
    await recordAuditEvent({
      actorType: "staff",
      actorClerkUserId: ctx.userId,
      action: "security.cross_tenant_attempt",
      storeId: ctx.storeId,
      orderId,
      fileId,
      requestId: requestId ?? null,
      metadata: { resource: "file", route },
    });
    throw new AppError("NOT_FOUND");
  }

  if (file.deleted_at !== null) {
    throw new AppError("FILE_EXPIRED");
  }

  const orderFiles = await filesRepo.findByOrderId(ctx.storeId, orderId);
  const deduped = dedupeNames(
    orderFiles.map((f) => sanitizeFilename(f.original_filename, f.extension)),
  );
  const idx = orderFiles.findIndex((f) => f.id === file.id);
  const safeName =
    (idx >= 0 ? deduped[idx] : undefined) ??
    sanitizeFilename(file.original_filename, file.extension);

  return { file, safeName };
}

export async function getPreviewUrl(
  ctx: AuthContext,
  orderId: string,
  fileId: string,
  requestId?: string,
): Promise<{
  url: string;
  expiresAt: string;
  mimeType: "application/pdf" | "image/jpeg" | "image/png";
  name: string;
}> {
  assertPermission(ctx, "files.read");

  const { file, safeName } = await resolveActiveFileWithSafeName(
    ctx,
    orderId,
    fileId,
    "GET /api/dashboard/orders/[orderId]/files/[fileId]/preview",
    requestId,
  );

  await recordStrictAuditOrThrow({
    actorType: "staff",
    actorClerkUserId: ctx.userId,
    action: "file.preview",
    storeId: ctx.storeId,
    orderId,
    fileId,
    requestId: requestId ?? null,
  });

  const url = await createSignedDocumentReadUrl(file.storage_path, PREVIEW_URL_TTL_S);

  log("info", "file.signed_url_issued", {
    requestId: requestId ?? null,
    storeId: ctx.storeId,
    orderId,
    fileId,
    kind: "preview",
    ttlSeconds: PREVIEW_URL_TTL_S,
  });

  return {
    url,
    expiresAt: new Date(Date.now() + PREVIEW_URL_TTL_S * 1000).toISOString(),
    mimeType: file.mime_type,
    name: safeName,
  };
}

export async function getDownloadUrl(
  ctx: AuthContext,
  orderId: string,
  fileId: string,
  requestId?: string,
): Promise<string> {
  assertPermission(ctx, "files.read");

  const { file, safeName } = await resolveActiveFileWithSafeName(
    ctx,
    orderId,
    fileId,
    "GET /api/dashboard/orders/[orderId]/files/[fileId]/download",
    requestId,
  );

  await recordStrictAuditOrThrow({
    actorType: "staff",
    actorClerkUserId: ctx.userId,
    action: "file.download",
    storeId: ctx.storeId,
    orderId,
    fileId,
    requestId: requestId ?? null,
  });

  const url = await createSignedDocumentReadUrl(file.storage_path, DOWNLOAD_URL_TTL_S, safeName);

  log("info", "file.signed_url_issued", {
    requestId: requestId ?? null,
    storeId: ctx.storeId,
    orderId,
    fileId,
    kind: "download",
    ttlSeconds: DOWNLOAD_URL_TTL_S,
  });

  return url;
}

export async function getDownloadAllManifest(
  ctx: AuthContext,
  orderId: string,
  requestId?: string,
): Promise<{
  zipName: string;
  expiresAt: string;
  files: { fileId: string; name: string; url: string; size: number }[];
  skipped: { fileId: string; name: string }[];
}> {
  assertPermission(ctx, "files.read");

  if (!UuidParamSchema.safeParse(orderId).success) {
    throw new AppError("NOT_FOUND");
  }

  const order = await ordersRepo.findById(ctx.storeId, orderId);
  if (!order) {
    await recordAuditEvent({
      actorType: "staff",
      actorClerkUserId: ctx.userId,
      action: "security.cross_tenant_attempt",
      storeId: ctx.storeId,
      orderId,
      requestId: requestId ?? null,
      metadata: { resource: "order", route: "GET /api/dashboard/orders/[orderId]/download-all" },
    });
    throw new AppError("NOT_FOUND");
  }

  const rawFiles = await filesRepo.findByOrderId(ctx.storeId, orderId);
  const dedupedNames = dedupeNames(
    rawFiles.map((f) => sanitizeFilename(f.original_filename, f.extension)),
  );

  const activeEntries: { row: OrderFileRow; name: string }[] = [];
  const skipped: { fileId: string; name: string }[] = [];

  rawFiles.forEach((row, idx) => {
    const safeName = dedupedNames[idx] ?? row.original_filename;
    if (row.deleted_at !== null) {
      skipped.push({ fileId: row.id, name: safeName });
    } else {
      activeEntries.push({ row, name: safeName });
    }
  });

  if (activeEntries.length === 0) {
    throw new AppError("FILE_EXPIRED");
  }

  await recordStrictAuditOrThrow({
    actorType: "staff",
    actorClerkUserId: ctx.userId,
    action: "order.download_all",
    storeId: ctx.storeId,
    orderId,
    requestId: requestId ?? null,
    metadata: { fileCount: activeEntries.length, skipped: skipped.length },
  });

  const files = await Promise.all(
    activeEntries.map(async ({ row, name }) => ({
      fileId: row.id,
      name,
      url: await createSignedDocumentReadUrl(row.storage_path, DOWNLOAD_ALL_URL_TTL_S),
      size: row.file_size_bytes,
    })),
  );

  log("info", "file.signed_url_issued", {
    requestId: requestId ?? null,
    storeId: ctx.storeId,
    orderId,
    kind: "download_all",
    fileCount: files.length,
    ttlSeconds: DOWNLOAD_ALL_URL_TTL_S,
  });

  return {
    zipName: `${order.order_number}.zip`,
    expiresAt: new Date(Date.now() + DOWNLOAD_ALL_URL_TTL_S * 1000).toISOString(),
    files,
    skipped,
  };
}
