import "server-only";
import * as Sentry from "@sentry/nextjs";
import {
  AUDIT_RETENTION_DAYS,
  CLAIM_BATCH_SIZE,
  CLAIM_LEASE_S,
  DELETE_MAX_ATTEMPTS,
  PII_SCRUB_DAYS,
  STORAGE_DELETE_CHUNK_SIZE,
  SUBMISSION_ABANDON_MINUTES,
} from "@/lib/constants";
import { AppError } from "@/lib/domain/errors";
import { timingSafeEqualStrings } from "@/server/infra/crypto";
import { getEnv } from "@/server/infra/env";
import { log } from "@/server/infra/logger";
import { removeDocumentObjects } from "@/server/infra/storage";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";
import type { Json } from "@/types/database.types";

const DEFAULT_BUDGET_MS = 45_000;
const MIN_SUBJOB_RESERVE_MS = 2_000;
const DAILY_CADENCE_HOURS = 20;

export type SubJobName =
  | "expire-files"
  | "abandon-submissions"
  | "purge-submissions"
  | "gc-rate-limits"
  | "scrub-order-pii"
  | "purge-audit-and-runs";

export type SubJobStatus = "succeeded" | "partial" | "failed" | "skipped";

export type SubJobResult = {
  job: SubJobName;
  status: SubJobStatus;
  durationMs: number;
  stats: Record<string, number | boolean>;
  error?: string;
};

export type RetentionRunResult = {
  skipped: boolean;
  status: "succeeded" | "partial" | "failed" | "skipped";
  results: SubJobResult[];
};

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function toSafeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw
    .replace(/https?:\/\/\S+/gi, "[REDACTED_URL]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

function extractManifestPaths(manifest: Json): string[] {
  if (!Array.isArray(manifest)) {
    return [];
  }
  const paths: string[] = [];
  for (const item of manifest) {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const candidate =
        (item as Record<string, unknown>).storagePath ??
        (item as Record<string, unknown>).storage_path;
      if (typeof candidate === "string" && candidate.length > 0) {
        paths.push(candidate);
      }
    }
  }
  return paths;
}

async function shouldRunDaily(jobName: SubJobName, forceDaily: boolean): Promise<boolean> {
  if (forceDaily) {
    return true;
  }
  const supabase = getSupabaseAdmin();
  const cutoffIso = new Date(Date.now() - DAILY_CADENCE_HOURS * 3_600_000).toISOString();
  const { data, error } = await supabase
    .from("job_runs")
    .select("id")
    .eq("job_name", jobName)
    .in("status", ["succeeded", "partial"])
    .gte("finished_at", cutoffIso)
    .limit(1);

  if (error) {
    // Allow run on lookup error rather than missing PII/audit retention silently.
    return true;
  }
  return (data?.length ?? 0) === 0;
}

async function startJobRun(jobName: SubJobName): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("job_runs")
    .insert({ job_name: jobName, status: "running", stats: {} })
    .select("id")
    .single();

  if (error || !data) {
    log("warn", "job.run_insert_failed", { job: jobName });
    return null;
  }
  return data.id;
}

async function finishJobRun(
  runId: string | null,
  status: Exclude<SubJobStatus, "skipped">,
  stats: Record<string, number | boolean>,
  errorMessage?: string,
): Promise<void> {
  if (!runId) {
    return;
  }
  const supabase = getSupabaseAdmin();
  await supabase
    .from("job_runs")
    .update({
      status,
      finished_at: new Date().toISOString(),
      stats: stats as Json,
      error: errorMessage ?? null,
    })
    .eq("id", runId);
}

async function runExpireFiles(
  deadlineMs: number,
): Promise<Omit<SubJobResult, "job" | "durationMs">> {
  const supabase = getSupabaseAdmin();
  let claimedTotal = 0;
  let deletedTotal = 0;
  let failedTotal = 0;
  let batches = 0;
  let hitBudget = false;

  while (Date.now() < deadlineMs) {
    const { data: claimed, error: claimErr } = await supabase.rpc("claim_expired_files", {
      p_limit: CLAIM_BATCH_SIZE,
      p_lease_seconds: CLAIM_LEASE_S,
      p_max_attempts: DELETE_MAX_ATTEMPTS,
    });

    if (claimErr) {
      throw claimErr;
    }

    const rows = claimed ?? [];
    if (rows.length === 0) {
      break;
    }

    batches += 1;
    claimedTotal += rows.length;

    const chunks = chunkArray(rows, STORAGE_DELETE_CHUNK_SIZE);
    for (const chunk of chunks) {
      const fileIds = chunk.map((r) => r.r_file_id);
      const storagePaths = chunk.map((r) => r.r_storage_path);

      try {
        await removeDocumentObjects(storagePaths);
        const { data: markedCount, error: markErr } = await supabase.rpc("mark_files_deleted", {
          p_file_ids: fileIds,
        });
        if (markErr) {
          throw markErr;
        }
        deletedTotal += markedCount ?? fileIds.length;
      } catch (err) {
        failedTotal += fileIds.length;
        const msg = toSafeErrorMessage(err);
        await supabase.rpc("record_file_delete_failure", {
          p_file_ids: fileIds,
          p_error: msg,
        });
      }
    }

    if (rows.length < CLAIM_BATCH_SIZE) {
      break;
    }
    if (Date.now() >= deadlineMs) {
      hitBudget = true;
      break;
    }
  }

  const { count: stuckCount } = await supabase
    .from("order_files")
    .select("id", { count: "exact", head: true })
    .is("deleted_at", null)
    .gte("delete_attempts", DELETE_MAX_ATTEMPTS);

  const stuck = stuckCount ?? 0;
  if (stuck > 0) {
    log("warn", "retention.stuck_files", { stuckCount: stuck });
    Sentry.captureMessage("retention.stuck_files", {
      level: "warning",
      extra: { stuckCount: stuck },
    });
  }

  const status: SubJobStatus = failedTotal > 0 || hitBudget ? "partial" : "succeeded";
  return {
    status,
    stats: {
      batches,
      claimed: claimedTotal,
      deleted: deletedTotal,
      failed: failedTotal,
      stuck,
      hitBudget,
    },
  };
}

async function runAbandonSubmissions(): Promise<Omit<SubJobResult, "job" | "durationMs">> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("abandon_stale_submissions", {
    p_stale_minutes: SUBMISSION_ABANDON_MINUTES,
    p_limit: CLAIM_BATCH_SIZE,
  });
  if (error) {
    throw error;
  }
  return {
    status: "succeeded",
    stats: { abandoned: data ?? 0 },
  };
}

async function runPurgeSubmissions(
  deadlineMs: number,
): Promise<Omit<SubJobResult, "job" | "durationMs">> {
  const supabase = getSupabaseAdmin();
  const { data: rows, error } = await supabase
    .from("submissions")
    .select("id, file_manifest")
    .in("status", ["abandoned", "failed"])
    .is("objects_cleaned_at", null)
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) {
    throw error;
  }

  let cleaned = 0;
  let removedObjects = 0;
  let failed = 0;

  for (const sub of rows ?? []) {
    if (Date.now() >= deadlineMs) {
      return {
        status: "partial",
        stats: { cleaned, removedObjects, failed, hitBudget: true },
      };
    }

    const paths = extractManifestPaths(sub.file_manifest);
    try {
      for (const chunk of chunkArray(paths, STORAGE_DELETE_CHUNK_SIZE)) {
        await removeDocumentObjects(chunk);
        removedObjects += chunk.length;
      }
      const { error: updErr } = await supabase
        .from("submissions")
        .update({ objects_cleaned_at: new Date().toISOString() })
        .eq("id", sub.id);
      if (updErr) {
        throw updErr;
      }
      cleaned += 1;
    } catch {
      failed += 1;
    }
  }

  return {
    status: failed > 0 ? "partial" : "succeeded",
    stats: { cleaned, removedObjects, failed },
  };
}

async function runGcRateLimits(): Promise<Omit<SubJobResult, "job" | "durationMs">> {
  const supabase = getSupabaseAdmin();
  const cutoffIso = new Date(Date.now() - 2 * 3_600_000).toISOString();
  const { count, error } = await supabase
    .from("rate_limit_counters")
    .delete({ count: "exact" })
    .lt("window_start", cutoffIso);

  if (error) {
    throw error;
  }

  return {
    status: "succeeded",
    stats: { deleted: count ?? 0 },
  };
}

async function runScrubOrderPii(
  deadlineMs: number,
  forceDaily: boolean,
): Promise<Omit<SubJobResult, "job" | "durationMs">> {
  if (!(await shouldRunDaily("scrub-order-pii", forceDaily))) {
    return { status: "skipped", stats: { alreadyRanToday: true } };
  }

  const supabase = getSupabaseAdmin();
  let scrubbed = 0;
  let batches = 0;
  let hitBudget = false;

  while (Date.now() < deadlineMs) {
    const { data, error } = await supabase.rpc("scrub_order_pii", {
      p_retention_days: PII_SCRUB_DAYS,
      p_limit: CLAIM_BATCH_SIZE,
    });
    if (error) {
      throw error;
    }
    const count = data ?? 0;
    batches += 1;
    scrubbed += count;
    if (count < CLAIM_BATCH_SIZE) {
      break;
    }
    if (Date.now() >= deadlineMs) {
      hitBudget = true;
      break;
    }
  }

  return {
    status: hitBudget ? "partial" : "succeeded",
    stats: { batches, scrubbed, hitBudget },
  };
}

async function runPurgeAuditAndRuns(
  forceDaily: boolean,
): Promise<Omit<SubJobResult, "job" | "durationMs">> {
  if (!(await shouldRunDaily("purge-audit-and-runs", forceDaily))) {
    return { status: "skipped", stats: { alreadyRanToday: true } };
  }

  const supabase = getSupabaseAdmin();
  const cutoffIso = new Date(Date.now() - AUDIT_RETENTION_DAYS * 86_400_000).toISOString();

  const { count: auditDeleted, error: auditErr } = await supabase
    .from("audit_events")
    .delete({ count: "exact" })
    .lt("occurred_at", cutoffIso);

  if (auditErr) {
    throw auditErr;
  }

  const { count: runsDeleted, error: runsErr } = await supabase
    .from("job_runs")
    .delete({ count: "exact" })
    .lt("started_at", cutoffIso);

  if (runsErr) {
    throw runsErr;
  }

  return {
    status: "succeeded",
    stats: {
      auditDeleted: auditDeleted ?? 0,
      jobRunsDeleted: runsDeleted ?? 0,
    },
  };
}

async function executeSubJob(
  jobName: SubJobName,
  deadlineMs: number,
  runner: () => Promise<Omit<SubJobResult, "job" | "durationMs">>,
): Promise<SubJobResult> {
  if (deadlineMs - Date.now() < MIN_SUBJOB_RESERVE_MS) {
    return {
      job: jobName,
      status: "skipped",
      durationMs: 0,
      stats: { budgetExhausted: true },
    };
  }

  const startedAt = Date.now();
  const runId = await startJobRun(jobName);

  try {
    const outcome = await runner();
    const durationMs = Date.now() - startedAt;

    if (outcome.status === "skipped") {
      if (runId) {
        await getSupabaseAdmin().from("job_runs").delete().eq("id", runId);
      }
      return {
        job: jobName,
        status: "skipped",
        durationMs,
        stats: outcome.stats,
      };
    }

    await finishJobRun(runId, outcome.status, outcome.stats);
    log(outcome.status === "partial" ? "warn" : "info", "job.subjob_finished", {
      job: jobName,
      status: outcome.status,
      durationMs,
      ...outcome.stats,
    });

    return {
      job: jobName,
      status: outcome.status,
      durationMs,
      stats: outcome.stats,
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const msg = toSafeErrorMessage(err);
    await finishJobRun(runId, "failed", {}, msg);

    log("error", "job.subjob_finished", {
      job: jobName,
      status: "failed",
      durationMs,
    });
    Sentry.captureException(err, { tags: { subJob: jobName } });

    return {
      job: jobName,
      status: "failed",
      durationMs,
      stats: {},
      error: msg,
    };
  }
}

export function assertCronAuthorized(authHeader: string | null): void {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError("UNAUTHENTICATED");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const secret = getEnv().CRON_SECRET;
  if (!token || !timingSafeEqualStrings(token, secret)) {
    throw new AppError("UNAUTHENTICATED");
  }
}

export async function runRetention(
  options: { budgetMs?: number; forceDaily?: boolean } = {},
): Promise<RetentionRunResult> {
  const env = getEnv();
  if (!env.RETENTION_JOBS_ENABLED) {
    return {
      skipped: true,
      status: "skipped",
      results: [],
    };
  }

  const checkInId = Sentry.captureCheckIn({
    monitorSlug: "retention-hourly",
    status: "in_progress",
  });

  const budgetMs = options.budgetMs ?? DEFAULT_BUDGET_MS;
  const forceDaily = options.forceDaily ?? false;
  const deadlineMs = Date.now() + budgetMs;

  const jobs: {
    name: SubJobName;
    run: () => Promise<Omit<SubJobResult, "job" | "durationMs">>;
  }[] = [
    { name: "expire-files", run: () => runExpireFiles(deadlineMs) },
    { name: "abandon-submissions", run: () => runAbandonSubmissions() },
    { name: "purge-submissions", run: () => runPurgeSubmissions(deadlineMs) },
    { name: "gc-rate-limits", run: () => runGcRateLimits() },
    { name: "scrub-order-pii", run: () => runScrubOrderPii(deadlineMs, forceDaily) },
    { name: "purge-audit-and-runs", run: () => runPurgeAuditAndRuns(forceDaily) },
  ];

  const results: SubJobResult[] = [];
  for (const entry of jobs) {
    results.push(await executeSubJob(entry.name, deadlineMs, entry.run));
  }

  const hasFailure = results.some((r) => r.status === "failed");
  const hasPartial = results.some((r) => r.status === "partial");
  const overallStatus = hasFailure ? "failed" : hasPartial ? "partial" : "succeeded";

  Sentry.captureCheckIn({
    checkInId,
    monitorSlug: "retention-hourly",
    status: hasFailure ? "error" : "ok",
  });

  return {
    skipped: false,
    status: overallStatus,
    results,
  };
}
