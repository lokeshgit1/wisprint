# Changelog

All notable changes to this project are documented in this file.

## [Unreleased]

### Added
- Engineering documentation hub (`docs/01-architecture/`, `docs/02-system-design/`, `docs/03-design/`, `docs/06-living-docs/`).
- Project charter, roadmap, phase plan, tracking files (`docs/04-plan/`, `docs/05-tracking/`), and root project guides (`README.md`, `CLAUDE.md`).
- Phase 0 repository scaffold: Next.js (App Router, strict TypeScript), Tailwind CSS v4 tokens, ESLint architectural boundaries, Vitest, Playwright, CI workflow, secret scanner, `src/lib/constants.ts`, `src/lib/domain/errors.ts`, `src/lib/copy/messages.en.ts`, `src/server/infra/env.ts`, and `GET /api/health` baseline.
- Phase 1 foundation: `supabase@3.6.0` initialized, migrations `0001`–`0005`, `supabase/seed.sql`, pgTAP RLS tests (`rls_phase1.sql`), `permissions.ts`, `authContext.ts`, `withApi.ts`, `dbErrors.ts`, `crypto.ts`, `auditService.ts`, `webhooksService.ts`, `src/proxy.ts`, `(auth)` / `(dashboard)` route guards, `/api/webhooks/clerk`, and DB health check.
- Phase 2 store onboarding & QR: migration `0006_functions_store.sql`, slug/phone/store/file domain & validation modules, `storesRepo`, `storage.ts`, `publicStoreService`, `storesService`, `qrService`, store server actions, `GET /api/public/stores/[slug]`, `GET /api/dashboard/qr.png`, and onboarding/QR/poster/profile/settings pages.
- Phase 3 customer submission flow: migration `0007_functions_submission.sql`, `orderReference.ts`, filename sanitization & deduplication, customer/order/submission Zod schemas, `submissionsRepo`, `fileVerification.ts`, `submissionsService.ts`, intent & finalize API routes, client `uploadManager`, `submissionSession`, `apiFetch`, `/s/[slug]`, `/s/[slug]/success`, `/privacy`, and landing page.
- Phase 4 store dashboard & order fulfillment: migration `0008_functions_orders.sql`, `orderStatus.ts`, `retention.ts`, `dashboard.ts` schemas, `ordersRepo`, `filesRepo`, `ordersService`, `filesService`, all 9 dashboard order/file/stats API routes, `zipBuilder`, `StatusBadge`, `OrdersWorkspace`, `OrderDetailView`, `PrintImageSheet`, dashboard overview/orders/detail/print pages, and mandatory `TC-ISO` isolation suite.
- Phase 5 realtime, retention cron & hardening: migrations `0009_rate_limit_and_retention.sql` and `0010_realtime_policy.sql`, `supabase/tests/rls_phase5.sql`, `rate_limit_hit` audit/abuse controls, `retentionJobs.ts` + `GET /api/cron/retention` + `scripts/job-retention.ts`, `supabaseBrowser.ts` + `liveOrders.ts` + `soundPlayer.ts`, `DashboardRealtimeProvider` / `ConnectionIndicator` / `SoundToggle`, ESLint `.from(` guard, `next.config.ts` security headers & CSP, Sentry PII scrubbing (`src/instrumentation.ts`, `src/instrumentation-client.ts`, `src/lib/privacy/sentryScrub.ts`), and Playwright E2E suite (`tests/e2e/`).
- Optional per-file print preferences & notes (`0011_per_file_print_options.sql`, `printPreferences.ts`, `UploadForm` per-file accordion, and `OrderDetailView` file overrides & direct Print / Edit / Preview / Download bar).

### Fixed
- Aligned `store_invitations` migration number (`0009`), `xr_active_store` cookie naming, 7-day retention cap in `transition_order_status`, and `GET /api/admin/stores` response fields across system design docs.
