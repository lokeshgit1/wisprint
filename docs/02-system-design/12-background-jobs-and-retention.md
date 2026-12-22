# Background Jobs and Retention

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §9.1, §10.9, §13.2, §13.4 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §15, §24 · **Related:** [ADR-0010](../01-architecture/adr/ADR-0010-scheduled-jobs-vercel-cron.md) · [Functions §6.2](03-database-functions-and-rls.md#62-retention-functions) · [Retention runbook](../06-living-docs/runbooks/retention-cleanup-failures.md) · [Privacy record](../06-living-docs/privacy-and-data-protection-record.md)

## 1. Retention schedule

Canonical values (proposed where marked) live in [configuration](15-configuration-and-feature-flags.md#3-canonical-values). DEC-031 records the decision.

| Data | Retained until | Enforced by | Requirement |
| --- | --- | --- | --- |
| Files of `COMPLETED` orders | `completed_at + 72 h` (PRD default) | `expire-files` | RET-02 |
| Files of `CANCELLED` orders | `cancelled_at + 24 h` (proposed, OQ-002) | `expire-files` | RET-03 |
| Files of `NEW`/`PRINTING` orders | `submitted_at + 7 days` (proposed, OQ-003) | `expire-files` | RET-01 |
| Objects of abandoned submissions | `created_at + 3 h` | `abandon-submissions` | RET-03 |
| Submission rows (finalized, abandoned, failed) | `created_at + 7 days` | `purge-submissions` | PRIV-02 |
| Order customer data (name, phone, instructions, cancel reason, event notes) | `submitted_at + 90 days` (proposed, OQ-004) | `scrub-order-pii` | RET-06 |
| Order metadata (number, status, timestamps, counts) | Kept for store history | — | ORD-11 |
| Audit events | 1 year (proposed, OQ-005) | `purge-audit-and-runs` | PRIV-05 |
| Job runs | 90 days | `purge-audit-and-runs` | OBS-01 |
| Rate-limit counters | 24 h | `gc-rate-limits` | SEC-08 |

**Invariant:** none of these jobs changes an order's status (Workflow §24). The dashboard shows expired files as unavailable (RET-05).

## 2. The cron route

`GET /api/cron/retention`, hourly (`0 * * * *`), on production only. The code lives in `src/server/services/retentionJobs.ts` (`runRetention(budgetMs)`) and `src/app/api/cron/retention/route.ts`.

```mermaid
flowchart TD
  A["Vercel Cron GET with Bearer CRON_SECRET"] --> B{"Secret valid - constant-time compare?"}
  B -- no --> X["401"]
  B -- yes --> C["Sentry check-in: in_progress"]
  C --> D["For each sub-job in order"]
  D --> E{"Cadence due? daily jobs: last success older than 24 h"}
  E -- no --> D
  E -- yes --> F["Insert job_runs row: running"]
  F --> G["Run sub-job while time used is under 45 s"]
  G --> H["Update job_runs: succeeded, partial or failed, with stats"]
  H --> D
  D --> I{"Any sub-job failed?"}
  I -- yes --> J["Sentry check-in error, respond 500"]
  I -- no --> K["Sentry check-in ok, respond 200"]
```

| Order | Sub-job | Cadence | Budget share |
| --- | --- | --- | --- |
| 1 | `expire-files` | Hourly | Until done or the budget runs out |
| 2 | `abandon-submissions` | Hourly | ≤ 10 s |
| 3 | `purge-submissions` | Hourly | ≤ 5 s |
| 4 | `gc-rate-limits` | Hourly | ≤ 5 s |
| 5 | `scrub-order-pii` | Daily | ≤ 10 s |
| 6 | `purge-audit-and-runs` | Daily | ≤ 5 s |

When the 45 s budget is spent, the remaining sub-jobs are skipped and marked `partial` with `stats.skipped = true`; they run next hour. `maxDuration = 60` s.

## 3. Sub-job specifications

### 3.1 `expire-files`

```text
loop while time remains and claimedTotal < 2000:
  batch = rpc claim_expired_files(p_limit = 500, p_lease_seconds = 600, p_max_attempts = 5)
  if batch is empty: break
  for chunk of 100 in batch:
    { error } = storage.from('customer-documents').remove(chunk.paths)
    if no error: rpc mark_files_deleted(chunk.ids)            -- missing objects count as deleted
    else:        rpc record_file_delete_failure(chunk.ids, error.message)
stats = { claimed, deleted, failed, stuck: count(delete_attempts >= 5 and deleted_at is null) }
```

| Property | Value |
| --- | --- |
| Overlap safety | `FOR UPDATE SKIP LOCKED` + a 10-min claim lease: two runs never process the same file |
| Retry | A failed chunk is reclaimable after its lease is cleared. Each failure increments `delete_attempts` |
| Stuck files | `delete_attempts ≥ 5` are excluded from claims. A non-zero `stuck` count makes the run `partial` and sends a Sentry warning (once per day) → [runbook](../06-living-docs/runbooks/retention-cleanup-failures.md) |
| Side effects | `mark_files_deleted` stamps `orders.files_purged_at` and writes `files_expired` history when an order's last file goes. This triggers a realtime UPDATE, so open dashboards refresh |
| Latency | Files are deleted ≤ about 1 h after `expires_at` (hourly cadence) |

### 3.2 `abandon-submissions`

1. `rpc abandon_stale_submissions(p_older_than_minutes = 180)`: `pending` → `abandoned`, with the PII copy cleared.
2. Select up to 50 `abandoned` submissions with `objects_cleaned_at is null`, oldest first.
3. For each one, collect the `file_manifest[].storage_path` values → `storage.remove(paths)` (missing objects are fine) → set `objects_cleaned_at = now()`.
4. On error, leave `objects_cleaned_at` null; the next run retries. A row still uncleaned after 24 h goes into the stuck count.

### 3.3 `purge-submissions`

```sql
delete from public.submissions
 where created_at < now() - interval '7 days'
   and (status in ('finalized', 'failed')
        or (status = 'abandoned' and objects_cleaned_at is not null));
```

Executed in batches of 1,000 by ID (`delete … where id in (select … limit 1000)`). `orders.submission_id` becomes null through `on delete set null`.

### 3.4 `gc-rate-limits`

`delete from public.rate_limit_counters where window_start < now() - interval '24 hours'`, in batches of 5,000.

### 3.5 `scrub-order-pii` (daily)

`rpc scrub_order_pii(p_older_than_days = 90, p_limit = 1000)`, repeated while it returns 1,000 and time remains. What it does:

- name → `[removed]`
- phone → empty
- instructions and cancel reason → null
- event notes → null
- a `pii_scrubbed` history event is added

The order number, status, timestamps and counts remain, so store history totals stay correct.

### 3.6 `purge-audit-and-runs` (daily)

| Table | Delete where | Batch |
| --- | --- | --- |
| `audit_events` | `occurred_at < now() - interval '365 days'` | 5,000 |
| `job_runs` | `started_at < now() - interval '90 days'` | 1,000 |

## 4. Run records (`job_runs`)

| Column | Content |
| --- | --- |
| `job_name` | Sub-job name |
| `status` | `running` → `succeeded` / `partial` / `failed` |
| `stats` | e.g. `{ "claimed": 120, "deleted": 118, "failed": 2, "stuck": 0, "durationMs": 8123 }` |
| `error` | First error message (≤ 500 characters), with no paths or PII |

A `running` row older than 10 minutes is shown as "interrupted" in the admin jobs view (ADM-07). The function was killed at `maxDuration`, and the next run continues safely.

## 5. Monitoring

| Signal | Source | Alert |
| --- | --- | --- |
| Run missed, or the route returned non-200 | Sentry Cron Monitor `retention-hourly` (check-in margin 15 min, max runtime 2 min) | AL-04 |
| Stuck files > 0 | `stats.stuck` → Sentry warning | AL-04 (runbook) |
| Expiry backlog | Count of `order_files` with `expires_at < now() - 2 h` and `deleted_at is null` | Weekly pilot review; AL-04 if > 0 for 3 consecutive runs |
| Storage usage | Supabase usage page | AL-07 |

## 6. Operations

| Task | How |
| --- | --- |
| Trigger on staging or locally | `curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/retention`, or `pnpm job:retention` (calls the route locally) |
| Inspect | Admin jobs view (P1), or SQL: `select * from job_runs order by started_at desc limit 20` |
| Retry stuck files | Fix the cause, then `update order_files set delete_attempts = 0, last_delete_error = null where deleted_at is null and delete_attempts >= 5` ([runbook](../06-living-docs/runbooks/retention-cleanup-failures.md)) |
| Pause retention (incident) | Set `RETENTION_JOBS_ENABLED=false`: the route returns 200 `{ skipped: true }` and the Sentry check-in still succeeds. Recorded in the incident log |

## 7. Fallback scheduler (ADR-0010 option B)

If Vercel Cron becomes unavailable or unsuitable, the same route can be called from Postgres:

```sql
-- requires pg_cron and pg_net extensions (Supabase dashboard → Database → Extensions)
select cron.schedule('retention-hourly', '0 * * * *', $$
  select net.http_get(
    url := 'https://<prod-domain>/api/cron/retention',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))
  );
$$);
```

The secret is stored in Supabase Vault, never written in migration files.

## 8. Tests

| Test | Covers |
| --- | --- |
| TC-UNIT-11 | `computeExpiry()` for every status; 7-day cap; terminal TTLs |
| TC-INT-12 | 2,000 seeded expired files: deleted across runs; overlapping runs do not double-process; a forced storage failure increments attempts; `files_purged_at` and history set |
| TC-INT-13 | Pending submission older than 3 h → abandoned, objects removed, PII cleared; a concurrent finalize wins or fails cleanly |
| TC-EDGE-14 | Expired files show as unavailable; the order status is unchanged |
| P5-T09 | Cron auth (401 without the secret), time budget honoured, Sentry check-in visible |
