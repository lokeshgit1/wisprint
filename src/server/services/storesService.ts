import "server-only";
import { randomUUID } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { updateTag } from "next/cache";
import { auth, currentUser } from "@clerk/nextjs/server";
import { AppError } from "@/lib/domain/errors";
import { LOGO_MAX_BYTES, detectMagicType, extFromLogoMime } from "@/lib/domain/files";
import { slugifyStoreName } from "@/lib/domain/slug";
import type {
  AvailabilityInput,
  CreateStoreInput,
  UpdateStoreProfileInput,
} from "@/lib/validation/store";
import { assertPermission, type AuthContext } from "@/server/auth/authContext";
import { log } from "@/server/infra/logger";
import {
  getPublicLogoUrl,
  removeStoreLogoObject,
  uploadStoreLogoObject,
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

function invalidatePublicStoreCache(slug: string): void {
  updateTag(`store:${slug}`);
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

export async function uploadStoreLogo(ctx: AuthContext, file: File): Promise<string> {
  assertPermission(ctx, "store.update");

  if (file.size === 0) {
    throw new AppError("FILE_EMPTY");
  }
  if (file.size > LOGO_MAX_BYTES) {
    throw new AppError("FILE_TOO_LARGE");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectMagicType(bytes.subarray(0, 16));
  if (detected !== "image/png" && detected !== "image/jpeg" && detected !== "image/webp") {
    throw new AppError("FILE_TYPE_NOT_ALLOWED");
  }

  const current = await storesRepo.findProfileById(ctx.storeId);
  if (!current) {
    throw new AppError("NOT_FOUND");
  }

  const ext = extFromLogoMime(detected);
  const newPath = `${ctx.storeId}/${randomUUID()}.${ext}`;
  await uploadStoreLogoObject(newPath, bytes, detected);

  try {
    await storesRepo.updateLogoPath(ctx.storeId, newPath);
  } catch (err) {
    await removeStoreLogoObject(newPath).catch(() => undefined);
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

  invalidatePublicStoreCache(ctx.storeSlug);

  const logoUrl = getPublicLogoUrl(newPath);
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
