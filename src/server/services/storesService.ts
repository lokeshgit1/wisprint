import "server-only";
import { randomUUID } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { revalidateTag, updateTag } from "next/cache";
import { auth, currentUser } from "@clerk/nextjs/server";
import { AppError } from "@/lib/domain/errors";
import {
  LOGO_MAX_BYTES,
  detectMagicType,
  normalizeAllowedLogoType,
  type AllowedLogoExt,
  type AllowedLogoMime,
} from "@/lib/domain/files";
import { slugifyStoreName } from "@/lib/domain/slug";
import {
  LogoUploadFinalizeSchema,
  LogoUploadIntentSchema,
  type AvailabilityInput,
  type CreateStoreInput,
  type UpdateStoreProfileInput,
} from "@/lib/validation/store";
import { assertPermission, type AuthContext } from "@/server/auth/authContext";
import { log } from "@/server/infra/logger";
import {
  createSignedLogoUploadUrl,
  getLogoInfo,
  getPublicLogoUrl,
  readLogoBytesRange,
  removeStoreLogoObject,
} from "@/server/infra/storage";
import { storesRepo } from "@/server/repos/storesRepo";
import { recordAuditEvent } from "@/server/services/auditService";

export type StoreProfileView = {
  id: string;
  slug: string;
  name: string;
  phone: string;
  publicPhoneVisible: boolean;
  address: string;
  logoUrl: string | null;
  status: "active" | "paused" | "suspended";
  statusReason: string | null;
  timezone: string;
};

function invalidatePublicStoreCache(slug: string, viaRouteHandler = false): void {
  const tag = `store:${slug}`;
  if (viaRouteHandler) {
    // updateTag() throws outside Server Actions in Next.js 16; revalidateTag(..., { expire: 0 })
    // expires the cached public store page immediately from Route Handlers.
    revalidateTag(tag, { expire: 0 });
    return;
  }
  updateTag(tag);
}

export async function createStoreForCurrentUser(
  input: CreateStoreInput,
): Promise<{ storeId: string; slug: string }> {
  const { userId } = await auth();
  if (!userId) {
    throw new AppError("UNAUTHENTICATED");
  }

  const user = await currentUser();
  const primaryEmail =
    user?.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress ??
    user?.emailAddresses[0]?.emailAddress ??
    "";
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || primaryEmail || "Owner";

  const slugBase = slugifyStoreName(input.name);
  try {
    return await storesRepo.createWithOwner({
      ownerClerkUserId: userId,
      ownerEmail: primaryEmail,
      ownerDisplayName: displayName,
      name: input.name,
      phone: input.phone,
      address: input.address,
      slugBase,
    });
  } catch (err) {
    if (!(err instanceof AppError) || err.httpStatus >= 500) {
      log("error", "store.create.failed", {
        code: err instanceof AppError ? err.code : "INTERNAL",
      });
      Sentry.captureException(err, { tags: { operation: "createStoreForCurrentUser" } });
    }
    throw err;
  }
}

export async function getStoreProfile(ctx: AuthContext): Promise<StoreProfileView> {
  assertPermission(ctx, "orders.read");
  const row = await storesRepo.findProfileById(ctx.storeId);
  if (!row) {
    throw new AppError("NOT_FOUND");
  }
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    phone: row.phone,
    publicPhoneVisible: row.public_phone_visible,
    address: row.address,
    logoUrl: getPublicLogoUrl(row.logo_storage_path),
    status: row.status,
    statusReason: row.status_reason,
    timezone: row.timezone,
  };
}

export async function updateStoreProfile(
  ctx: AuthContext,
  input: UpdateStoreProfileInput,
): Promise<void> {
  assertPermission(ctx, "store.update");

  const current = await storesRepo.findProfileById(ctx.storeId);
  if (!current) {
    throw new AppError("NOT_FOUND");
  }

  const changedFields: string[] = [];
  if (current.name !== input.name) changedFields.push("name");
  if (current.phone !== input.phone) changedFields.push("phone");
  if (current.address !== input.address) changedFields.push("address");
  if (current.public_phone_visible !== input.publicPhoneVisible) {
    changedFields.push("publicPhoneVisible");
  }

  await storesRepo.updateProfile(ctx.storeId, {
    name: input.name,
    phone: input.phone,
    address: input.address,
    public_phone_visible: input.publicPhoneVisible,
  });

  if (changedFields.length > 0) {
    await recordAuditEvent({
      actorType: "staff",
      actorClerkUserId: ctx.userId,
      action: "store.profile_updated",
      storeId: ctx.storeId,
      metadata: { fields: changedFields },
    });
  }

  invalidatePublicStoreCache(ctx.storeSlug);
}

export async function setStoreAvailability(
  ctx: AuthContext,
  input: AvailabilityInput,
): Promise<"active" | "paused"> {
  assertPermission(ctx, "store.update");
  const nextStatus = await storesRepo.setAvailability(ctx.storeId, input.status, ctx.userId);
  invalidatePublicStoreCache(ctx.storeSlug);
  return nextStatus;
}

export type LogoUploadIntentResult = {
  fileId: string;
  ext: AllowedLogoExt;
  signedUrl: string;
  token: string;
  contentType: AllowedLogoMime;
};

function expectedMimeForLogoExt(ext: AllowedLogoExt): AllowedLogoMime {
  switch (ext) {
    case "png":
      return "image/png";
    case "jpg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
  }
}

export async function createLogoUploadIntent(
  ctx: AuthContext,
  rawInput: unknown,
): Promise<LogoUploadIntentResult> {
  assertPermission(ctx, "store.update");

  const parsed = LogoUploadIntentSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message;
    if (
      firstMsg === "FILE_EMPTY" ||
      firstMsg === "LOGO_TOO_LARGE" ||
      firstMsg === "LOGO_TYPE_NOT_ALLOWED"
    ) {
      throw new AppError(firstMsg);
    }
    throw new AppError("VALIDATION_FAILED");
  }

  const normalized = normalizeAllowedLogoType(parsed.data.name, parsed.data.type);
  if (!normalized) {
    throw new AppError("LOGO_TYPE_NOT_ALLOWED");
  }

  const current = await storesRepo.findProfileById(ctx.storeId);
  if (!current) {
    throw new AppError("NOT_FOUND");
  }

  const fileId = randomUUID();
  const storagePath = `${ctx.storeId}/${fileId}.${normalized.ext}`;
  const target = await createSignedLogoUploadUrl(storagePath);

  return {
    fileId,
    ext: normalized.ext,
    signedUrl: target.signedUrl,
    token: target.token,
    contentType: normalized.mime,
  };
}

export async function finalizeLogoUpload(ctx: AuthContext, rawInput: unknown): Promise<string> {
  assertPermission(ctx, "store.update");

  const parsed = LogoUploadFinalizeSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED");
  }

  const current = await storesRepo.findProfileById(ctx.storeId);
  if (!current) {
    throw new AppError("NOT_FOUND");
  }

  const storagePath = `${ctx.storeId}/${parsed.data.fileId}.${parsed.data.ext}`;
  const info = await getLogoInfo(storagePath);
  if (!info.exists || info.size === null) {
    throw new AppError("UPLOAD_INCOMPLETE");
  }

  if (info.size <= 0) {
    await removeStoreLogoObject(storagePath).catch(() => undefined);
    throw new AppError("FILE_EMPTY");
  }

  if (info.size > LOGO_MAX_BYTES) {
    await removeStoreLogoObject(storagePath).catch(() => undefined);
    throw new AppError("LOGO_TOO_LARGE");
  }

  const headBytes = await readLogoBytesRange(storagePath, 0, Math.min(info.size - 1, 15));
  const detected = detectMagicType(headBytes);
  const expectedMime = expectedMimeForLogoExt(parsed.data.ext);
  if (detected !== expectedMime) {
    await removeStoreLogoObject(storagePath).catch(() => undefined);
    throw new AppError("FILE_CONTENT_MISMATCH");
  }

  try {
    await storesRepo.updateLogoPath(ctx.storeId, storagePath);
  } catch (err) {
    await removeStoreLogoObject(storagePath).catch(() => undefined);
    throw err;
  }

  if (current.logo_storage_path) {
    await removeStoreLogoObject(current.logo_storage_path).catch(() => undefined);
  }

  await recordAuditEvent({
    actorType: "staff",
    actorClerkUserId: ctx.userId,
    action: "store.logo_updated",
    storeId: ctx.storeId,
  });

  invalidatePublicStoreCache(ctx.storeSlug, true);

  const logoUrl = getPublicLogoUrl(storagePath);
  if (!logoUrl) {
    throw new AppError("INTERNAL");
  }
  return logoUrl;
}

export async function removeStoreLogo(ctx: AuthContext): Promise<void> {
  assertPermission(ctx, "store.update");

  const current = await storesRepo.findProfileById(ctx.storeId);
  if (!current) {
    throw new AppError("NOT_FOUND");
  }

  await storesRepo.updateLogoPath(ctx.storeId, null);

  if (current.logo_storage_path) {
    await removeStoreLogoObject(current.logo_storage_path).catch(() => undefined);
  }

  await recordAuditEvent({
    actorType: "staff",
    actorClerkUserId: ctx.userId,
    action: "store.logo_updated",
    storeId: ctx.storeId,
  });

  invalidatePublicStoreCache(ctx.storeSlug);
}
