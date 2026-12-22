# Project Structure and Coding Standards

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §9.4, §15 (Maintainability) · **Related:** [Component view](../01-architecture/04-component-view.md) · [Development workflow](../06-living-docs/development-workflow.md) · [Testing strategy](17-testing-strategy.md) · [CLAUDE.md](../../CLAUDE.md)

## 1. Repository layout

This layout refines the PRD §9.4 suggestion. The main differences are a `server/`/`client/`/`lib/` split that enforces the layers of the [component view](../01-architecture/04-component-view.md), and the extra pages and APIs this design adds.

```text
.
├── .github/workflows/          ci.yml · e2e-nightly.yml · migrate-staging.yml · migrate-production.yml
├── docs/                       this documentation (see docs/README.md)
├── public/                     favicon.ico · favicon-badge.ico · sounds/new-order.mp3 · og.png
├── scripts/                    job-retention.ts · secret-scan.mjs · break-glass-url.ts · seed-staging.ts
├── src/
│   ├── app/
│   │   ├── layout.tsx · globals.css · error.tsx · not-found.tsx · global-error.tsx
│   │   ├── (public)/                         no Clerk (DEC-023)
│   │   │   ├── page.tsx                      /  landing
│   │   │   ├── privacy/page.tsx              /privacy
│   │   │   └── s/[slug]/
│   │   │       ├── page.tsx                  upload page: server shell + client form
│   │   │       ├── not-found.tsx             store not found
│   │   │       └── success/page.tsx
│   │   ├── (auth)/                           ClerkProvider
│   │   │   ├── layout.tsx
│   │   │   ├── sign-in/[[...sign-in]]/page.tsx
│   │   │   ├── sign-up/[[...sign-up]]/page.tsx
│   │   │   ├── onboarding/page.tsx
│   │   │   └── invite/[token]/page.tsx       (P1)
│   │   ├── (dashboard)/                      ClerkProvider + membership guard + shell
│   │   │   ├── layout.tsx
│   │   │   └── dashboard/
│   │   │       ├── page.tsx                  overview
│   │   │       ├── orders/page.tsx
│   │   │       ├── orders/[orderId]/page.tsx
│   │   │       ├── orders/[orderId]/print/[fileId]/page.tsx
│   │   │       ├── qr/page.tsx
│   │   │       ├── qr/poster/page.tsx        (P1)
│   │   │       ├── store-profile/page.tsx
│   │   │       ├── settings/page.tsx
│   │   │       └── team/page.tsx             (P1)
│   │   ├── (admin)/admin/…                   (P1) stores · stores/[storeId] · lookup · audit · jobs
│   │   └── api/
│   │       ├── public/stores/[slug]/route.ts
│   │       ├── public/stores/[slug]/submissions/route.ts
│   │       ├── public/submissions/[submissionId]/finalize/route.ts
│   │       ├── dashboard/orders/route.ts · dashboard/orders/seen/route.ts
│   │       ├── dashboard/orders/[orderId]/route.ts · …/viewed/route.ts · …/status/route.ts
│   │       ├── dashboard/orders/[orderId]/files/[fileId]/preview/route.ts · …/download/route.ts
│   │       ├── dashboard/orders/[orderId]/download-all/route.ts
│   │       ├── dashboard/stats/route.ts · dashboard/qr.png/route.ts
│   │       ├── dashboard/team/…  (P1) · admin/… (P1)
│   │       ├── webhooks/clerk/route.ts · cron/retention/route.ts · health/route.ts
│   ├── components/
│   │   ├── ui/                 shadcn/ui generated primitives (kebab-case files)
│   │   ├── customer/           StoreHeader · UploadForm · PhoneField · FilePicker · FileList · UploadProgress
│   │   │                       PreferencesFields · ConsentField · SendBar · StatePanel · ReceiptCard
│   │   ├── dashboard/          AppShell · SideNav · MobileNav · StoreStatusBanner · ConnectionIndicator · SoundToggle
│   │   │                       StatsCards · RecentOrders · WelcomeChecklist · AvailabilityControl
│   │   ├── orders/             OrdersFilters · OrdersTable · OrderCard · StatusBadge · StatusActions · CancelDialog
│   │   │                       FileRow · PreviewPane · DownloadAllButton · PrintPreferences · HistoryList · ExpiredFilesNotice
│   │   ├── qr/                 QrPreview · PosterSheet
│   │   ├── team/ · admin/      (P1) MembersTable · InviteDialog · AdminStoresTable · SuspendDialog · LookupForm · AuditTable · JobsTable
│   │   └── common/             PageHeader · EmptyState · ErrorState · CopyButton · OrderNumber · RelativeTime · FileSize
│   ├── client/                 uploadManager · submissionSession · supabaseBrowser · liveOrders · zipBuilder · soundPlayer · apiFetch
│   ├── server/                 every file starts with import "server-only"
│   │   ├── actions/            stores.ts · team.ts (P1)
│   │   ├── auth/               authContext.ts
│   │   ├── services/           storesService · publicStoreService · submissionsService · ordersService · filesService
│   │   │                       fileVerification · qrService · teamService · adminService · auditService
│   │   │                       rateLimitService · retentionJobs · webhooksService
│   │   ├── repos/              storesRepo · ordersRepo · filesRepo · submissionsRepo (store-scoped query helpers)
│   │   └── infra/              env · supabaseAdmin · storage · clerk · logger · sentry · crypto · requestContext · dbErrors · withApi
│   ├── lib/                    pure TypeScript, safe on client and server
│   │   ├── domain/             orderStatus · permissions · orderReference · slug · files · retention · errors
│   │   ├── validation/         common · customer · phone · order · files · submission · dashboard · store · team · admin
│   │   ├── copy/               messages.en.ts (all UI strings, DEC-035)
│   │   └── constants.ts        canonical values (configuration §3)
│   ├── types/                  database.types.ts (generated) · api.ts (shared response types)
│   ├── proxy.ts                Clerk proxy (middleware.ts before Next.js 16)
│   └── instrumentation.ts      Sentry server init
├── supabase/
│   ├── config.toml
│   ├── migrations/             timestamped by the CLI; order per the schema doc §9
│   ├── seed.sql                Store A/B/C/D fixtures (never production)
│   ├── tests/                  pgTAP: rls_*.sql, catalog_*.sql
│   └── queries/                pilot_metrics.sql · support/*.sql (runbook queries)
├── tests/
│   ├── integration/            *.int.test.ts (TC-INT)
│   ├── isolation/              *.iso.test.ts (TC-ISO, mandatory gate)
│   ├── e2e/                    *.spec.ts (Playwright, TC-E2E)
│   └── fixtures/               sample.pdf · large-19mb.pdf · corrupt.pdf · photo.jpg · image.png · renamed.pdf · iphone.heic
├── .env.example                variable names only, no values
├── vercel.json · next.config.ts · tsconfig.json · eslint.config.mjs · prettier.config.mjs
├── vitest.config.ts · playwright.config.ts · package.json · pnpm-lock.yaml
└── README.md · CLAUDE.md · CHANGELOG.md
```

Unit tests sit next to the code they test (`*.test.ts`), for example `src/lib/domain/slug.test.ts`.

## 2. Naming

| Thing | Convention | Example |
| --- | --- | --- |
| React components | PascalCase file and export | `OrdersTable.tsx` |
| shadcn primitives | Generator default (kebab-case) | `components/ui/button.tsx` |
| Modules | camelCase | `uploadManager.ts`, `ordersService.ts` |
| Route folders | kebab-case; dynamic `[camelCase]` | `store-profile/`, `[orderId]/` |
| Zod schemas | PascalCase + `Schema`; inferred types without the suffix | `StatusChangeSchema` → `StatusChange` |
| Error codes | SCREAMING_SNAKE | `STATUS_CONFLICT` |
| SQL | snake_case; functions verb-first | `transition_order_status` |
| Env vars | SCREAMING_SNAKE; `NEXT_PUBLIC_` only for public values | `CRON_SECRET` |
| Tests | `*.test.ts` (unit) · `*.int.test.ts` · `*.iso.test.ts` · `*.spec.ts` (E2E) | `finalize.int.test.ts` |
| Test titles | Start with the test ID | `it('TC-INT-06 replays finalize with the same key', …)` |

## 3. TypeScript

| Rule | Setting or check |
| --- | --- |
| Strict mode | `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true` |
| No `any` | `@typescript-eslint/no-explicit-any: error`; use `unknown` + Zod |
| No non-null assertions in app code | `@typescript-eslint/no-non-null-assertion: error` (allowed in tests) |
| Types from schemas | `z.infer<typeof X>`; no hand-written duplicates of API shapes |
| Database types | Generated `Database` types only; regenerated on every migration; CI fails on a stale diff |
| Exhaustiveness | `switch` on unions ends with `assertNever(x)` |
| Dates | ISO strings across the wire; `Date` only inside formatting helpers; display in the store timezone with `Intl.DateTimeFormat` |

## 4. Next.js and React

| Rule | Why |
| --- | --- |
| Server Components by default; `"use client"` only on interactive leaves | Small bundles on customer phones (NFR-01) |
| Customer route group imports no Clerk, TanStack Query or Supabase browser code | DEC-023; JS budget ≤ 150 KB gzip |
| Data reads in server components call **services**, never `supabaseAdmin` directly | One authorisation path |
| Client mutations go through route handlers or server actions that call one service function | Transport stays thin ([component view §1](../01-architecture/04-component-view.md#1-layers)) |
| Forms use React Hook Form + `zodResolver(sharedSchema)` | Same rules on both sides |
| TanStack Query only for the dashboard live list, stats and order detail refresh | Avoids a client cache everywhere else |
| `dangerouslySetInnerHTML` banned by lint, except the server-generated QR SVG (one allow-listed component with a comment) | XSS |
| All user-visible strings come from `lib/copy/messages.en.ts` | i18n-ready (DEC-035) |
| Images: `next/image` for static assets; logos as `<img>` with fixed `width`/`height` | No layout shift |

## 5. Data access

| Rule | Detail |
| --- | --- |
| Only `server/services` and `server/repos` import `supabaseAdmin` | Lint rule (restricted imports) |
| Repo functions take `storeId` as the **first** parameter | e.g. `ordersRepo.findById(storeId, orderId)`; there is no API that omits it |
| Explicit column lists | No `select('*')` on tenant tables, so new columns are not exposed by accident |
| Multi-row or state-dependent writes go through an RPC | [ADR-0011](../01-architecture/adr/ADR-0011-data-access-supabase-js-and-postgres-functions.md) |
| Errors pass through `dbErrors.toAppError()` | Never surface PostgREST messages |
| Storage access only through `infra/storage.ts` | It checks the bucket and path patterns (`{uuid}/{uuid}/{uuid}.{ext}`) before every call |

## 6. Security review checklist (every PR)

Copy into the PR description when touching server, database or auth code. The full PR template is in the [development workflow](../06-living-docs/development-workflow.md).

- [ ] Every new query on tenant data includes `store_id = ctx.storeId`, and lookups by ID include the parent IDs (order ↔ file).
- [ ] Every new service function asserts a permission (`assertPermission`) or is explicitly public, with a rate limit.
- [ ] Input is validated by a `.strict()` Zod schema; no `storeId` is accepted from the client.
- [ ] A foreign resource returns 404 (not 403); responses contain no internal paths or IDs from other tenants.
- [ ] Signed URLs are created only after authorisation, with the shortest TTL from the constants, and are never logged.
- [ ] Document access writes an audit event before returning the URL.
- [ ] No secret is read outside `infra/env.ts`; nothing new gets a `NEXT_PUBLIC_` prefix unless it is public by design.
- [ ] Logs contain no names, phones, filenames, URLs with tokens, or bodies.
- [ ] New tables have RLS enabled and no grants to `anon`/`authenticated`; new functions have revoked/granted EXECUTE (the catalogue tests pass).
- [ ] Tests: unit for pure logic; integration for SQL and services; an isolation test when tenant data is touched.
- [ ] Docs updated (design section, API spec, tracker task, CHANGELOG) in the same PR.

## 7. Linting and formatting

| Tool | Configuration |
| --- | --- |
| ESLint (flat config) | `next/core-web-vitals`, `typescript-eslint` strict, `jsx-a11y`, `import` (restricted paths per the [dependency rules](../01-architecture/04-component-view.md#2-dependency-rules-enforced)), `no-console` (except `logger.ts`) |
| Prettier | Default + `printWidth: 100`; Tailwind class sorting plugin |
| Commit hooks (optional) | `lint-staged`: Prettier + ESLint on staged files |
| CI | `pnpm lint && pnpm typecheck && pnpm test` on every PR ([deployment](../01-architecture/08-deployment-and-environments.md#4-cicd-pipeline)) |

## 8. Dependencies

| Rule | Detail |
| --- | --- |
| Few dependencies | Every new runtime dependency is recorded in the [tech stack register](../06-living-docs/tech-stack-register.md) with its purpose and licence |
| Licences | MIT, Apache-2.0, BSD or ISC only. Anything else needs a DEC entry |
| Versions | Exact versions through the lockfile; upgrades in dedicated PRs; `pnpm audit` weekly and before release |
| Client weight | Check bundle impact (`next build` output) for anything imported on `/s/[slug]` |
| Approved runtime set (MVP) | next, react, react-dom, @clerk/nextjs, @supabase/supabase-js, zod, react-hook-form, @hookform/resolvers, @tanstack/react-query, qrcode, client-zip, @sentry/nextjs, tailwindcss, shadcn/ui deps (radix-ui, class-variance-authority, clsx, tailwind-merge, lucide-react), sonner (toasts) |
| Approved dev set | typescript, eslint + plugins, prettier, vitest, @testing-library/react, @testing-library/user-event, jsdom, @playwright/test, @clerk/testing, supabase (CLI) |

## 9. Documentation as code

- A behaviour change updates its design document in the **same PR**: API spec, schema, state machine, copy deck.
- Decisions follow the [governance flow](../04-plan/12-governance-and-change-control.md):
  - architectural → a new ADR
  - product/process → a DEC entry
- Task status changes go to the phase tracker; notable changes go to `CHANGELOG.md`.
- [CLAUDE.md](../../CLAUDE.md) lists the invariants an AI assistant must never break. Keep it in sync with §6.
