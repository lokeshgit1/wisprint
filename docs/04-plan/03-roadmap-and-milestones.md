# Roadmap and Milestones

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [Decision log](../06-living-docs/decision-log.md) (`DEC-015`, `DEC-016`) · **Related:** [Phase plan](04-phase-plan.md) · [Master tracker](../05-tracking/00-master-tracker.md)

Calendar baseline starts **Mon 2027-01-04** (~48 effort days + 15% buffer → target pilot go-live **Mon 2027-03-22** per `DEC-015`).

| Milestone | Phase | Deliverable | Target |
| --- | --- | --- | --- |
| `M0` | Phase 0 | Repo scaffold, CI, env validation, local Supabase, cloud accounts & domain | W1 |
| `M1` | Phase 1 | Core DB schema (`0001`–`0008`), RLS/pgTAP, Clerk auth & webhooks, `/api/health` | W2 |
| `M2` | Phase 2 | Onboarding, store profile, public store lookup, QR PNG & poster (`FEATURE_POSTER`) | W3 |
| `M3` | Phase 3 | Anonymous customer upload flow (`/s/[slug]`), two-phase finalize, verification | W4 |
| `M4` | Phase 4 | Store dashboard, orders list/detail, preview/download/ZIP, status state machine | W6 |
| `M5` | Phase 5 | Realtime + fallback, spikes (`P5-T03`, `P5-T14`), retention cron, rate limits, hardening | W8 |
| `M6` | Phase 6 *(opt)* | Team invitations (`FEATURE_TEAM`) & Platform Admin (`FEATURE_ADMIN`) | W9 |
| `M7` | Phase 7 | Staging rehearsal, DPDP legal review (`OQ-006`), device/printer QA | W10 |
| `M8` | Phase 7 | Production launch with 3–5 pilot stores | 2027-03-22 |
