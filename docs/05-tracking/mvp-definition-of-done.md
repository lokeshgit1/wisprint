# MVP Definition of Done

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Testing strategy](../02-system-design/17-testing-strategy.md) · [Phase 7 tracker](phase-7-pilot-launch.md)

## Per-Task DoD

1. Code follows [coding standards](../02-system-design/16-project-structure-and-coding-standards.md) and passes PR security checklist (§6).
2. `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` pass.
3. Relevant unit, integration, and `TC-ISO` tenant-isolation tests added and passing.
4. Design docs, API spec, constants, phase tracker, and `CHANGELOG.md` updated in the same PR.

## Pilot / MVP Release DoD

1. All P0 tasks across Phases 0–5 and 7 are `DONE`.
2. Mandatory `TC-ISO-01`–`TC-ISO-11` and `RLS-T1`–`RLS-T11` pass with zero quarantined isolation tests.
3. Full `TC-E2E-01`–`TC-E2E-11`, `TC-DEV-01`–`TC-DEV-11`, and `TC-EDGE-01`–`TC-EDGE-16` verified.
4. `/s/[slug]` bundle <= 150 KB gzipped, LCP <= 2.5 s on simulated 4G, zero serious/critical axe violations.
5. Production domain, Mumbai hosting (`bom1` / `ap-south-1`), Sentry scrubbing, backups, and legal review (`OQ-006`) signed off.
