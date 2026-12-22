import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/domain/errors";
import { toAppError } from "@/server/infra/dbErrors";

describe("server/infra/dbErrors", () => {
  it("TC-UNIT-12 passes through existing AppError instances", () => {
    const original = new AppError("NOT_FOUND");
    expect(toAppError(original)).toBe(original);
  });

  it("TC-UNIT-12 maps P0001 domain SQL errors to AppError with status details", () => {
    const conflict = toAppError({
      code: "P0001",
      message: "STATUS_CONFLICT",
      details: "COMPLETED",
    });
    expect(conflict.code).toBe("STATUS_CONFLICT");
    expect(conflict.httpStatus).toBe(409);
    expect(conflict.details).toEqual({ currentStatus: "COMPLETED" });

    const notFound = toAppError({ code: "P0001", message: "NOT_FOUND" });
    expect(notFound.code).toBe("NOT_FOUND");
    expect(notFound.httpStatus).toBe(404);
  });

  it("TC-UNIT-12 maps internal SQL failures and unknown errors to INTERNAL (500)", () => {
    expect(toAppError({ code: "P0001", message: "SLUG_IMMUTABLE" }).code).toBe("INTERNAL");
    expect(toAppError({ code: "P0001", message: "SLUG_GENERATION_FAILED" }).code).toBe("INTERNAL");
    expect(toAppError({ code: "23505", message: "duplicate key value" }).code).toBe("INTERNAL");
    expect(toAppError(new Error("boom")).code).toBe("INTERNAL");
  });
});
