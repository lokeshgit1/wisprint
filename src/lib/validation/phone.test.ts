import { describe, expect, it } from "vitest";
import {
  formatIndianPhoneDisplay,
  maskIndianPhone,
  normalizeIndianPhone,
} from "@/lib/validation/phone";

describe("validation/phone", () => {
  it("TC-UNIT-01 normalizes Indian mobile and landline numbers per validation spec", () => {
    expect(normalizeIndianPhone("98765 43210", "mobile")).toBe("+919876543210");
    expect(normalizeIndianPhone("+91-98765-43210", "mobile")).toBe("+919876543210");
    expect(normalizeIndianPhone("09876543210", "mobile")).toBe("+919876543210");
    expect(normalizeIndianPhone("919876543210", "mobile")).toBe("+919876543210");
    expect(normalizeIndianPhone("0091 98765 43210", "mobile")).toBe("+919876543210");

    expect(normalizeIndianPhone("020 2612 3456", "mobile")).toBeNull();
    expect(normalizeIndianPhone("020 2612 3456", "any")).toBe("+912026123456");

    expect(normalizeIndianPhone("5876543210", "mobile")).toBeNull();
    expect(normalizeIndianPhone("5876543210", "any")).toBe("+915876543210");

    expect(normalizeIndianPhone("12345", "mobile")).toBeNull();
    expect(normalizeIndianPhone("12345", "any")).toBeNull();
  });

  it("TC-UNIT-01 formats and masks E.164 phone numbers", () => {
    expect(formatIndianPhoneDisplay("+919876543210")).toBe("+91 98765 43210");
    expect(maskIndianPhone("+919876543210")).toBe("+91******3210");
  });
});
