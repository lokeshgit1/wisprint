# Master Delivery Tracker

> **Status:** Active · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [Decision log](../06-living-docs/decision-log.md) (`DEC-015`, `DEC-016`) · **Related:** [Roadmap & milestones](../04-plan/03-roadmap-and-milestones.md) · [Phase plan](../04-plan/04-phase-plan.md)

## Phase Overview

| Phase | Name | Milestone | Target Window | Status | Tracker |
| --- | --- | --- | --- | --- | --- |
| Phase 0 | Foundation, Repo & Vendor Setup | M0 | 2026-12-18 / W1 | `DOING` | [phase-0-foundation.md](phase-0-foundation.md) |
| Phase 1 | Auth, Database Schema & RLS Core | M1 | W1–W2 | `DOING` | Migrations `0001`–`0005`, pgTAP RLS tests, `authContext`, `proxy.ts`, `/api/webhooks/clerk`, `/api/health` |
| Phase 2 | Store Onboarding, Profile & QR | M2 | W2–W3 | `DOING` | Migration `0006`, onboarding/profile/availability/logo actions, public lookup API, QR PNG & poster |
| Phase 3 | Customer Submission Flow | M3 | W3–W4 | `DOING` | Migration `0007`, two-phase intent/upload/finalize APIs, verification, `/s/[slug]`, `/s/[slug]/success`, `/privacy` |
| Phase 4 | Store Dashboard & Order Fulfillment | M4 | W5–W6 | `DOING` | Migration `0008`, order lifecycle/files/stats APIs, overview/orders/detail/print UI, `client-zip`, `TC-ISO` suite |
| Phase 5 | Realtime, Retention Cron & Hardening | M5 | W7–W8 | `DOING` | [phase-5-realtime-and-hardening.md](phase-5-realtime-and-hardening.md) |
| Phase 6 *(optional)* | Team Invitations & Platform Admin | M6 | W9 | `TODO` | Planned (`DEC-016`) |
| Phase 7 | Pilot Launch & Operational Readiness | M7–M8 | W10–W11 (Target: 2027-03-22) | `TODO` | [phase-7-pilot-launch.md](phase-7-pilot-launch.md) |

## Immediate Blockers / Open Decisions

- [OQ-014](../06-living-docs/open-questions.md) — Choose final product name and buy production domain before first QR print (`DEC-025`).
- [OQ-030](../06-living-docs/open-questions.md) — Confirm Mumbai region (`bom1` / `ap-south-1`) and paid plans for production (`DEC-032`).
- [OQ-023](../06-living-docs/open-questions.md) & [OQ-029](../06-living-docs/open-questions.md) — Confirm Clerk sign-in methods and PRD refinements before Phase 1 migrations freeze.
