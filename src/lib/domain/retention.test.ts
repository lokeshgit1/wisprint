import { describe, expect, it } from "vitest";
import { computeFileExpiry } from "@/lib/domain/retention";

describe("domain/retention", () => {
  it("TC-UNIT-11 computes 7d active, 72h completed, 24h cancelled, capped at 7d from submission", () => {
    const submittedAt = new Date("2027-01-01T00:00:00Z");

    expect(computeFileExpiry({ status: "NEW", submittedAt }).toISOString()).toBe(
      "2027-01-08T00:00:00.000Z",
    );

    expect(
      computeFileExpiry({
        status: "COMPLETED",
        submittedAt,
        completedAt: new Date("2027-01-01T02:00:00Z"),
      }).toISOString(),
    ).toBe("2027-01-04T02:00:00.000Z");

    expect(
      computeFileExpiry({
        status: "CANCELLED",
        submittedAt,
        cancelledAt: new Date("2027-01-01T02:00:00Z"),
      }).toISOString(),
    ).toBe("2027-01-02T02:00:00.000Z");

    // Completing on day 6 must still cap at day 7 from submittedAt
    expect(
      computeFileExpiry({
        status: "COMPLETED",
        submittedAt,
        completedAt: new Date("2027-01-07T00:00:00Z"),
      }).toISOString(),
    ).toBe("2027-01-08T00:00:00.000Z");
  });
});
