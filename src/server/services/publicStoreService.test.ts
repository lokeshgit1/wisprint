import { describe, expect, it, vi } from "vitest";
import { mapPublicStoreRow } from "@/server/services/publicStoreService";

vi.mock("@/server/infra/storage", () => ({
  getPublicLogoUrl: (path: string | null) => (path ? `https://cdn.example/${path}` : null),
}));

describe("server/services/publicStoreService", () => {
  it("exposes public fields when active and hides phone if public_phone_visible is false", () => {
    const active = mapPublicStoreRow({
      slug: "lakshmi-xerox-k4p2",
      name: "Lakshmi Xerox",
      phone: "+919876543210",
      public_phone_visible: false,
      address: "Shop 4, Pune",
      logo_storage_path: null,
      status: "active",
    });

    expect(active.store.availability).toBe("accepting");
    expect(active.store.phone).toBeNull();
    expect(active.limits.maxFiles).toBe(10);
  });

  it("strips store details when suspended (DEC-038)", () => {
    const suspended = mapPublicStoreRow({
      slug: "suspended-test4",
      name: "Secret Name",
      phone: "+919876543210",
      public_phone_visible: true,
      address: "Secret Address",
      logo_storage_path: "111/222.png",
      status: "suspended",
    });

    expect(suspended.store).toEqual({
      slug: "suspended-test4",
      name: null,
      address: null,
      phone: null,
      logoUrl: null,
      availability: "unavailable",
    });
  });
});
