import { afterEach, describe, expect, it, vi } from "vitest";
import { ROLE_PERMISSIONS } from "@/lib/domain/permissions";
import type { AuthContext } from "@/server/auth/authContext";
import {
  getDownloadAllManifest,
  getDownloadUrl,
  getPreviewUrl,
} from "@/server/services/filesService";

const mocks = vi.hoisted(() => ({
  findForOrder: vi.fn(),
  findByOrderId: vi.fn(),
  findOrderById: vi.fn(),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
  createSignedDocumentReadUrl: vi.fn().mockResolvedValue("https://signed.local/file"),
}));

vi.mock("@/server/repos/filesRepo", () => ({
  filesRepo: {
    findForOrder: mocks.findForOrder,
    findByOrderId: mocks.findByOrderId,
  },
}));

vi.mock("@/server/repos/ordersRepo", () => ({
  ordersRepo: {
    findById: mocks.findOrderById,
  },
}));

vi.mock("@/server/services/auditService", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
}));

vi.mock("@/server/infra/storage", () => ({
  createSignedDocumentReadUrl: mocks.createSignedDocumentReadUrl,
}));

vi.mock("@/server/infra/logger", () => ({
  log: vi.fn(),
}));

const OWNER_A: AuthContext = {
  userId: "user_A_owner",
  storeId: "11111111-1111-4111-8111-111111111111",
  storeSlug: "alpha-xerox-test1",
  storeStatus: "active",
  role: "owner",
  permissions: new Set(ROLE_PERMISSIONS.owner),
  membershipId: "m-a",
  displayName: "Owner A",
};

const ORDER_ID = "aaaa1111-1111-4111-8111-111111111111";
const FILE_ID_1 = "aaaa9999-1111-4111-8111-111111111111";
const FILE_ID_2 = "aaaa8888-1111-4111-8111-111111111111";

describe("server/services/filesService", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("TC-INT-08 blocks signed URL creation if audit insert fails (503 SERVICE_UNAVAILABLE)", async () => {
    const fileRow = {
      id: FILE_ID_1,
      order_id: ORDER_ID,
      original_filename: "notes.pdf",
      extension: "pdf",
      mime_type: "application/pdf",
      file_size_bytes: 1024,
      storage_path: `${OWNER_A.storeId}/${ORDER_ID}/${FILE_ID_1}.pdf`,
      sort_index: 0,
      expires_at: "2027-01-08T00:00:00Z",
      deleted_at: null,
    };

    mocks.findForOrder.mockResolvedValue(fileRow);
    mocks.findByOrderId.mockResolvedValue([fileRow]);
    mocks.recordAuditEvent.mockRejectedValueOnce(new Error("audit DB down"));

    await expect(getPreviewUrl(OWNER_A, ORDER_ID, FILE_ID_1, "req-1")).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
    expect(mocks.createSignedDocumentReadUrl).not.toHaveBeenCalled();
  });

  it("TC-ISO-03 / TC-ISO-11 audits cross-tenant or mismatched order/file lookups and returns 404", async () => {
    mocks.findForOrder.mockResolvedValue(null);

    await expect(getDownloadUrl(OWNER_A, ORDER_ID, FILE_ID_1, "req-2")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "security.cross_tenant_attempt",
        storeId: OWNER_A.storeId,
      }),
    );
  });

  it("TC-INT-17 builds download-all manifest with deduplicated names and skipped expired files", async () => {
    mocks.findOrderById.mockResolvedValue({
      id: ORDER_ID,
      order_number: "XR-7K4P2M",
    });
    mocks.findByOrderId.mockResolvedValue([
      {
        id: FILE_ID_1,
        order_id: ORDER_ID,
        original_filename: "notes.pdf",
        extension: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 1024,
        storage_path: `${OWNER_A.storeId}/${ORDER_ID}/${FILE_ID_1}.pdf`,
        sort_index: 0,
        expires_at: "2027-01-08T00:00:00Z",
        deleted_at: null,
      },
      {
        id: FILE_ID_2,
        order_id: ORDER_ID,
        original_filename: "notes.pdf",
        extension: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 2048,
        storage_path: `${OWNER_A.storeId}/${ORDER_ID}/${FILE_ID_2}.pdf`,
        sort_index: 1,
        expires_at: "2027-01-08T00:00:00Z",
        deleted_at: "2027-01-02T00:00:00Z",
      },
    ]);

    const manifest = await getDownloadAllManifest(OWNER_A, ORDER_ID, "req-3");
    expect(manifest.zipName).toBe("XR-7K4P2M.zip");
    expect(manifest.files).toHaveLength(1);
    expect(manifest.files[0]?.name).toBe("notes.pdf");
    expect(manifest.skipped).toEqual([{ fileId: FILE_ID_2, name: "notes (2).pdf" }]);
  });

  it("TC-INT-17 returns 410 FILE_EXPIRED when all files are expired", async () => {
    mocks.findOrderById.mockResolvedValue({ id: ORDER_ID, order_number: "XR-7K4P2M" });
    mocks.findByOrderId.mockResolvedValue([
      {
        id: FILE_ID_1,
        order_id: ORDER_ID,
        original_filename: "notes.pdf",
        extension: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 1024,
        storage_path: `${OWNER_A.storeId}/${ORDER_ID}/${FILE_ID_1}.pdf`,
        sort_index: 0,
        expires_at: "2027-01-08T00:00:00Z",
        deleted_at: "2027-01-02T00:00:00Z",
      },
    ]);

    await expect(getDownloadAllManifest(OWNER_A, ORDER_ID, "req-4")).rejects.toMatchObject({
      code: "FILE_EXPIRED",
    });
  });
});
