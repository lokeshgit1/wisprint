import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  removeDocumentObjects: vi.fn(),
  captureCheckIn: vi.fn().mockReturnValue("checkin-1"),
  captureMessage: vi.fn(),
  captureException: vi.fn(),
  log: vi.fn(),
  env: {
    CRON_SECRET: "12345678901234567890123456789012",
    RETENTION_JOBS_ENABLED: true,
  },
}));

vi.mock("@/server/infra/env", () => ({
  getEnv: () => mocks.env,
}));

vi.mock("@sentry/nextjs", () => ({
  captureCheckIn: mocks.captureCheckIn,
  captureMessage: mocks.captureMessage,
  captureException: mocks.captureException,
}));

vi.mock("@/server/infra/supabaseAdmin", () => ({
  getSupabaseAdmin: () => ({
    rpc: mocks.rpc,
    from: mocks.from,
  }),
}));

vi.mock("@/server/infra/storage", () => ({
  removeDocumentObjects: mocks.removeDocumentObjects,
}));

vi.mock("@/server/infra/logger", () => ({
  log: mocks.log,
}));

import { GET } from "@/app/api/cron/retention/route";
import { runRetention } from "@/server/services/retentionJobs";

describe("server/services/retentionJobs & /api/cron/retention", () => {
  beforeEach(() => {
    mocks.env.CRON_SECRET = "12345678901234567890123456789012";
    mocks.env.RETENTION_JOBS_ENABLED = true;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("TC-INT-15 rejects missing or bad Bearer secret on /api/cron/retention with 401", async () => {
    const reqNoHeader = new NextRequest("http://127.0.0.1:3000/api/cron/retention");
    const res1 = await GET(reqNoHeader, { params: Promise.resolve({}) });
    expect(res1.status).toBe(401);

    const reqBadSecret = new NextRequest("http://127.0.0.1:3000/api/cron/retention", {
      headers: { Authorization: "Bearer wrong-secret-value" },
    });
    const res2 = await GET(reqBadSecret, { params: Promise.resolve({}) });
    expect(res2.status).toBe(401);
  });

  it("TC-INT-12 skips cleanly when RETENTION_JOBS_ENABLED=false", async () => {
    mocks.env.RETENTION_JOBS_ENABLED = false;
    const req = new NextRequest("http://127.0.0.1:3000/api/cron/retention", {
      headers: { Authorization: `Bearer ${mocks.env.CRON_SECRET}` },
    });
    const res = await GET(req, { params: Promise.resolve({}) });
    const body = (await res.json()) as { skipped: boolean; status: string };

    expect(res.status).toBe(200);
    expect(body.skipped).toBe(true);
    expect(body.status).toBe("skipped");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("TC-INT-12 / TC-INT-13 chunks expired storage deletions in 100-file batches and skips daily subjobs already run", async () => {
    const claimedFiles = Array.from({ length: 120 }, (_, i) => ({
      r_file_id: `f-${i}`,
      r_order_id: `o-${i % 10}`,
      r_store_id: "11111111-1111-4111-8111-111111111111",
      r_storage_path: `store/order/file-${i}.pdf`,
      r_delete_attempts: 0,
    }));

    mocks.removeDocumentObjects.mockResolvedValue(undefined);
    mocks.rpc.mockImplementation(async (fn: string, args?: Record<string, unknown>) => {
      if (fn === "claim_expired_files") {
        return { data: claimedFiles, error: null };
      }
      if (fn === "mark_files_deleted") {
        return { data: (args?.p_file_ids as string[]).length, error: null };
      }
      if (fn === "abandon_stale_submissions") {
        return { data: 2, error: null };
      }
      return { data: 0, error: null };
    });

    mocks.from.mockImplementation((table: string) => {
      if (table === "job_runs") {
        return {
          insert: () => ({
            select: () => ({
              single: async () => ({ data: { id: "run-1" }, error: null }),
            }),
          }),
          update: () => ({
            eq: async () => ({ error: null }),
          }),
          delete: () => ({
            eq: async () => ({ error: null }),
          }),
          select: () => ({
            eq: () => ({
              in: () => ({
                gte: () => ({
                  limit: async () => ({ data: [{ id: "existing-daily" }], error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "order_files") {
        return {
          select: () => ({
            is: () => ({
              gte: async () => ({ count: 0, error: null }),
            }),
          }),
        };
      }
      if (table === "submissions") {
        return {
          select: () => ({
            in: () => ({
              is: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: "sub-abandoned-1",
                        file_manifest: [{ storagePath: "store/order/abandoned.pdf" }],
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
          update: () => ({
            eq: async () => ({ error: null }),
          }),
        };
      }
      if (table === "rate_limit_counters") {
        return {
          delete: () => ({
            lt: async () => ({ count: 4, error: null }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const summary = await runRetention({ budgetMs: 45_000 });
    expect(summary.status).toBe("succeeded");
    expect(mocks.removeDocumentObjects).toHaveBeenCalledTimes(3); // 100 + 20 expired files + 1 abandoned submission
    const byJob = Object.fromEntries(summary.results.map((r) => [r.job, r]));
    expect(byJob["expire-files"]?.stats.deleted).toBe(120);
    expect(byJob["abandon-submissions"]?.stats.abandoned).toBe(2);
    expect(byJob["purge-submissions"]?.stats.cleaned).toBe(1);
    expect(byJob["gc-rate-limits"]?.stats.deleted).toBe(4);
    expect(byJob["scrub-order-pii"]?.status).toBe("skipped");
    expect(byJob["purge-audit-and-runs"]?.status).toBe("skipped");
  });
});
