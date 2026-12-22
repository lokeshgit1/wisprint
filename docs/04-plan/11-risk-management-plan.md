# Risk Management Plan

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Security architecture](../01-architecture/06-security-architecture.md) · [Open questions](../06-living-docs/open-questions.md)

| ID | Risk | Impact | Mitigation |
| --- | --- | --- | --- |
| R-001 | Cross-tenant data leak | Critical | `store_id` server scoping, RLS defense-in-depth, mandatory `TC-ISO` & `RLS-T` CI gates |
| R-002 | Clerk JWT expiry on long-lived Realtime socket | High | `P5-T03` spike in Phase 5; 10 s/30 s polling fallback (`ADR-0006`) |
| R-003 | Slow/unreliable 3G/4G uploads at shop counter | High | Direct-to-storage signed URLs, concurrency 2, retries with backoff, `P5-T14` TUS option |
| R-004 | Shared college/shop Wi-Fi triggers IP rate limits | Medium | Tune thresholds (`OQ-020`), store-level + IP-level buckets, `Retry-After` copy |
| R-005 | DPDP Act / legal compliance gaps before launch | High | Mandatory legal review (`OQ-006`) before pilot go-live |
| R-006 | Retention cron failure leaves customer files stored | High | Hourly `job_runs` tracking, Sentry cron monitor, `FOR UPDATE SKIP LOCKED`, `pg_cron` fallback |
| R-007 | Printed QR encodes non-permanent preview domain | High | `env.ts` rejects `localhost`/`vercel.app` in prod (`DEC-025`); immutable slug (`DEC-030`) |
| R-012 | Solo developer bus-factor / schedule slip | Medium | 15% schedule buffer (`DEC-015`), optional Phase 6 (`DEC-016`), complete docs & runbooks |
