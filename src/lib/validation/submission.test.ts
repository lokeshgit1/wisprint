import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, MAX_FILES_PER_ORDER, PRIVACY_NOTICE_VERSION } from "@/lib/constants";
import {
  FinalizeSchema,
  SubmissionIntentSchema,
  buildCanonicalManifestString,
} from "@/lib/validation/submission";

const VALID_INTENT = {
  idempotencyKey: "0b6f6d1e-3c55-4c4e-9a43-0f3f0c9d2a10",
  customer: { name: "  Asha   K ", phone: "98765 43210" },
  preferences: { printMode: "bw" as const, copies: 2, sides: "double" as const },
  instructions: "  Please staple \n\n\n\n back to back  ",
  consent: { accepted: true as const, noticeVersion: PRIVACY_NOTICE_VERSION },
  files: [
    { clientFileId: "c1", name: "Assignment 3.pdf", size: 2_483_021, type: "application/pdf" },
    { clientFileId: "c2", name: "photo.JPG", size: 1_830_221, type: "image/jpeg" },
  ],
};

describe("validation/submission", () => {
  it("TC-UNIT-02 validates and normalizes a valid submission intent", () => {
    const parsed = SubmissionIntentSchema.parse(VALID_INTENT);
    expect(parsed.customer.name).toBe("Asha K");
    expect(parsed.customer.phone).toBe("+919876543210");
    expect(parsed.instructions).toBe("Please staple\n\nback to back");
  });

  it("TC-UNIT-02 enforces file count, 0 B, 20 MB, 50 MB total, HEIC, and mismatch limits", () => {
    expect(
      SubmissionIntentSchema.safeParse({
        ...VALID_INTENT,
        files: [],
      }).success,
    ).toBe(false);

    expect(
      SubmissionIntentSchema.safeParse({
        ...VALID_INTENT,
        files: Array.from({ length: MAX_FILES_PER_ORDER + 1 }, (_, i) => ({
          clientFileId: `c${i}`,
          name: `doc-${i}.pdf`,
          size: 1024,
          type: "application/pdf",
        })),
      }).success,
    ).toBe(false);

    expect(
      SubmissionIntentSchema.safeParse({
        ...VALID_INTENT,
        files: [{ clientFileId: "c1", name: "empty.pdf", size: 0, type: "application/pdf" }],
      }).success,
    ).toBe(false);

    expect(
      SubmissionIntentSchema.safeParse({
        ...VALID_INTENT,
        files: [
          {
            clientFileId: "c1",
            name: "too-big.pdf",
            size: MAX_FILE_BYTES + 1,
            type: "application/pdf",
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      SubmissionIntentSchema.safeParse({
        ...VALID_INTENT,
        files: [
          { clientFileId: "c1", name: "a.pdf", size: 20_000_000, type: "application/pdf" },
          { clientFileId: "c2", name: "b.pdf", size: 20_000_000, type: "application/pdf" },
          { clientFileId: "c3", name: "c.pdf", size: 12_428_801, type: "application/pdf" },
        ],
      }).success,
    ).toBe(false);

    expect(
      SubmissionIntentSchema.safeParse({
        ...VALID_INTENT,
        files: [{ clientFileId: "c1", name: "iphone.heic", size: 1024, type: "image/heic" }],
      }).success,
    ).toBe(false);
  });

  it("TC-ISO-06 rejects unknown storeId key on intent and finalize schemas", () => {
    expect(
      SubmissionIntentSchema.safeParse({
        ...VALID_INTENT,
        storeId: "11111111-1111-4111-8111-111111111111",
      }).success,
    ).toBe(false);

    expect(
      FinalizeSchema.safeParse({
        idempotencyKey: VALID_INTENT.idempotencyKey,
        storeId: "11111111-1111-4111-8111-111111111111",
      }).success,
    ).toBe(false);
  });

  it("produces deterministic canonical manifest strings independent of file order", () => {
    const a = buildCanonicalManifestString({
      customer: { name: "Asha", phone: "+919876543210" },
      files: VALID_INTENT.files,
    });
    const b = buildCanonicalManifestString({
      customer: { name: "Asha", phone: "+919876543210" },
      files: [VALID_INTENT.files[1]!, VALID_INTENT.files[0]!],
    });
    expect(a).toBe(b);
  });

  it("validates optional per-file print options and includes them in manifest hash inputs", () => {
    const withFileOpts = SubmissionIntentSchema.parse({
      ...VALID_INTENT,
      files: [
        {
          clientFileId: "c1",
          name: "Assignment 3.pdf",
          size: 2_483_021,
          type: "application/pdf",
          printMode: "colour",
          sides: "double",
          copies: 3,
          instructions: "  Print pages 1-4 only  ",
        },
        { clientFileId: "c2", name: "photo.JPG", size: 1_830_221, type: "image/jpeg" },
      ],
    });

    expect(withFileOpts.files[0]?.printMode).toBe("colour");
    expect(withFileOpts.files[0]?.copies).toBe(3);
    expect(withFileOpts.files[0]?.instructions).toBe("Print pages 1-4 only");

    const baseManifest = buildCanonicalManifestString({
      customer: { name: "Asha K", phone: "+919876543210" },
      files: VALID_INTENT.files,
    });
    const customManifest = buildCanonicalManifestString({
      customer: { name: "Asha K", phone: "+919876543210" },
      files: withFileOpts.files,
    });
    expect(customManifest).not.toBe(baseManifest);

    expect(
      SubmissionIntentSchema.safeParse({
        ...VALID_INTENT,
        files: [
          {
            clientFileId: "c1",
            name: "bad.pdf",
            size: 1024,
            type: "application/pdf",
            copies: 100,
          },
        ],
      }).success,
    ).toBe(false);
  });
});
