import { describe, expect, it } from "vitest";
import { redactValue } from "@/server/infra/logger";

describe("server/infra/logger", () => {
  it("TC-UNIT-13 redacts phones, emails, JWTs, signed URLs, and sensitive keys", () => {
    const input = {
      customerName: "Asha K",
      customerPhone: "+919876543210",
      nested: {
        note: "Call 9876543210 or mail test@example.com with eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig",
        signedUrl: "https://proj.supabase.co/storage/v1/object/sign/a?token=secret123",
      },
      orderNumber: "XR-7K4P2M",
    };

    const redacted = redactValue(input) as typeof input;
    expect(redacted.customerName).toBe("[REDACTED]");
    expect(redacted.customerPhone).toBe("[REDACTED]");
    expect(redacted.nested.signedUrl).toBe("[REDACTED]");
    expect(redacted.nested.note).not.toContain("9876543210");
    expect(redacted.nested.note).not.toContain("test@example.com");
    expect(redacted.nested.note).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(redacted.orderNumber).toBe("XR-7K4P2M");
  });
});
