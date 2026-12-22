import { describe, expect, it } from "vitest";
import { OrdersQuerySchema, SeenSchema, StatusChangeSchema } from "@/lib/validation/dashboard";

describe("validation/dashboard", () => {
  it("validates orders query filters, limit, and 366-day max date span", () => {
    expect(OrdersQuerySchema.parse({}).status).toBe("active");
    expect(OrdersQuerySchema.safeParse({ from: "2027-02-01", to: "2027-01-01" }).success).toBe(
      false,
    );
    expect(OrdersQuerySchema.safeParse({ from: "2026-01-01", to: "2027-01-05" }).success).toBe(
      false,
    );
    expect(OrdersQuerySchema.safeParse({ from: "2027-01-01", to: "2027-01-31" }).success).toBe(
      true,
    );
  });

  it("enforces cancelReason only with CANCELLED and rejects unknown storeId", () => {
    expect(
      StatusChangeSchema.safeParse({
        expectedStatus: "NEW",
        status: "PRINTING",
        cancelReason: "Duplicate",
      }).success,
    ).toBe(false);

    expect(
      StatusChangeSchema.safeParse({
        expectedStatus: "NEW",
        status: "CANCELLED",
        cancelReason: "Customer did not come",
      }).success,
    ).toBe(true);

    expect(
      SeenSchema.safeParse({
        orderIds: ["11111111-1111-4111-8111-111111111111"],
        storeId: "22222222-2222-4222-8222-222222222222",
      }).success,
    ).toBe(false);
  });
});
