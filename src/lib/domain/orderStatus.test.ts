import { describe, expect, it } from "vitest";
import {
  ALLOWED_TRANSITIONS,
  ORDER_STATUSES,
  allowedNext,
  canTransition,
  isTerminalStatus,
} from "@/lib/domain/orderStatus";

describe("domain/orderStatus", () => {
  it("TC-UNIT-06 matches the exact 16-pair transition table in SQL private.is_allowed_transition", () => {
    const expectedPairs = new Set([
      "NEW->PRINTING",
      "NEW->COMPLETED",
      "NEW->CANCELLED",
      "PRINTING->COMPLETED",
      "PRINTING->CANCELLED",
    ]);

    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        expect(canTransition(from, to)).toBe(expectedPairs.has(`${from}->${to}`));
      }
    }

    expect(allowedNext("NEW")).toEqual(ALLOWED_TRANSITIONS.NEW);
    expect(allowedNext("COMPLETED")).toEqual([]);
    expect(isTerminalStatus("COMPLETED")).toBe(true);
    expect(isTerminalStatus("CANCELLED")).toBe(true);
    expect(isTerminalStatus("NEW")).toBe(false);
  });
});
