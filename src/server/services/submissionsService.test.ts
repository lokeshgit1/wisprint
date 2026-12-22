import { afterEach, describe, expect, it, vi } from "vitest";
import { PRIVACY_NOTICE_VERSION } from "@/lib/constants";
import { buildCanonicalManifestString } from "@/lib/validation/submission";
import { sha256Hex } from "@/server/infra/crypto";
import { createSubmissionIntent, finalizeSubmission } from "@/server/services/submissionsService";

const mocks = vi.hoisted(() => ({
  findPublicWithIdBySlug: vi.fn(),
  findProfileById: vi.fn(),
  findByIdempotencyKey: vi.fn(),
  findByIdAndKey: vi.fn(),
  insertPending: vi.fn(),
  findOrderReceipt: vi.fn(),
  finalizeRpc: vi.fn(),
  createSignedDocumentUploadUrl: vi.fn(),
  verifySubmissionObjects: vi.fn(),
  checkRateLimit: vi.fn().mockResolvedValue(undefined),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
  getRateLimitConfig: vi.fn(() => ({
    lookupPerIp: 60,
    intentPerIp: 10,
    intentPerStore: 300,
    finalizePerIp: 20,
  })),
}));

vi.mock("@/server/repos/storesRepo", () => ({
  storesRepo: {
    findPublicWithIdBySlug: mocks.findPublicWithIdBySlug,
    findProfileById: mocks.findProfileById,
  },
}));

vi.mock("@/server/repos/submissionsRepo", () => ({
  submissionsRepo: {
    findByIdempotencyKey: mocks.findByIdempotencyKey,
    findByIdAndKey: mocks.findByIdAndKey,
    insertPending: mocks.insertPending,
    findOrderReceipt: mocks.findOrderReceipt,
    finalizeRpc: mocks.finalizeRpc,
  },
}));

vi.mock("@/server/infra/storage", () => ({
  createSignedDocumentUploadUrl: mocks.createSignedDocumentUploadUrl,
}));

vi.mock("@/server/services/fileVerification", () => ({
  verifySubmissionObjects: mocks.verifySubmissionObjects,
}));

vi.mock("@/server/services/rateLimitService", () => ({
  checkRateLimit: mocks.checkRateLimit,
  getRateLimitConfig: mocks.getRateLimitConfig,
}));

vi.mock("@/server/services/auditService", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
}));

vi.mock("@/server/infra/logger", () => ({
  log: vi.fn(),
}));

const REQ_CTX = { requestId: "req-1", ipHash: "0123456789abcdef" };

const VALID_BODY = {
  idempotencyKey: "0b6f6d1e-3c55-4c4e-9a43-0f3f0c9d2a10",
  customer: { name: "Asha K", phone: "98765 43210" },
  consent: { accepted: true, noticeVersion: PRIVACY_NOTICE_VERSION },
  files: [{ clientFileId: "c1", name: "doc.pdf", size: 1024, type: "application/pdf" }],
};

describe("server/services/submissionsService", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("TC-INT-16 rejects paused and suspended stores on intent", async () => {
    mocks.findPublicWithIdBySlug.mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      slug: "paused-copy-test3",
      status: "paused",
    });

    await expect(
      createSubmissionIntent("paused-copy-test3", VALID_BODY, REQ_CTX),
    ).rejects.toMatchObject({ code: "STORE_PAUSED" });

    mocks.findPublicWithIdBySlug.mockResolvedValueOnce({
      id: "22222222-2222-4222-8222-222222222222",
      slug: "suspended-test4",
      status: "suspended",
    });

    await expect(
      createSubmissionIntent("suspended-test4", VALID_BODY, REQ_CTX),
    ).rejects.toMatchObject({ code: "STORE_UNAVAILABLE" });
  });

  it("TC-INT-03 / TC-ISO-06 rejects same idempotencyKey with different manifest (409 IDEMPOTENCY_CONFLICT)", async () => {
    mocks.findPublicWithIdBySlug.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      slug: "alpha-xerox-test1",
      status: "active",
    });
    mocks.findByIdempotencyKey.mockResolvedValue({
      id: "sub-1",
      status: "pending",
      manifest_hash: "different-hash",
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });

    await expect(
      createSubmissionIntent("alpha-xerox-test1", VALID_BODY, REQ_CTX),
    ).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT" });
  });

  it("TC-INT-03 replays pending intent with matching manifest hash", async () => {
    const manifestHash = sha256Hex(
      buildCanonicalManifestString({
        customer: { name: "Asha K", phone: "+919876543210" },
        files: VALID_BODY.files,
      }),
    );

    mocks.findPublicWithIdBySlug.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      slug: "alpha-xerox-test1",
      status: "active",
    });
    mocks.findByIdempotencyKey.mockResolvedValue({
      id: "sub-1",
      status: "pending",
      manifest_hash: manifestHash,
      file_count: 1,
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      file_manifest: [
        {
          file_id: "f-1",
          client_file_id: "c1",
          mime_type: "application/pdf",
          storage_path: "a/b/c.pdf",
        },
      ],
    });
    mocks.createSignedDocumentUploadUrl.mockResolvedValue({
      signedUrl: "https://storage.local/upload",
      token: "tok",
    });

    const result = await createSubmissionIntent("alpha-xerox-test1", VALID_BODY, REQ_CTX);
    expect(result.httpStatus).toBe(200);
    expect(result.body.status).toBe("pending");
  });

  it("TC-ISO-06 returns 404 NOT_FOUND when submissionId and idempotencyKey mismatch on finalize", async () => {
    mocks.findByIdAndKey.mockResolvedValue(null);

    await expect(
      finalizeSubmission(
        "99999999-9999-4999-8999-999999999999",
        { idempotencyKey: VALID_BODY.idempotencyKey },
        REQ_CTX,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
