import { describe, expect, it } from "vitest";
import {
  dedupeNames,
  detectMagicType,
  extFromLogoMime,
  hasPdfEofTrailer,
  isHeicExtensionOrMime,
  LOGO_MAX_BYTES,
  normalizeAllowedFileType,
  normalizeAllowedLogoType,
  sanitizeFilename,
  validateLogoClientFile,
} from "@/lib/domain/files";

describe("domain/files", () => {
  it("TC-UNIT-10 detects PDF, JPEG, PNG, WebP, and HEIC magic bytes", () => {
    expect(detectMagicType(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))).toBe(
      "application/pdf",
    );
    expect(detectMagicType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectMagicType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      "image/png",
    );
    expect(
      detectMagicType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])),
    ).toBe("image/webp");
    expect(
      detectMagicType(
        new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]),
      ),
    ).toBe("image/heic");
    expect(detectMagicType(new Uint8Array([1, 2, 3, 4]))).toBeNull();
  });

  it("TC-UNIT-10 detects %%EOF trailer in PDF tail bytes and maps logo extensions", () => {
    expect(hasPdfEofTrailer(new TextEncoder().encode("startxref\n123\n%%EOF\n"))).toBe(true);
    expect(hasPdfEofTrailer(new TextEncoder().encode("truncated pdf bytes"))).toBe(false);
    expect(extFromLogoMime("image/jpeg")).toBe("jpg");
    expect(extFromLogoMime("image/png")).toBe("png");
    expect(extFromLogoMime("image/webp")).toBe("webp");
  });

  it("TC-UNIT-02 normalizes extension and browser MIME types including Android empty/octet-stream", () => {
    expect(normalizeAllowedFileType("photo.JPEG", "image/jpeg")).toEqual({
      ext: "jpg",
      mime: "image/jpeg",
    });
    expect(normalizeAllowedFileType("scan.pdf", "")).toEqual({
      ext: "pdf",
      mime: "application/pdf",
    });
    expect(normalizeAllowedFileType("scan.png", "application/octet-stream")).toEqual({
      ext: "png",
      mime: "image/png",
    });
    expect(normalizeAllowedFileType("renamed.pdf", "image/png")).toBeNull();
    expect(isHeicExtensionOrMime("IMG_1234.HEIC", "image/heic")).toBe(true);
    expect(isHeicExtensionOrMime("photo.jpg", "image/jpeg")).toBe(false);
  });

  it("TC-UNIT-07 sanitizes unsafe paths, bidi/control chars, Windows reserved names, and long names", () => {
    expect(sanitizeFilename("C:\\Users\\Asha\\My:Notes?.pdf", "pdf")).toBe("My_Notes_.pdf");
    expect(sanitizeFilename("CON.pdf", "pdf")).toBe("CON_.pdf");
    expect(sanitizeFilename("\u202Eevil\u0007.jpg", "jpg")).toBe("evil.jpg");
    expect(sanitizeFilename("...", "png")).toBe("file.png");
    expect(sanitizeFilename(`${"a".repeat(220)}.pdf`, "pdf").length).toBe(180);
  });

  it("TC-UNIT-08 deduplicates filenames case-insensitively with stable numbering", () => {
    expect(dedupeNames(["notes.pdf", "Notes.pdf", "NOTES.pdf", "scan.jpg"])).toEqual([
      "notes.pdf",
      "Notes (2).pdf",
      "NOTES (3).pdf",
      "scan.jpg",
    ]);
  });

  it("validates store logo files client-side for empty, oversized, and PNG/JPG/WebP types", () => {
    expect(normalizeAllowedLogoType("logo.webp", "image/webp")).toEqual({
      ext: "webp",
      mime: "image/webp",
    });
    expect(normalizeAllowedLogoType("logo.png", "")).toEqual({
      ext: "png",
      mime: "image/png",
    });
    expect(normalizeAllowedLogoType("logo.svg", "image/svg+xml")).toBeNull();

    expect(validateLogoClientFile({ name: "logo.png", size: 0, type: "image/png" })).toBe(
      "FILE_EMPTY",
    );
    expect(
      validateLogoClientFile({ name: "logo.png", size: LOGO_MAX_BYTES + 1, type: "image/png" }),
    ).toBe("LOGO_TOO_LARGE");
    expect(validateLogoClientFile({ name: "logo.pdf", size: 1024, type: "application/pdf" })).toBe(
      "LOGO_TYPE_NOT_ALLOWED",
    );
    expect(validateLogoClientFile({ name: "logo.jpg", size: 4096, type: "image/jpeg" })).toBeNull();
  });
});
