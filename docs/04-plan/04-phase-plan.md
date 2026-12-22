# Phase Plan

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Roadmap](03-roadmap-and-milestones.md) · [System design index](../02-system-design/README.md) · [Master tracker](../05-tracking/00-master-tracker.md)

Phase exit criteria depend only on **P0** items (`DEC-016`).

- **Phase 0 — Foundation:** Repository scaffold, lint/typecheck/test/build CI, secret scanning, `constants.ts` + `env.ts`, Tailwind design tokens, local Supabase CLI, cloud accounts, and production domain (`P0-T01`–`P0-T08`).
- **Phase 1 — Core Auth & Schema:** Database migrations `0001`–`0008`, `RLS-T1`–`T11` pgTAP tests, `authContext.ts`, Clerk `proxy.ts`, `/sign-in`, `/sign-up`, `/api/webhooks/clerk`, `/api/health`.
- **Phase 2 — Store Onboarding & QR:** `/onboarding`, `createStoreAction`, `updateStoreProfileAction`, `GET /api/public/stores/{slug}`, `GET /api/dashboard/qr.png`, `/dashboard/qr`, `/dashboard/store-profile`, plus P1 availability toggle and logo upload.
- **Phase 3 — Customer Submission Flow:** `(public)` pages (`/`, `/privacy`, `/s/[slug]`, `/s/[slug]/success`) with zero Clerk JS, `submissions` intent + signed direct upload + `finalize`, magic-byte/PDF validation, print preferences (`P1`).
- **Phase 4 — Store Dashboard & Fulfillment:** `/dashboard`, `/dashboard/orders`, `/dashboard/orders/[orderId]`, `/dashboard/orders/[orderId]/print/[fileId]`, preview/download/client-ZIP, status transitions with optimistic concurrency, `audit_events`.
- **Phase 5 — Realtime, Cron & Hardening:** Spikes (`P5-T03` Clerk JWT refresh, `P5-T14` TUS), Realtime + polling fallback, Postgres rate limiting, `/api/cron/retention`, security headers/CSP, Lighthouse, axe, device & edge testing.
- **Phase 6 — Team & Platform Admin *(Optional)*:** Migration `0009`, `/dashboard/team`, `/invite/[token]`, `/admin/*` behind `FEATURE_TEAM` and `FEATURE_ADMIN`.
- **Phase 7 — Pilot Launch:** Legal review (`OQ-006`), production DB backup/restore drill, physical QR print-and-scan checks, onboarding 3–5 pilot stores.
