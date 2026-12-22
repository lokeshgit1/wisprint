# ADR-0014: Testing stack and mandatory tenant-isolation suite

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §15 (Maintainability), §18 · **Related:** [Testing strategy](../../02-system-design/17-testing-strategy.md) · [QA plan](../../04-plan/08-quality-assurance-plan.md)

## Context

PRD §18 requires:

- unit tests (validation, references, slugs, transitions, sanitisation, permissions)
- integration tests (Clerk + membership, store creation, submission, private storage, signed downloads, status events, realtime, cleanup)
- **mandatory tenant-isolation tests** with Store A / Store B
- end-to-end scenarios and device testing

Critical behaviour lives in SQL functions, RLS policies and storage rules. Tests that mock the database would not exercise any of it. Clerk authentication must also be testable without real inboxes.

## Options considered

| Concern | Chosen | Alternatives |
| --- | --- | --- |
| Unit + component tests | **Vitest + Testing Library** (fast, ESM-native, TS-first) | Jest (heavier ESM setup) |
| Integration tests | **Vitest against the local Supabase CLI stack (Docker)**, seeded with Store A/B. Services are called with an injected auth context; RLS is tested in SQL with simulated roles and JWT claims | Mocked Supabase client (misses SQL/RLS behaviour) |
| E2E | **Playwright** + **`@clerk/testing`** (testing tokens, programmatic sign-in) against preview/staging | Cypress (also workable; Playwright handles multiple tabs/devices better) |
| Device tests | Manual checklist on real devices + Playwright device emulation | Cloud device farm (cost) |

## Decision

1. **Unit (TC-UNIT-…)**: pure modules in `src/lib/**` and `src/client/**`. Runs on every commit.
2. **Integration (TC-INT-…)**: `supabase start` in CI; migrations + seed; call services and route handlers directly with a fake `AuthContext` for Clerk users `user_A_owner`, `user_B_owner`, `user_A_operator`. Exercises the real SQL functions, constraints and storage buckets.
3. **RLS tests**: SQL test files (`supabase/tests/*.sql`, run via `supabase test db`) that run
   - `set local role authenticated; set local request.jwt.claims = '{"sub":"user_A_owner","role":"authenticated"}';`

   and assert what is visible, plus the same for `anon`.
4. **Tenant-isolation suite (TC-ISO-…)**: a dedicated folder that **must pass for every merge** (branch protection). It covers PRD §18.3 in full plus realtime, anon access and file/order mismatch.
5. **E2E (TC-E2E-…)**: Playwright projects for Desktop Chrome, Desktop Edge (channel), Pixel-class Android emulation and iPhone emulation. Smoke on PRs to `main`; full suite nightly and before release.
6. **Device and edge checklists (TC-DEV-…, TC-EDGE-…)**: manual runs recorded in the Phase 5 tracker with evidence (screenshots).

## Consequences

**Positive**

- Tests exercise the real database rules where the security lives.
- Isolation regressions block merges.

**Negative**

- CI needs Docker (supported by GitHub-hosted runners), which adds about 1–2 min per run.
- E2E depends on a Clerk development instance and test users. Credentials are kept as CI secrets.

**Follow-ups**

- Scaffolds in P0-T04.
- Integration harness in P1-T15.
- Full suites in P5-T11 and P5-T12.
