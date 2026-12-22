# CLAUDE.md — Project Invariants & Engineering Rules

This file captures non-negotiable invariants for contributors and AI coding assistants working in QR Xerox. Detailed contracts live in [docs/README.md](docs/README.md).

## Precedence

1. Root product docs (`QR_Xerox_Store_Automation_PRD.md`, `QR_Xerox_Complete_Workflow_and_Feature_List.md`)
2. Confirmed entries in `docs/06-living-docs/decision-log.md`
3. ADRs in `docs/01-architecture/adr/`
4. `docs/02-system-design/` contracts and `docs/03-design/` specs

## Non-Negotiable Architecture & Security Invariants

1. **Tenant Isolation (`store_id`):**
   - Never accept `storeId` from client bodies, query strings, or cookies as an authority source.
   - Dashboard/staff handlers derive `ctx.storeId` from `getAuthContext()` on the server.
   - Public handlers resolve `store` strictly from the route `slug` (or server-side `submissions.store_id` on finalize).
   - Every `src/server/repos/*` function takes `storeId` as its **first parameter** and filters with `store_id = storeId`.
   - Foreign-tenant or unknown resource lookups return `404 NOT_FOUND` (never `403`).
2. **Layer Boundaries:**
   - Every file under `src/server/` must start with `import "server-only";`.
   - Only `src/server/services` and `src/server/repos` may import `supabaseAdmin`.
   - Transport adapters (`src/app/api/**`, `src/server/actions/*`) parse input with `.strict()` Zod schemas and call one service function.
   - `src/lib/**` contains pure TypeScript only (no I/O, no server imports).
   - `src/client/**` never imports `src/server/**`.
3. **Public Route Bundle Budget (`DEC-023`, `NFR-01`):**
   - `(public)` routes (`/`, `/privacy`, `/s/[slug]`, `/s/[slug]/success`) must **never** import Clerk (`@clerk/nextjs`), TanStack Query, or `supabaseBrowser`.
   - Keep `/s/[slug]` client JS <= 150 KB gzipped.
4. **Files, Storage & Privacy:**
   - Object keys are strictly `{store_id}/{order_id}/{file_id}.{ext}` — never embed customer filenames or PII in storage paths (`DEC-018`).
   - All file previews, downloads, and download-all manifests must verify tenant ownership and insert an `audit_events` row **before** issuing short-lived signed URLs.
   - Never log customer names, phone numbers, filenames, JWTs, signed URLs, or request bodies.
   - Never expose secrets outside `src/server/infra/env.ts` or prefix secrets with `NEXT_PUBLIC_`.
5. **Single Source of Truth:**
   - Canonical limits, TTLs, and rate limits live in `src/lib/constants.ts` (mirrored in `docs/02-system-design/15-configuration-and-feature-flags.md`).
   - Error codes live in `src/lib/domain/errors.ts`; user-facing copy lives in `src/lib/copy/messages.en.ts`.
6. **Mandatory Gates:**
   - `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `scripts/secret-scan.mjs` must pass before merging.
   - Tenant isolation tests (`tests/isolation/*.iso.test.ts` and `supabase/tests/rls_*.sql`) are mandatory gates.
