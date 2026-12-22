# ADR-0010: Scheduled jobs on Vercel Cron; deletions through the Storage API

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §9.1 (Background cleanup), §10.9, §13.2 · [Workflow](../../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §15 · **Related:** [Jobs & retention design](../../02-system-design/12-background-jobs-and-retention.md) · [Retention runbook](../../06-living-docs/runbooks/retention-cleanup-failures.md)

## Context

The work to schedule:

- Expired files must be deleted from storage on schedule (RET-02, RET-04).
- Abandoned or partial uploads must be cleaned up (RET-03).
- Housekeeping: rate-limit windows, finalized submission rows, the PII scrub (proposed), audit and job-run purges.

Constraints:

- Supabase warns against deleting rows from `storage.objects` with SQL: the underlying object would remain. Objects must be removed through the **Storage API**.
- Workflow §15: the cleanup task must log successes and failures, retry failures safely, and let an admin inspect them.
- Architecture principle P-01: keep logic in one Next.js codebase.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Vercel Cron → secret-protected Next.js route running time-boxed sub-jobs** | Same codebase, types and Storage adapter; schedule versioned in `vercel.json`; easy local triggering | Needs Vercel Pro for an hourly schedule; cron runs only on production deployments |
| B. Supabase `pg_cron` + `pg_net` calling the same route | Independent of the Vercel plan | Schedule lives in SQL; another moving part |
| C. Supabase Edge Function on a schedule | Close to the data | Second runtime and codebase (Deno) |
| D. GitHub Actions schedule | Free | Best-effort timing; secrets in another system |

## Decision

**Option A.** Option B is the documented fallback (the same route, called by `pg_net` on a `pg_cron` schedule) if the Vercel plan or behaviour changes.

- `vercel.json`: `{ "crons": [ { "path": "/api/cron/retention", "schedule": "0 * * * *" } ] }` (hourly).
- **Auth:** the route requires `Authorization: Bearer ${CRON_SECRET}` (constant-time compare). Anything else gets `401`.
- **Concurrency:** sub-jobs claim work with `FOR UPDATE SKIP LOCKED` (`claim_expired_files(limit)`), so overlapping runs never double-process.
- **Time budget:** the run stops starting new batches after ~45 s, and the remaining work continues next hour.
- **Sub-jobs** (cadence enforced by checking the last successful `job_runs` row per sub-job):

| Sub-job | Cadence | Work |
| --- | --- | --- |
| `expire-files` | hourly | Claim ≤ 500 files with `expires_at <= now()` and `deleted_at is null` → `storage.remove()` in chunks of 100 → set `deleted_at`; on error increment `delete_attempts`, store `last_delete_error` |
| `abandon-submissions` | hourly | `pending` submissions older than 3 h → `abandoned`; remove their objects |
| `purge-submissions` | hourly | Delete `finalized`/`abandoned`/`failed` submission rows older than 7 days |
| `gc-rate-limits` | hourly | Delete counter windows older than 24 h |
| `scrub-order-pii` | daily | Orders older than 90 days (proposed, [OQ-004](../../06-living-docs/open-questions.md)): overwrite name/phone/instructions/cancel reason |
| `purge-audit-and-runs` | daily | `audit_events` older than 1 year; `job_runs` older than 90 days |

- **Records:** each run writes one `job_runs` row per sub-job (`started_at`, `finished_at`, `status`, `stats` JSON, `error`). Each run also checks in with Sentry Cron Monitoring (alert AL-04).
- **Retries:** failed deletions stay claimable on the next run. After 5 attempts, a file is flagged for the [runbook](../../06-living-docs/runbooks/retention-cleanup-failures.md).

## Consequences

**Positive**

- One codebase.
- Idempotent and overlap-safe.
- Every run can be inspected (ADM-07 in Phase 6).
- Files are deleted at most ~1 h after expiry.

**Negative**

- Requires Vercel Pro in production. On staging the job is triggered manually or by script.
- Large backlogs (e.g. after an outage) take several runs to drain (bounded, observable).

**Follow-ups**

- Implement in P5-T09.
- Test with 2,000 seeded expired files (TC-INT-12).
