export type PrintMode = "bw" | "colour" | "unspecified";
export type PrintSides = "single" | "double" | "unspecified";

export type PrintPreferences = {
  printMode: PrintMode;
  copies: number;
  sides: PrintSides;
};

export type PartialFilePrintPreferences = {
  printMode?: PrintMode | null;
  sides?: PrintSides | null;
  copies?: number | null;
  instructions?: string | null;
};

export type ResolvedFilePrintSettings = {
  printMode: PrintMode;
  sides: PrintSides;
  copies: number;
  instructions: string | null;
  hasCustomPreferences: boolean;
};

/**
 * Resolves effective print settings for a single file by combining optional
 * file-level overrides with order-level defaults.
 */
export function resolveFilePrintSettings(
  orderPreferences: PrintPreferences,
  fileOverrides?: PartialFilePrintPreferences | null,
): ResolvedFilePrintSettings {
  const hasCustomMode = fileOverrides?.printMode !== undefined && fileOverrides.printMode !== null;
  const hasCustomSides = fileOverrides?.sides !== undefined && fileOverrides.sides !== null;
  const hasCustomCopies = fileOverrides?.copies !== undefined && fileOverrides.copies !== null;
  const note =
    typeof fileOverrides?.instructions === "string" && fileOverrides.instructions.trim().length > 0
      ? fileOverrides.instructions.trim()
      : null;

  return {
    printMode: hasCustomMode ? (fileOverrides.printMode as PrintMode) : orderPreferences.printMode,
    sides: hasCustomSides ? (fileOverrides.sides as PrintSides) : orderPreferences.sides,
    copies: hasCustomCopies ? (fileOverrides.copies as number) : orderPreferences.copies,
    instructions: note,
    hasCustomPreferences: hasCustomMode || hasCustomSides || hasCustomCopies || note !== null,
  };
}

/**
 * Formats non-default print settings into a compact single-line summary.
 */
export function formatCompactPrintPreferences(prefs: {
  printMode?: PrintMode | null;
  sides?: PrintSides | null;
  copies?: number | null;
}): string {
  const parts: string[] = [];
  if (prefs.printMode === "bw") parts.push("B&W");
  if (prefs.printMode === "colour") parts.push("Colour");
  if (prefs.sides === "single") parts.push("Single-sided");
  if (prefs.sides === "double") parts.push("Double-sided");
  const copies = prefs.copies ?? null;
  if (copies !== null && (copies > 1 || parts.length > 0)) {
    parts.push(`${copies} ${copies === 1 ? "copy" : "copies"}`);
  }
  return parts.join(" · ");
}
