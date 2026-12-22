# Runbook: Retention Cleanup Failures

> **Related:** [Background jobs & retention](../../02-system-design/12-background-jobs-and-retention.md) · [ADR-0010](../../01-architecture/adr/ADR-0010-scheduled-jobs-vercel-cron.md)

1. Inspect `job_runs` (or `/admin/jobs`) for error codes, timeouts, or `delete_attempts >= 5`.
2. Verify `RETENTION_JOBS_ENABLED=true` and `CRON_SECRET` matches Vercel env.
3. Manually trigger `GET /api/cron/retention` with `Authorization: Bearer $CRON_SECRET` to drain backlog safely.
4. For stuck files (`delete_attempts >= 5`), verify object presence in Supabase Storage and resolve/remove orphaned references with an audit entry.
