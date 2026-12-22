import { afterEach, describe, expect, it, vi } from "vitest";
import { ROLE_PERMISSIONS } from "@/lib/domain/permissions";
import type { AuthContext } from "@/server/auth/authContext";
import { getOrderDetail, listOrders, transitionOrderStatus } from "@/server/services/ordersService";

const mocks = vi.hoisted(() => ({
  listOrders: vi.fn(),
  findById: vi.fn(),
  findEventsByOrderId: vi.fn(),
  findMemberDisplayNames: vi.fn(),
  transitionStatus: vi.fn(),
  findByOrderId: vi.fn(),
  findProfileById: vi.fn(),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/server/repos/ordersRepo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/repos/ordersRepo")>();
  return {
    ...actual,
    ordersRepo: {
      listOrders: mocks.listOrders,
      findById: mocks.findById,
      findEventsByOrderId: mocks.findEventsByOrderId,
      findMemberDisplayNames: mocks.findMemberDisplayNames,
      transitionStatus: mocks.transitionStatus,
    },
  };
});

vi.mock("@/server/repos/filesRepo", () => ({
  filesRepo: {
    findByOrderId: mocks.findByOrderId,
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

const ORDER_B_ID = "bbbb2222-2222-4222-8222-222222222222";

describe("server/services/ordersService", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("TC-ISO-01 scopes listOrders strictly to ctx.storeId", async () => {
    mocks.findProfileById.mockResolvedValue({ timezone: "Asia/Kolkata" });
    mocks.listOrders.mockResolvedValue({ rows: [], hasMore: false });

    await listOrders(OWNER_A, { status: "active" });
    expect(mocks.listOrders).toHaveBeenCalledWith(
      OWNER_A.storeId,
      expect.objectContaining({ status: "active" }),
      "Asia/Kolkata",
    );
  });

  it("TC-ISO-02 / TC-ISO-04 returns 404 and audits cross-tenant access on foreign order", async () => {
    mocks.findById.mockResolvedValue(null);

    await expect(getOrderDetail(OWNER_A, ORDER_B_ID, "route", "req-1")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      transitionOrderStatus(
        OWNER_A,
        ORDER_B_ID,
        { expectedStatus: "NEW", status: "PRINTING" },
        "req-2",
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(mocks.recordAuditEvent).toHaveBeenCalledTimes(2);
  });

  it("TC-INT-10 returns 409 STATUS_CONFLICT with currentStatus when expectedStatus is stale", async () => {
    mocks.findById.mockResolvedValue({ id: ORDER_B_ID, status: "PRINTING" });

    await expect(
      transitionOrderStatus(
        OWNER_A,
        ORDER_B_ID,
        { expectedStatus: "NEW", status: "PRINTING" },
        "req-3",
      ),
    ).rejects.toMatchObject({
      code: "STATUS_CONFLICT",
      details: { currentStatus: "PRINTING" },
    });
  });

  it("maps optional per-file print preferences and notes onto OrderDetailDto.files", async () => {
    mocks.findById.mockResolvedValue({
      id: "aaaa1111-1111-4111-8111-111111111111",
      order_number: "XR-AAAA01",
      customer_name: "Customer A",
      customer_phone: "+919811111111",
      status: "NEW",
      submitted_at: "2026-12-21T10:00:00.000Z",
      file_count: 2,
      total_size_bytes: 2048,
      print_mode: "bw",
      copies: 1,
      sides: "single",
      instructions: null,
      first_viewed_at: null,
      files_purged_at: null,
      version: 1,
      cancel_reason: null,
      printing_at: null,
      completed_at: null,
      cancelled_at: null,
    });
    mocks.findByOrderId.mockResolvedValue([
      {
        id: "f1",
        order_id: "aaaa1111-1111-4111-8111-111111111111",
        original_filename: "resume.pdf",
        extension: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 1024,
        storage_path: "s/o/f1.pdf",
        sort_index: 0,
        expires_at: "2026-12-28T10:00:00.000Z",
        deleted_at: null,
        print_mode: "colour",
        sides: "double",
        copies: 3,
        instructions: "Pages 1-2 only",
      },
      {
        id: "f2",
        order_id: "aaaa1111-1111-4111-8111-111111111111",
        original_filename: "photo.png",
        extension: "png",
        mime_type: "image/png",
        file_size_bytes: 1024,
        storage_path: "s/o/f2.png",
        sort_index: 1,
        expires_at: "2026-12-28T10:00:00.000Z",
        deleted_at: null,
        print_mode: null,
        sides: null,
        copies: null,
        instructions: null,
      },
    ]);
    mocks.findEventsByOrderId.mockResolvedValue([]);
    mocks.findMemberDisplayNames.mockResolvedValue(new Map());

    const detail = await getOrderDetail(OWNER_A, "aaaa1111-1111-4111-8111-111111111111");
    expect(detail.files[0]?.preferences).toEqual({
      printMode: "colour",
      sides: "double",
      copies: 3,
    });
    expect(detail.files[0]?.instructions).toBe("Pages 1-2 only");
    expect(detail.files[1]?.preferences).toBeUndefined();
    expect(detail.files[1]?.instructions).toBeUndefined();
  });
});
