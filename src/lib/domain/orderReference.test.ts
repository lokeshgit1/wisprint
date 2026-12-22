import { describe, expect, it } from "vitest";
import { isValidOrderReference, normalizeOrderReference } from "@/lib/domain/orderReference";

describe("domain/orderReference", () => {
  it("TC-UNIT-03 accepts valid XR- Crockford Base32 references and normalizes casing", () => {
    expect(isValidOrderReference("XR-7K4P2M")).toBe(true);
    expect(isValidOrderReference(" xr-7k4p2m ")).toBe(true);
    expect(normalizeOrderReference(" xr-7k4p2m ")).toBe("XR-7K4P2M");
  });

  it("TC-UNIT-03 rejects excluded letters (I, L, O, U) and malformed references", () => {
    expect(isValidOrderReference("XR-7I4P2M")).toBe(false);
    expect(isValidOrderReference("XR-7L4P2M")).toBe(false);
    expect(isValidOrderReference("XR-7O4P2M")).toBe(false);
    expect(isValidOrderReference("XR-7U4P2M")).toBe(false);
    expect(isValidOrderReference("XR7K4P2M")).toBe(false);
    expect(isValidOrderReference("XR-7K4P2")).toBe(false);
  });
});
