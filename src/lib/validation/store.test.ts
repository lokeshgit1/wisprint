import { describe, expect, it } from "vitest";
import {
  AvailabilitySchema,
  CreateStoreSchema,
  UpdateStoreProfileSchema,
} from "@/lib/validation/store";

describe("validation/store", () => {
  it("accepts valid store creation data and normalizes fields", () => {
    const parsed = CreateStoreSchema.parse({
      name: "  Lakshmi   Xerox & Prints  ",
      phone: "020 2612 3456",
      address: "  Shop 4, College Road\r\nPune 411004  ",
    });

    expect(parsed.name).toBe("Lakshmi Xerox & Prints");
    expect(parsed.phone).toBe("+912026123456");
    expect(parsed.address).toBe("Shop 4, College Road\nPune 411004");
  });

  it("rejects unknown keys such as storeId (.strict())", () => {
    const res = UpdateStoreProfileSchema.safeParse({
      name: "Lakshmi Xerox",
      phone: "9876543210",
      address: "Shop 4, Pune",
      publicPhoneVisible: true,
      storeId: "11111111-1111-4111-8111-111111111111",
    });
    expect(res.success).toBe(false);
  });

  it("validates availability status", () => {
    expect(AvailabilitySchema.safeParse({ status: "paused" }).success).toBe(true);
    expect(AvailabilitySchema.safeParse({ status: "suspended" }).success).toBe(false);
  });
});
