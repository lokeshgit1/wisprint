import { describe, expect, it } from "vitest";
import { normalizeAndValidateSlug, slugifyStoreName } from "@/lib/domain/slug";

describe("domain/slug", () => {
  it("TC-UNIT-04 slugifies store names per ADR-0008 and DEC-030", () => {
    expect(slugifyStoreName("Lakshmi Xerox")).toBe("lakshmi-xerox");
    expect(slugifyStoreName("Sri Sai Prints & Stationery")).toBe("sri-sai-prints-and-stationery");
    expect(slugifyStoreName("Café Copy Centre")).toBe("cafe-copy-centre");
    expect(slugifyStoreName("श्री गणेश ज़ेरॉक्स")).toBe("store");
    expect(slugifyStoreName("A1")).toBe("store");
  });

  it("TC-UNIT-04 truncates long store names cleanly at a hyphen boundary <= 40 chars", () => {
    const base = slugifyStoreName("Shri Mahalaxmi Digital Colour Xerox and Lamination Centre Pune");
    expect(base.length).toBeLessThanOrEqual(40);
    expect(base.endsWith("-")).toBe(false);
    expect(base).toBe("shri-mahalaxmi-digital-colour-xerox-and");
  });

  it("TC-UNIT-05 normalizes and validates slugs without DB calls", () => {
    expect(normalizeAndValidateSlug("  Lakshmi-Xerox-K4P2 ")).toBe("lakshmi-xerox-k4p2");
    expect(normalizeAndValidateSlug("ab")).toBeNull();
    expect(normalizeAndValidateSlug("bad/slug")).toBeNull();
    expect(normalizeAndValidateSlug("bad_slug")).toBeNull();
    expect(normalizeAndValidateSlug("a".repeat(61))).toBeNull();
  });
});
