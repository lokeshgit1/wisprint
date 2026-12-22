import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/domain/errors";
import type { ManifestFileItem } from "@/server/repos/submissionsRepo";
import { verifySubmissionObjects } from "@/server/services/fileVerification";

const mocks = vi.hoisted(() => ({
  getDocumentInfo: vi.fn(),
  readDocumentBytesRange: vi.fn(),
  removeDocumentObjects: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/server/infra/storage", () => ({
  getDocumentInfo: mocks.getDocumentInfo,
  readDocumentBytesRange: mocks.readDocumentBytesRange,
  removeDocumentObjects: mocks.removeDocumentObjects,
}));

const BASE_FILE: ManifestFileItem = {
  file_id: "6f1c5a0e-1111-4111-8111-111111111111",
  client_file_id: "c1",
  original_filename: "sample.pdf",
  ext: "pdf",
  mime_type: "application/pdf",
  size_bytes: 2048,
  storage_path:
    "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/6f1c5a0e-1111-4111-8111-111111111111.pdf",
  sort_index: 0,
};

describe("server/services/fileVerification", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("TC-INT-05 rejects missing objects with UPLOAD_INCOMPLETE without deleting", async () => {
    mocks.getDocumentInfo.mockResolvedValue({ exists: false, size: null });

    await expect(verifySubmissionObjects([BASE_FILE])).rejects.toMatchObject({
      code: "UPLOAD_INCOMPLETE",
    });
    expect(mocks.removeDocumentObjects).not.toHaveBeenCalled();
  });

  it("TC-INT-05 rejects renamed PNG uploaded as PDF and removes offending object", async () => {
    mocks.getDocumentInfo.mockResolvedValue({ exists: true, size: 2048 });
    mocks.readDocumentBytesRange.mockResolvedValue(
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );

    await expect(verifySubmissionObjects([BASE_FILE])).rejects.toBeInstanceOf(AppError);
    await expect(verifySubmissionObjects([BASE_FILE])).rejects.toMatchObject({
      code: "FILE_CONTENT_MISMATCH",
    });
    expect(mocks.removeDocumentObjects).toHaveBeenCalledWith([BASE_FILE.storage_path]);
  });

  it("TC-INT-05 rejects truncated PDF missing %%EOF and removes offending object", async () => {
    mocks.getDocumentInfo.mockResolvedValue({ exists: true, size: 2048 });
    mocks.readDocumentBytesRange
      .mockResolvedValueOnce(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]))
      .mockResolvedValueOnce(new TextEncoder().encode("truncated stream without trailer"));

    await expect(verifySubmissionObjects([BASE_FILE])).rejects.toMatchObject({
      code: "FILE_CORRUPT",
    });
    expect(mocks.removeDocumentObjects).toHaveBeenCalledWith([BASE_FILE.storage_path]);
  });

  it("TC-INT-04 passes valid PDF with magic bytes and %%EOF trailer", async () => {
    mocks.getDocumentInfo.mockResolvedValue({ exists: true, size: 2048 });
    mocks.readDocumentBytesRange
      .mockResolvedValueOnce(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]))
      .mockResolvedValueOnce(new TextEncoder().encode("startxref\n500\n%%EOF\n"));

    await expect(verifySubmissionObjects([BASE_FILE])).resolves.toBeUndefined();
    expect(mocks.removeDocumentObjects).not.toHaveBeenCalled();
  });
});
