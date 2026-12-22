import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/domain/errors";
import { ROLE_PERMISSIONS } from "@/lib/domain/permissions";
import {
  assertPermission,
  selectActiveMembership,
  type AuthContext,
} from "@/server/auth/authContext";

describe("server/auth/authContext", () => {
  const rows = [
    {
      id: "m-op",
      role: "operator" as const,
      store_id: "store-op",
      display_name: "Op",
      created_at: "2026-12-18T00:00:00Z",
      stores: { slug: "op-store-1234", status: "active" as const },
    },
    {
      id: "m-own",
      role: "owner" as const,
      store_id: "store-own",
      display_name: "Owner",
      created_at: "2026-12-18T01:00:00Z",
      stores: { slug: "own-store-1234", status: "active" as const },
    },
  ];

  it("ignores foreign store IDs in xr_active_store cookie and falls back to owner membership", () => {
    const selected = selectActiveMembership(rows, "foreign-store-id");
    expect(selected?.store_id).toBe("store-own");
  });

  it("uses xr_active_store cookie when it matches an active membership", () => {
    const selected = selectActiveMembership(rows, "store-op");
    expect(selected?.store_id).toBe("store-op");
  });

  it("enforces suspended store restrictions while keeping order fulfillment allowed", () => {
    const suspendedOwner: AuthContext = {
      userId: "user_1",
      storeId: "store-own",
      storeSlug: "own-store-1234",
      storeStatus: "suspended",
      role: "owner",
      permissions: new Set(ROLE_PERMISSIONS.owner),
      membershipId: "m-own",
      displayName: "Owner",
    };

    expect(() => assertPermission(suspendedOwner, "orders.read")).not.toThrow();
    expect(() => assertPermission(suspendedOwner, "orders.update_status")).not.toThrow();
    expect(() => assertPermission(suspendedOwner, "store.update")).toThrowError(AppError);
  });
});
