# Phase 0 — Foundation, Repo & Vendor Setup

> **Status:** Active · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Master tracker](00-master-tracker.md) · [Project structure](../02-system-design/16-project-structure-and-coding-standards.md) · [Configuration](../02-system-design/15-configuration-and-feature-flags.md)

## Task Checklist

| ID | Task | Priority | Status | Notes |
| --- | --- | --- | --- | --- |
| P0-T01 | Initialize Next.js (App Router), strict TypeScript, pnpm, Git, `.gitignore`, `.env.example` | P0 | `DONE` | `next@16.5.3`, `typescript@6.0.3`, Git initialized |
| P0-T02 | Configure ESLint architectural import boundaries, Prettier, Vitest, and Playwright | P0 | `DONE` | `eslint.config.mjs`, `vitest.config.mts`, `playwright.config.ts` |
| P0-T03 | Configure Tailwind CSS v4 semantic & status tokens in `src/app/globals.css` | P0 | `DONE` | Tokens per `04-design-system-and-tokens.md` |
| P0-T04 | Implement `src/lib/constants.ts`, `src/lib/domain/errors.ts`, `src/lib/copy/messages.en.ts`, and `src/server/infra/env.ts` | P0 | `DONE` | Unit tests in `errors.test.ts`, `env.test.ts`, `logger.test.ts` |
| P0-T05 | Set up CI workflow (`.github/workflows/ci.yml`) and `scripts/secret-scan.mjs` | P0 | `DONE` | Verified `secret-scan` on `.next/static` |
| P0-T06 | Initialize local Supabase CLI (`supabase/config.jsonc`) and verify `supabase start` with Docker | P0 | `DOING` | `supabase@3.6.0` installed & `supabase init` done; awaiting Docker Desktop daemon to verify `supabase start` |
| P0-T07 | Provision cloud accounts & verify plans/keys: Supabase (`qrx-staging`, `qrx-prod` in `ap-south-1`), Clerk (dev & prod), Vercel (`bom1`), Sentry, Uptime | P0 | `BLOCKED` | Needs user accounts + `OQ-014`, `OQ-025`, `OQ-030` |
| P0-T08 | Buy production domain and configure DNS (`<prod-domain>`, `staging.<prod-domain>`) | P0 | `BLOCKED` | Needs `OQ-014` (`DEC-025`) |

## Exit Criteria (P0-only)

- Local `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `node scripts/secret-scan.mjs` pass cleanly.
- Startup env validation fails cleanly on missing/invalid config (`env.test.ts`).
- Cloud staging & production projects provisioned (`P0-T07`) and production domain selected (`P0-T08`) before Phase 2 QR generation.
