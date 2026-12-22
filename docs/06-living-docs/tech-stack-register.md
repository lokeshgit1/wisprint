# Tech Stack Register

> **Status:** Active · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Architecture overview](../01-architecture/01-architecture-overview.md) · [Coding standards §8](../02-system-design/16-project-structure-and-coding-standards.md#8-dependencies)

Only MIT, Apache-2.0, BSD, or ISC dependencies are permitted in MVP (`coding standards §8`).

## Runtime Dependencies

| Package | Purpose | Licence |
| --- | --- | --- |
| `next`, `react`, `react-dom` | App Router framework & UI | MIT |
| `server-only` | Build-time guard preventing server imports in client bundles | MIT |
| `@clerk/nextjs` | Staff/admin identity (excluded from `(public)` routes) | MIT |
| `@supabase/supabase-js` | Postgres, RPC, Storage, and Realtime client | MIT |
| `zod` | Runtime & env schema validation | MIT |
| `react-hook-form`, `@hookform/resolvers` | Form state & Zod integration | MIT |
| `@tanstack/react-query` | Dashboard live list & stats caching | MIT |
| `qrcode` | Server-side QR SVG & PNG generation | MIT |
| `client-zip` | In-browser streaming ZIP downloads | MIT |
| `@sentry/nextjs` | Error monitoring & cron check-ins | MIT |
| `tailwindcss`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `sonner` | Design tokens, variants, icons, toasts | MIT / ISC |

## Dev & Test Dependencies

| Package | Purpose | Licence |
| --- | --- | --- |
| `typescript`, `@types/*` | Strict TypeScript checking | Apache-2.0 / MIT |
| `eslint`, `eslint-config-next`, `prettier`, `prettier-plugin-tailwindcss` | Linting, import-boundary enforcement, formatting | MIT |
| `vitest`, `@vitejs/plugin-react`, `@testing-library/*`, `jsdom` | Unit & integration tests | MIT |
| `@playwright/test`, `@clerk/testing` | E2E browser testing | Apache-2.0 / MIT |
| `supabase` | Local Postgres/Storage/Realtime stack & migration/typegen CLI | MIT |
