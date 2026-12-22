import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/domain/errors";
import { checkRateLimit } from "@/server/services/rateLimitService";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
  log: vi.fn(),
  captureMessage: vi.fn(),
}));

vi.mock("@sentry/nextjs", () => ({
  captureMessage: mocks.captureMessage,
}));

vi.mock("@/server/infra/supabaseAdmin", () => ({
  getSupabaseAdmin: () => ({
    rpc: mocks.rpc,
  }),
}));

vi.mock("@/server/services/auditService", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
}));

vi.mock("@/server/infra/logger", () => ({
  log: mocks.log,
}));

describe("server/services/rateLimitService", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("TC-INT-14 allows requests below maxRequests without auditing", async () => {
    mocks.rpc.mockResolvedValue({
      data: [{ r_allowed: true, r_count: 3, r_retry_after_s: 0 }],
      error: null,
    });

    await expect(
      checkRateLimit({
        key: "intent:ip:abc",
        windowSeconds: 600,
        maxRequests: 10,
        scope: "submission.intent.ip",
        ipHash: "abc",
      }),
    ).resolves.toBeUndefined();

    expect(mocks.recordAuditEvent).not.toHaveBeenCalled();
  });

  it("TC-INT-14 audits only the first blocked hit (max + 1) and raises Sentry warning at 5x max", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [{ r_allowed: false, r_count: 11, r_retry_after_s: 120 }],
      error: null,
    });

    await expect(
      checkRateLimit({
        key: "intent:ip:abc",
        windowSeconds: 600,
        maxRequests: 10,
        scope: "submission.intent.ip",
        storeId: "11111111-1111-4111-8111-111111111111",
        ipHash: "abc",
      }),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      details: { retryAfterSeconds: 120 },
    } satisfies Partial<AppError>);
    expect(mocks.recordAuditEvent).toHaveBeenCalledTimes(1);

    // Repeat over-limit attempt (count = max + 2) does not amplify audit_events
    mocks.rpc.mockResolvedValueOnce({
      data: [{ r_allowed: false, r_count: 12, r_retry_after_s: 115 }],
      error: null,
    });
    await expect(
      checkRateLimit({
        key: "intent:ip:abc",
        windowSeconds: 600,
        maxRequests: 10,
        scope: "submission.intent.ip",
        ipHash: "abc",
      }),
    ).rejects.toBeInstanceOf(AppError);
    expect(mocks.recordAuditEvent).toHaveBeenCalledTimes(1);

    // 5x abuse threshold logs warning and captures Sentry message
    mocks.rpc.mockResolvedValueOnce({
      data: [{ r_allowed: false, r_count: 50, r_retry_after_s: 90 }],
      error: null,
    });
    await expect(
      checkRateLimit({
        key: "intent:ip:abc",
        windowSeconds: 600,
        maxRequests: 10,
        scope: "submission.intent.ip",
        ipHash: "abc",
      }),
    ).rejects.toBeInstanceOf(AppError);
    expect(mocks.captureMessage).toHaveBeenCalledWith(
      "rate_limit.abuse",
      expect.objectContaining({ level: "warning" }),
    );
  });

  it("TC-INT-14 fails open cleanly when rate_limit_hit RPC fails", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: new Error("connection timeout"),
    });

    await expect(
      checkRateLimit({
        key: "lookup:ip:abc",
        windowSeconds: 60,
        maxRequests: 60,
        scope: "store.lookup.ip",
      }),
    ).resolves.toBeUndefined();

    expect(mocks.log).toHaveBeenCalledWith(
      "warn",
      "rate_limit.fail_open",
      expect.objectContaining({ scope: "store.lookup.ip" }),
    );
  });
});
