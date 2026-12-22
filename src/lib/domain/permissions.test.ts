import { describe, expect, it } from "vitest";
import {
  ADMIN_PERMISSIONS,
  PERMISSIONS,
  hasPermission,
  isBlockedWhileSuspended,
} from "@/lib/domain/permissions";

describe("domain/permissions", () => {
  it("TC-UNIT-09 grants owners all store permissions and restricts operators", () => {
    for (const permission of PERMISSIONS) {
      expect(hasPermission("owner", permission)).toBe(true);
    }

    expect(hasPermission("operator", "orders.read")).toBe(true);
    expect(hasPermission("operator", "orders.update_status")).toBe(true);
    expect(hasPermission("operator", "files.read")).toBe(true);
    expect(hasPermission("operator", "qr.read")).toBe(true);
    expect(hasPermission("operator", "store.update")).toBe(false);
    expect(hasPermission("operator", "team.manage")).toBe(false);
  });

  it("TC-UNIT-09 keeps admin permissions separate from store permissions", () => {
    for (const adminPerm of ADMIN_PERMISSIONS) {
      expect((PERMISSIONS as readonly string[]).includes(adminPerm)).toBe(false);
    }
  });

  it("TC-UNIT-09 blocks store/team mutations while suspended but allows order fulfillment", () => {
    expect(isBlockedWhileSuspended("store.update")).toBe(true);
    expect(isBlockedWhileSuspended("team.manage")).toBe(true);
    expect(isBlockedWhileSuspended("orders.read")).toBe(false);
    expect(isBlockedWhileSuspended("orders.update_status")).toBe(false);
    expect(isBlockedWhileSuspended("files.read")).toBe(false);
    expect(isBlockedWhileSuspended("qr.read")).toBe(false);
  });
});
