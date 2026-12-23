export const LOGO_MAX_BYTES = 1_048_576; // 1 MB
export const MAX_FILENAME_LENGTH = 180;

export type DetectedImageType = "image/png" | "image/jpeg" | "image/webp";
export type DetectedDocumentType = "application/pdf" | "image/jpeg" | "image/png" | "image/heic";
export type AllowedDocMime = "application/pdf" | "image/jpeg" | "image/png";
export type AllowedDocExt = "pdf" | "jpg" | "png";
export type AllowedLogoMime = DetectedImageType;
export type AllowedLogoExt = "png" | "jpg" | "webp";

const WINDOWS_RESERVED_NAMES = new Set([
  "CON",
  "PRN",
  "AUX",
  "NUL",
  "COM1",
  "COM2",
  "COM3",
  "COM4",
  "COM5",
  "COM6",
  "COM7",
  "COM8",
  "COM9",
  "LPT1",
  "LPT2",
  "LPT3",
  "LPT4",
  "LPT5",
  "LPT6",
  "LPT7",
  "LPT8",
  "LPT9",
]);

export function detectMagicType(bytes: Uint8Array): DetectedDocumentType | "image/webp" | null {
  if (bytes.length >= 5) {
    // %PDF- anywhere in first 1024 bytes (normally at offset 0)
    const searchLimit = Math.min(bytes.length - 4, 1020);
    for (let i = 0; i <= searchLimit; i++) {
      if (
        bytes[i] === 0x25 &&
        bytes[i + 1] === 0x50 &&
        bytes[i + 2] === 0x44 &&
        bytes[i + 3] === 0x46 &&
        bytes[i + 4] === 0x2d
      ) {
        return "application/pdf";
      }
    }
  }

  if (bytes.length >= 8) {
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return "image/png";
    }
  }

  if (bytes.length >= 3) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return "image/jpeg";
    }
  }

  if (bytes.length >= 12) {
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return "image/webp";
    }

    if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
      const brand = String.fromCharCode(
        bytes[8] ?? 0,
        bytes[9] ?? 0,
        bytes[10] ?? 0,
        bytes[11] ?? 0,
      );
      if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) {
        return "image/heic";
      }
    }
  }

  return null;
}

export function extFromLogoMime(mime: DetectedImageType): "png" | "jpg" | "webp" {
  switch (mime) {
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
  }
}

export function hasPdfEofTrailer(tailBytes: Uint8Array): boolean {
  const text = new TextDecoder("latin1").decode(tailBytes);
  return text.includes("%%EOF");
}

export function getLowercaseExtension(filename: string): string {
  const lastSegment = filename.split(/[/\\]/).pop() ?? "";
  const dotIdx = lastSegment.lastIndexOf(".");
  if (dotIdx <= 0) return "";
  return lastSegment
    .slice(dotIdx + 1)
    .trim()
    .toLowerCase();
}

export function isHeicExtensionOrMime(filename: string, mimeType: string): boolean {
  const ext = getLowercaseExtension(filename);
  const mime = mimeType.trim().toLowerCase();
  return ext === "heic" || ext === "heif" || mime === "image/heic" || mime === "image/heif";
}

function normalizeByExtMap<TExt extends string, TMime extends string>(
  filename: string,
  declaredType: string,
  extMap: Record<string, { ext: TExt; mime: TMime }>,
): { ext: TExt; mime: TMime } | null {
  const rawExt = getLowercaseExtension(filename);
  const rawMime = declaredType.trim().toLowerCase();

  const fromExt = extMap[rawExt];
  if (!fromExt) {
    return null;
  }

  // Empty or generic octet-stream types from Android pickers resolve from extension.
  if (!rawMime || rawMime === "application/octet-stream") {
    return fromExt;
  }

  if (rawMime !== fromExt.mime) {
    return null;
  }

  return fromExt;
}

export function normalizeAllowedFileType(
  filename: string,
  declaredType: string,
): { ext: AllowedDocExt; mime: AllowedDocMime } | null {
  return normalizeByExtMap(filename, declaredType, {
    pdf: { ext: "pdf", mime: "application/pdf" },
    jpg: { ext: "jpg", mime: "image/jpeg" },
    jpeg: { ext: "jpg", mime: "image/jpeg" },
    png: { ext: "png", mime: "image/png" },
  });
}

export function normalizeAllowedLogoType(
  filename: string,
  declaredType: string,
): { ext: AllowedLogoExt; mime: AllowedLogoMime } | null {
  return normalizeByExtMap(filename, declaredType, {
    png: { ext: "png", mime: "image/png" },
    jpg: { ext: "jpg", mime: "image/jpeg" },
    jpeg: { ext: "jpg", mime: "image/jpeg" },
    webp: { ext: "webp", mime: "image/webp" },
  });
}

export function validateLogoClientFile(file: {
  name: string;
  size: number;
  type: string;
}): "FILE_EMPTY" | "LOGO_TOO_LARGE" | "LOGO_TYPE_NOT_ALLOWED" | null {
  if (file.size <= 0) {
    return "FILE_EMPTY";
  }
  if (file.size > LOGO_MAX_BYTES) {
    return "LOGO_TOO_LARGE";
  }
  if (!normalizeAllowedLogoType(file.name, file.type)) {
    return "LOGO_TYPE_NOT_ALLOWED";
  }
  return null;
}

export function sanitizeFilename(rawName: string, normalizedExt: AllowedDocExt): string {
  // 1. Unicode NFC
  let name = rawName.normalize("NFC");

  // 2. Last path segment
  const slashIdx = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  if (slashIdx >= 0) {
    name = name.slice(slashIdx + 1);
  }

  // 3. Remove control chars and bidi overrides
  name = name.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "");

  // 4. Replace Windows/POSIX forbidden filename chars
  name = name.replace(/[<>:"/\\|?*]/g, "_");

  // 5. Collapse whitespace, trim, strip trailing dots and spaces
  name = name
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "");

  // 6. Split base and replace extension with normalized one
  const dotIdx = name.lastIndexOf(".");
  let base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
  base = base.replace(/[. ]+$/, "");

  // 7. Guard Windows reserved device names
  if (WINDOWS_RESERVED_NAMES.has(base.toUpperCase())) {
    base = `${base}_`;
  }

  // 8. Empty base fallback
  if (!base) {
    base = "file";
  }

  // 9. Truncate base cleanly without splitting surrogate pairs
  const suffix = `.${normalizedExt}`;
  const maxBaseCodeUnits = MAX_FILENAME_LENGTH - suffix.length;
  if (base.length > maxBaseCodeUnits) {
    const chars = Array.from(base);
    let truncated = "";
    for (const ch of chars) {
      if (truncated.length + ch.length > maxBaseCodeUnits) break;
      truncated += ch;
    }
    base = truncated.replace(/[. ]+$/, "") || "file";
  }

  return `${base}${suffix}`;
}

export function dedupeNames(filenames: readonly string[]): string[] {
  const seenCounts = new Map<string, number>();
  return filenames.map((name) => {
    const key = name.toLowerCase();
    const count = seenCounts.get(key) ?? 0;
    seenCounts.set(key, count + 1);
    if (count === 0) {
      return name;
    }

    const dotIdx = name.lastIndexOf(".");
    const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
    const ext = dotIdx > 0 ? name.slice(dotIdx) : "";
    let candidate = `${base} (${count + 1})${ext}`;
    while (seenCounts.has(candidate.toLowerCase())) {
      const nextCount = (seenCounts.get(key) ?? count) + 1;
      seenCounts.set(key, nextCount);
      candidate = `${base} (${nextCount + 1})${ext}`;
    }
    seenCounts.set(candidate.toLowerCase(), 1);
    return candidate;
  });
}
