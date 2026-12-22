import { describe, expect, it, vi } from "vitest";
import { ROLE_PERMISSIONS } from "@/lib/domain/permissions";
import { decodeOrdersCursor } from "@/server/repos/ordersRepo";
import { selectActiveMembership, type AuthContext } from "@/server/auth/authContext";
import { OrdersQuerySchema, SeenSchema, StatusChangeSchema } from "@/lib/validation/dashboard";
import { SubmissionIntentSchema } from "@/lib/validation/submission";
import { getOrderDetail, listOrders, transitionOrderStatus } from "@/server/services/ordersService";
import { getDownloadAllManifest, getDownloadUrl } from "@/server/services/filesService";

const mocks = vi.hoisted(() => ({
  findById: vi.fn().mockResolvedValue(null),
  findForOrder: vi.fn().mockResolvedValue(null),
  listOrders: vi.fn().mockResolvedValue({ rows: [], hasMore: false }),
  findProfileById: vi.fn().mockResolvedValue({ timezone: "Asia/Kolkata" }),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/server/repos/ordersRepo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/repos/ordersRepo")>();
  return {
    ...actual,
    ordersRepo: {
      findById: mocks.findById,
      listOrders: mocks.listOrders,
    },
  };
});

vi.mock("@/server/repos/filesRepo", () => ({
  filesRepo: {
    findForOrder: mocks.findForOrder,
  },
}));

vi.mock("@/server/repos/storesRepo", () => ({
  storesRepo: {
    findProfileById: mocks.findProfileById,
  },
}));

vi.mock("@/server/services/auditService", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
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

const STORE_B_ORDER_ID = "bbbb2222-2222-4222-8222-222222222222";
const STORE_B_FILE_ID = "bbbb9999-2222-4222-8222-222222222222";

describe("isolation/TC-ISO mandatory tenant-isolation checks", () => {
  it("TC-ISO-01 Owner A listOrders queries only Store A", async () => {
    await listOrders(OWNER_A, { status: "all" });
    expect(mocks.listOrders).toHaveBeenCalledWith(
      OWNER_A.storeId,
      expect.anything(),
      "Asia/Kolkata",
    );
  });

  it("TC-ISO-02 / TC-ISO-03 / TC-ISO-04 Owner A accessing Store B order/files always gets 404 NOT_FOUND", async () => {
    await expect(getOrderDetail(OWNER_A, STORE_B_ORDER_ID)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(getDownloadUrl(OWNER_A, STORE_B_ORDER_ID, STORE_B_FILE_ID)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(getDownloadAllManifest(OWNER_A, STORE_B_ORDER_ID)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      transitionOrderStatus(OWNER_A, STORE_B_ORDER_ID, {
        expectedStatus: "NEW",
        status: "PRINTING",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("TC-ISO-05 rejects forged storeId payloads, forged cursors, and foreign active_store cookies", () => {
    expect(
      OrdersQuerySchema.safeParse({ storeId: "22222222-2222-4222-8222-222222222222" }).success,
    ).toBe(false);
    expect(
      StatusChangeSchema.safeParse({
        expectedStatus: "NEW",
        status: "PRINTING",
        storeId: "22222222-2222-4222-8222-222222222222",
      }).success,
    ).toBe(false);
    expect(
      SeenSchema.safeParse({
        orderIds: [STORE_B_ORDER_ID],
        storeId: "22222222-2222-4222-8222-222222222222",
      }).success,
    ).toBe(false);
    expect(() => decodeOrdersCursor("not-a-valid-cursor")).toThrow();

    const selected = selectActiveMembership(
      [
        {
          id: "m-a",
          role: "owner",
          store_id: OWNER_A.storeId,
          display_name: "Owner A",
          created_at: "2027-01-01T00:00:00Z",
          stores: { slug: OWNER_A.storeSlug, status: "active" },
        },
      ],
      "22222222-2222-4222-8222-222222222222",
    );
    expect(selected?.store_id).toBe(OWNER_A.storeId);
  });

  it("TC-ISO-06 rejects storeId injection on public submission intent", () => {
    const res = SubmissionIntentSchema.safeParse({
      idempotencyKey: "0b6f6d1e-3c55-4c4e-9a43-0f3f0c9d2a10",
      storeId: "22222222-2222-4222-8222-222222222222",
      customer: { name: "Asha K", phone: "9876543210" },
      consent: { accepted: true, noticeVersion: "2027-01" },
      files: [{ clientFileId: "c1", name: "a.pdf", size: 100, type: "application/pdf" }],
    });
    expect(res.success).toBe(false);
  });
});
