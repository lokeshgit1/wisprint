# Development Workflow

> **Status:** Active · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Coding standards](../02-system-design/16-project-structure-and-coding-standards.md) · [Testing strategy](../02-system-design/17-testing-strategy.md) · [Master tracker](../05-tracking/00-master-tracker.md)

## 1. Local Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start Next.js local dev server |
| `pnpm lint` | ESLint (includes architectural import-boundary rules) |
| `pnpm format:check` | Prettier formatting check |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest unit tests |
| `pnpm test:int` | Vitest integration tests (requires local Supabase) |
| `pnpm test:iso` | Vitest tenant-isolation suite (`TC-ISO`, mandatory gate) |
| `pnpm build` | Production Next.js build |
| `pnpm secret-scan` | Scan `.next/static` for leaked secrets |

## 2. Pull Request Checklist

- All checks pass (`pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm secret-scan`).
- PR security checklist ([coding standards §6](../02-system-design/16-project-structure-and-coding-standards.md#6-security-review-checklist-every-pr)) verified.
- Relevant docs, tracker status, and `CHANGELOG.md` updated in the same PR.
