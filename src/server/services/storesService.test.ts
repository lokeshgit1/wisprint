import { afterEach, describe, expect, it, vi } from "vitest";
import { LOGO_MAX_BYTES } from "@/lib/domain/files";
import { ROLE_PERMISSIONS } from "@/lib/domain/permissions";
import type { AuthContext } from "@/server/auth/authContext";

const mocks = vi.hoisted(() => ({
  findProfileById: vi.fn(),
  updateLogoPath: vi.fn().mockResolvedValue(undefined),
  createSignedLogoUploadUrl: vi.fn().mockResolvedValue({
    signedUrl: "https://storage.local/upload",
    token: "signed-token",
  }),
  getLogoInfo: vi.fn(),
  readLogoBytesRange: vi.fn(),
  removeStoreLogoObject: vi.fn().mockResolvedValue(undefined),
  getPublicLogoUrl: vi.fn((path: string | null) =>
    path ? `https://cdn.local/store-logos/${path}` : null,
  ),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidateTag: mocks.revalidateTag,
  updateTag: mocks.updateTag,
}));

vi.mock("@/server/repos/storesRepo", () => ({
  storesRepo: {
    findProfileById: mocks.findProfileById,
    updateLogoPath: mocks.updateLogoPath,
  },
}));

vi.mock("@/server/infra/storage", () => ({
  createSignedLogoUploadUrl: mocks.createSignedLogoUploadUrl,
  getLogoInfo: mocks.getLogoInfo,
  readLogoBytesRange: mocks.readLogoBytesRange,
  removeStoreLogoObject: mocks.removeStoreLogoObject,
  getPublicLogoUrl: mocks.getPublicLogoUrl,
}));

vi.mock("@/server/services/auditService", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
}));

vi.mock("@/server/infra/logger", () => ({
  log: vi.fn(),
}));

import { createLogoUploadIntent, finalizeLogoUpload } from "@/server/services/storesService";

const OWNER_CTX: AuthContext = {
  userId: "user_owner",
  storeId: "11111111-1111-4111-8111-111111111111",
  storeSlug: "alpha-xerox-1234",
  storeStatus: "active",
  role: "owner",
  permissions: new Set(ROLE_PERMISSIONS.owner),
  membershipId: "m-owner",
  displayName: "Owner",
};

const FILE_UUID = "22222222-2222-4222-8222-222222222222";

describe("server/services/storesService (signed logo upload)", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects oversized or disallowed logo intent before signing URL", async () => {
    await expect(
      createLogoUploadIntent(OWNER_CTX, {
        name: "big.png",
        size: LOGO_MAX_BYTES + 1,
        type: "image/png",
      }),
    ).rejects.toMatchObject({ code: "LOGO_TOO_LARGE" });

    await expect(
      createLogoUploadIntent(OWNER_CTX, {
        name: "vector.svg",
        size: 1024,
        type: "image/svg+xml",
      }),
    ).rejects.toMatchObject({ code: "LOGO_TYPE_NOT_ALLOWED" });

    expect(mocks.createSignedLogoUploadUrl).not.toHaveBeenCalled();
  });

  it("creates a store-scoped signed upload URL on valid logo intent", async () => {
    mocks.findProfileById.mockResolvedValueOnce({
      id: OWNER_CTX.storeId,
      logo_storage_path: null,
    });

    const intent = await createLogoUploadIntent(OWNER_CTX, {
      name: "brand.png",
      size: 2048,
      type: "image/png",
    });

    expect(intent.ext).toBe("png");
    expect(intent.contentType).toBe("image/png");
    expect(mocks.createSignedLogoUploadUrl).toHaveBeenCalledWith(
      `${OWNER_CTX.storeId}/${intent.fileId}.png`,
    );
  });

  it("deletes mismatched-magic-byte objects on finalize and throws FILE_CONTENT_MISMATCH", async () => {
    mocks.findProfileById.mockResolvedValueOnce({
      id: OWNER_CTX.storeId,
      logo_storage_path: null,
    });
    mocks.getLogoInfo.mockResolvedValueOnce({ exists: true, size: 1024 });
    // JPEG bytes uploaded under .png extension
    mocks.readLogoBytesRange.mockResolvedValueOnce(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]));

    await expect(
      finalizeLogoUpload(OWNER_CTX, { fileId: FILE_UUID, ext: "png" }),
    ).rejects.toMatchObject({ code: "FILE_CONTENT_MISMATCH" });

    expect(mocks.removeStoreLogoObject).toHaveBeenCalledWith(
      `${OWNER_CTX.storeId}/${FILE_UUID}.png`,
    );
    expect(mocks.updateLogoPath).not.toHaveBeenCalled();
  });

  it("commits new logo, deletes old logo, records audit event, and calls revalidateTag on valid finalize", async () => {
    const oldPath = `${OWNER_CTX.storeId}/99999999-9999-4999-8999-999999999999.jpg`;
    mocks.findProfileById.mockResolvedValueOnce({
      id: OWNER_CTX.storeId,
      logo_storage_path: oldPath,
    });
    mocks.getLogoInfo.mockResolvedValueOnce({ exists: true, size: 2048 });
    mocks.readLogoBytesRange.mockResolvedValueOnce(
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );

    const logoUrl = await finalizeLogoUpload(OWNER_CTX, { fileId: FILE_UUID, ext: "png" });

    const newPath = `${OWNER_CTX.storeId}/${FILE_UUID}.png`;
    expect(logoUrl).toBe(`https://cdn.local/store-logos/${newPath}`);
    expect(mocks.updateLogoPath).toHaveBeenCalledWith(OWNER_CTX.storeId, newPath);
    expect(mocks.removeStoreLogoObject).toHaveBeenCalledWith(oldPath);
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith({
      actorType: "staff",
      actorClerkUserId: OWNER_CTX.userId,
      action: "store.logo_updated",
      storeId: OWNER_CTX.storeId,
    });
    expect(mocks.revalidateTag).toHaveBeenCalledWith(`store:${OWNER_CTX.storeSlug}`, { expire: 0 });
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });

  it("ignores forged storeId/storagePath keys in LogoUploadFinalizeSchema and scopes solely to ctx.storeId", async () => {
    await expect(
      finalizeLogoUpload(OWNER_CTX, {
        fileId: FILE_UUID,
        ext: "png",
        storeId: "99999999-9999-4999-8999-999999999999",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });
});
