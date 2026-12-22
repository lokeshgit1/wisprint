# Release and Deployment Plan

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Deployment & environments](../01-architecture/08-deployment-and-environments.md) · [Deployment & rollback runbook](../06-living-docs/runbooks/deployment-and-rollback.md)

## Release Sequence

1. Merge feature PR to `main` after all CI gates (`static`, `unit`, `db`, `integration`, `isolation`, `build`) pass.
2. Staging migration workflow applies new migrations to `qrx-staging`.
3. Verify staging preview + E2E smoke tests (`TC-E2E-01`, `03`, `04`, `08`).
4. Confirm Supabase production backup is current, then manually approve production migration workflow (`expand-only` migrations before code deploy; `contract` migrations only in a follow-up release).
5. Vercel deploys `main` to production (`bom1`), followed by post-deploy smoke check (`GET /api/health` and key public/dashboard routes).

## Rollback

- **App regression:** Vercel Instant Rollback to previous production deployment.
- **Database issue:** Fix forward for expand-only migrations; restore from backup for data corruption (see [deployment & rollback runbook](../06-living-docs/runbooks/deployment-and-rollback.md)).
