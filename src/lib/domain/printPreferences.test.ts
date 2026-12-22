import { describe, expect, it } from "vitest";
import {
  formatCompactPrintPreferences,
  resolveFilePrintSettings,
} from "@/lib/domain/printPreferences";

describe("lib/domain/printPreferences", () => {
  it("inherits order defaults when no file overrides are present", () => {
    const resolved = resolveFilePrintSettings(
      { printMode: "bw", sides: "single", copies: 2 },
      undefined,
    );

    expect(resolved).toEqual({
      printMode: "bw",
      sides: "single",
      copies: 2,
      instructions: null,
      hasCustomPreferences: false,
    });
    expect(formatCompactPrintPreferences(resolved)).toBe("B&W · Single-sided · 2 copies");
  });

  it("overrides only specified per-file fields and preserves remaining order defaults", () => {
    const resolved = resolveFilePrintSettings(
      { printMode: "bw", sides: "single", copies: 1 },
      { printMode: "colour", copies: 4, instructions: "  Print pages 1-3 only  " },
    );

    expect(resolved).toEqual({
      printMode: "colour",
      sides: "single",
      copies: 4,
      instructions: "Print pages 1-3 only",
      hasCustomPreferences: true,
    });
    expect(formatCompactPrintPreferences(resolved)).toBe("Colour · Single-sided · 4 copies");
  });
});
