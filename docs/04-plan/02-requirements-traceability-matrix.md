# Requirements Traceability Matrix

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §7, §12–§17 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §20 · **Related:** [Testing strategy](../02-system-design/17-testing-strategy.md) · [Phase plan](04-phase-plan.md)

| Requirement Group | Domain / Prefix | Built in Phase | Verified by |
| --- | --- | --- | --- |
| Authentication & Membership (`AUTH-01`–`AUTH-06`) | Clerk + `store_members` | Phase 1 | `TC-INT-01`, `TC-INT-15`, `TC-UNIT-09`, `TC-E2E-01` |
| Store Profile & Availability (`STORE-01`–`STORE-05`) | Onboarding, profile, pause/logo (P1) | Phase 2 | `TC-INT-02`, `TC-INT-16`, `TC-UNIT-04`, `TC-E2E-10` |
| QR & Public Lookup (`QR-01`–`QR-07`) | Immutable slug, QR PNG/poster | Phase 2 | `TC-UNIT-05`, `TC-E2E-02` |
| Customer Upload (`UP-01`–`UP-13`) | Anonymous `/s/[slug]`, 2-phase intent/finalize | Phase 3 | `TC-UNIT-01/02/10/15`, `TC-INT-03..07`, `TC-E2E-03/09/11` |
| Order Management (`ORD-01`–`ORD-14`) | Dashboard, status state machine, preview/download/ZIP | Phase 4 | `TC-UNIT-03/06/07/08`, `TC-INT-08..10/17`, `TC-E2E-05..07` |
| Realtime & Unread (`RT-01`–`RT-04`) | Supabase Realtime + polling fallback + viewed state | Phase 5 | `TC-UNIT-16`, `TC-INT-11`, `TC-ISO-08`, `TC-E2E-04` |
| Security & Tenant Isolation (`SEC-01`–`SEC-15`) | Server auth, RLS, magic bytes, rate limits, secret scan | Phases 1–5 | `TC-ISO-01`–`11`, `RLS-T1`–`T11`, `TC-INT-14` |
| Privacy & Retention (`PRIV-01`–`PRIV-05`, `RET-01`–`RET-05`) | `/privacy`, consent version, audit, cron cleanup, PII scrub | Phases 3–5 | `TC-UNIT-11/13`, `TC-INT-08/12/13` |
| Non-Functional & Observability (`NFR-01`–`NFR-09`, `OBS-01`–`OBS-06`) | Performance budget, a11y, Sentry, health, logs | Phases 0–5 | Lighthouse, axe, `TC-DEV-01`–`11` |
| Team & Platform Admin (`TEAM-*`, `ADM-*`, P1) | Invitations, operator role, admin suspend/lookup | Phase 6 *(opt)* | `TC-INT-18/19`, `TC-ISO-09/10` |
