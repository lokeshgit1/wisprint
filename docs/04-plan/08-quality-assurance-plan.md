# Quality Assurance Plan

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Testing strategy](../02-system-design/17-testing-strategy.md) · [MVP Definition of Done](../05-tracking/mvp-definition-of-done.md) · [ADR-0014](../01-architecture/adr/ADR-0014-testing-stack.md)

## Quality Gates

1. **Every push / PR:** `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` (`>= 90%` line coverage on `src/lib/domain` and `src/lib/validation`).
2. **PR against local Supabase:** `supabase db reset`, `supabase test db` (`RLS-T1`–`T11`), `pnpm test:int`, mandatory `pnpm test:iso` (`TC-ISO-01`–`11`), `pnpm build`, `pnpm secret-scan`.
3. **Release PR / Nightly:** Playwright `TC-E2E-01`–`11`, `@axe-core/playwright` (zero serious/critical violations), Lighthouse mobile budget (`/s/[slug]` JS <= 150 KB gzip, LCP <= 2.5 s).
4. **Pre-Pilot Manual Gate:** Real-device `TC-DEV-01`–`11`, `TC-EDGE-01`–`16`, and physical A4/A5 QR print-and-scan check ([QR poster design](../03-design/13-qr-poster-design.md)).
