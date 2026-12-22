import { describe, expect, it } from "vitest";
import { AppError, ERROR_CODES, isErrorCode } from "@/lib/domain/errors";
import { getErrorMessage } from "@/lib/copy/messages.en";

describe("domain/errors", () => {
  it("TC-UNIT-12 maps every error code to its configured HTTP status and copy", () => {
    for (const [code, status] of Object.entries(ERROR_CODES)) {
      expect(isErrorCode(code)).toBe(true);
      const err = new AppError(code as keyof typeof ERROR_CODES);
      expect(err.httpStatus).toBe(status);
      expect(getErrorMessage(code).length).toBeGreaterThan(0);
    }
  });

  it("TC-UNIT-12 falls back to INTERNAL copy for unknown error codes", () => {
    expect(isErrorCode("NON_EXISTENT")).toBe(false);
    expect(getErrorMessage("NON_EXISTENT")).toBe(getErrorMessage("INTERNAL"));
  });
});
