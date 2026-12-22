# Phase 5 — Realtime, Retention Cron & Hardening

> **Status:** `DOING` · **Version:** 0.2 · **Updated:** 2026-12-21 · **Owner:** Solo developer
>
> **Related:** [Master tracker](00-master-tracker.md) · [Testing strategy](../02-system-design/17-testing-strategy.md)

## Key Tasks & Spikes

- `P5-T01` (`DONE`): Migrations `0009_rate_limit_and_retention.sql` (`rate_limit_hit`, `claim_expired_files`, `mark_files_deleted`, `record_file_delete_failure`, `abandon_stale_submissions`, `scrub_order_pii`) & `0010_realtime_policy.sql` (`private.is_active_store_member`, column-restricted `SELECT` grant on `orders`, `orders_select_active_members`, `supabase_realtime` publication).
- `P5-T02` (`DONE`): Added pgTAP verification `supabase/tests/rls_phase5.sql` (`RLS-T3`, `RLS-T5`, `RLS-T8`), updated `src/types/database.types.ts`, and verified all migrations (`0001`–`0010`) + pgTAP suite against local Postgres (`Files=2, Tests=35`).
- `P5-T03` (`DONE` code / spike pending live Clerk+Supabase project): Client Realtime token refresh (`50 s` `setAuth`) in `src/client/supabaseBrowser.ts` + `src/client/liveOrders.ts`.
- `P5-T04` (`DONE`): Live orders client (`src/client/liveOrders.ts`), 500 ms debounce, single-flight refetch + 1 follow-up, 30 s / 10 s (`FEATURE_REALTIME=false`) polling fallback, `ConnectionIndicator`, `SoundToggle` + `soundPlayer`, `DashboardRealtimeProvider`, `OrdersWorkspace` live merge/banner, and `TC-UNIT-16`.
- `P5-T08` (`DONE`): Updated `rateLimitService.ts` (`rate_limit_hit` RPC, audit only on `r_count === max + 1`, Sentry `rate_limit.abuse` warning at `5 * max`, fail-open) + `TC-INT-14`.
- `P5-T09` (`DONE`): Retention cron (`src/server/services/retentionJobs.ts`, `GET /api/cron/retention`, `scripts/job-retention.ts`), 45 s budget, Sentry check-in, 6 sub-jobs + `job_runs`, `TC-INT-12`, `TC-INT-13`, `TC-INT-15`.
- `P5-T10` (`DONE`): Security headers & CSP in `next.config.ts`, ESLint ban on `.from(` in `src/client/**`, Sentry PII scrubbing (`src/lib/privacy/sentryScrub.ts`, `src/instrumentation.ts`, `src/instrumentation-client.ts`), `secret-scan.mjs`, `pnpm audit --prod`.
- `P5-T11` (`DONE`): Verified both `vitest run tests/isolation` (`4/4` passing) and `pnpm exec supabase test db` (`rls_phase1.sql` + `rls_phase5.sql`, `35/35` passing).
- `P5-T13` (`TODO`): Real-device (`TC-DEV-01`–`11`) and burst-load tests against deployed staging.
- `P5-T14` (`TODO`): Spike TUS resumable uploads (`ADR-0004`).
- `P5-T16` (`TODO`): Backup and restore verification drill on staging/production Supabase.
- `P5-T17` (`TODO`): Lighthouse (`/s/[slug]` <= 150 KB gzip, LCP <= 2.5 s) & accessibility checklist (`11-accessibility.md`).

## Device Test Evidence Log (`TC-DEV`)

| ID | Date | Device / OS / Browser | Network | Result | Notes |
| --- | --- | --- | --- | --- | --- |
| — | — | Pending Phase 5 | — | — | — |
