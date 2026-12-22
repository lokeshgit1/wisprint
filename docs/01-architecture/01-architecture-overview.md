# Architecture Overview

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §1, §3, §9, §15, §22 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §1–§2 · **Related:** [System context](02-system-context.md) · [Container view](03-container-view.md) · [ADR index](adr/README.md)

## 1. Purpose and scope

This document is the entry point to the architecture of the **QR Xerox MVP**. It covers:

- the forces that shape the architecture (goals, quality attributes, constraints)
- the principles every design must follow
- the technology stack and why each piece was chosen
- a map of the key decisions, with links to their ADRs and to the detailed views

It does **not** cover payments, delivery, customer accounts, native apps or printer automation. All of these are excluded from the MVP (PRD §1.2).

## 2. The system at a glance

**Core promise (PRD §1.1).** The customer flow is: scan the shop's QR → enter name and phone → upload → submit. The store's side is: receive → download/print → complete.

```mermaid
flowchart LR
  subgraph People
    CU["Customer (phone browser, no account)"]
    OP["Store owner / operator (shop PC browser)"]
    AD["Platform admin"]
  end
  subgraph Vercel["Vercel - Mumbai bom1"]
    APP["Next.js app: public pages, dashboard, admin, route handlers, server actions"]
    CRON["Vercel Cron - hourly"]
  end
  subgraph Supabase["Supabase - Mumbai ap-south-1"]
    DB[(PostgreSQL)]
    ST[(Storage)]
    RT["Realtime"]
  end
  CLERK["Clerk identity"]
  SENTRY["Sentry monitoring"]
  CU -->|HTTPS pages + API| APP
  CU -->|PUT via signed upload URL| ST
  OP -->|HTTPS + Clerk session| APP
  OP -->|GET via short-lived signed URL| ST
  OP -->|WebSocket + Clerk token| RT
  AD -->|HTTPS + Clerk session| APP
  APP -->|server-only secret key| DB
  APP -->|server-only secret key| ST
  APP -->|verify sessions, webhooks| CLERK
  CRON -->|secret-protected call| APP
  APP -->|errors| SENTRY
  DB -->|change events| RT
```

**One sentence per box:**

- **Next.js app.** The only server-side code. It renders pages, enforces all authorisation, and performs every privileged database and storage operation.
- **Supabase PostgreSQL.** The single source of truth. RLS is on for every table, and multi-row writes go through transactional SQL functions.
- **Supabase Storage.** The `customer-documents` bucket is private; files are reached only through short-lived signed URLs.
- **Supabase Realtime.** Sends a "something changed" signal to an authorised store dashboard, which then refetches from the server.
- **Clerk.** Identity for store owners, operators and admins. Customers never touch Clerk.
- **Vercel Cron.** Drives retention cleanup and housekeeping.
- **Sentry.** Error monitoring for the app.

## 3. Architecture drivers

### 3.1 Business goals (PRD §3.1)

| # | Goal | Architectural consequence |
| --- | --- | --- |
| G1 | Submission in < 1 minute for a typical customer | Light public pages (no auth SDK, minimal JS); direct-to-storage uploads with progress; a short form |
| G2 | Every submission routed to the correct store | Store resolved **on the server** from the QR slug, never from client data ([ADR-0005](adr/ADR-0005-two-phase-idempotent-submission.md)) |
| G3 | Simple order handling for stores | One dashboard with a live list, preview, download and status in two clicks |
| G4 | Download single files or all files | Signed URLs; ZIP assembled in the browser ([ADR-0007](adr/ADR-0007-downloads-preview-and-client-side-zip.md)) |
| G5 | Less friction at the counter | Stable QR, readable order reference, sound/visual new-order cues |
| G6 | Many stores, securely, on one platform | Tenant = store; server-side membership checks + RLS defense in depth ([ADR-0003](adr/ADR-0003-server-side-authorization-with-rls-defense-in-depth.md)) |
| G7 | No app installation; works on common Android phones | Responsive web, mobile-first, performance budget |

### 3.2 Quality attributes (ranked)

| Rank | Attribute | Target / scenario | Primary tactics |
| --- | --- | --- | --- |
| 1 | **Security, privacy and tenant isolation** | A member of Store A can never read or change Store B's data or files, whatever they send. Files are never publicly reachable. | Server-side authz on every operation; `store_id`-scoped queries; private bucket; 60–300 s signed URLs; RLS deny-by-default; audit events |
| 2 | **Submission reliability** | ≥ 95 % successful submissions under normal networks (PRD §3.3). Retries never duplicate. A failure never shows false success. | Two-phase intent → upload → finalize; idempotency key; per-file retry; transactional finalize; orphan cleanup |
| 3 | **Simplicity and speed for customers** | Typical single-document submission < 1 min, with no help needed | Minimal fields; mobile-first UI; progress feedback; clear errors |
| 4 | **Timeliness for stores** | New order visible on an open dashboard within a few seconds (target p50 ≤ 5 s) | Realtime signal + refetch; 30 s polling fallback; refetch on reconnect/focus |
| 5 | **Operability for a solo developer** | Deployable and debuggable by one person; no infrastructure to babysit | One app, managed services, structured logs, Sentry, job run records, runbooks |
| 6 | **Cost** | Pilot runs on entry-level paid plans | No Redis, no queues, no separate workers; transient file storage |

### 3.3 Constraints

The constraints are kept in [assumptions & constraints](../06-living-docs/assumptions-and-constraints.md). The ones that shape the architecture most:

- **C-001:** the stack is fixed by the PRD.
- **C-002:** MVP exclusions.
- **C-003:** Vercel function payloads are capped at 4.5 MB.
- **C-004:** browsers cannot silently print.
- **C-005:** Supabase signed upload URLs are valid for 2 h.
- **C-006:** single-developer capacity.
- **C-009:** a Clerk user ID is not Supabase `auth.uid()` unless the integration is configured.

## 4. Architecture principles

Principles P-01 to P-10 come from PRD §9.2. P-11 to P-15 are added by these docs.

| ID | Principle | What it rules out |
| --- | --- | --- |
| P-01 | **One modular Next.js application** (modular monolith) | Microservices, separate API servers |
| P-02 | **No Redis or queues until a measured need appears** | Speculative infrastructure |
| P-03 | **All privileged DB/storage operations happen on the server** | Browser holding the secret key; browser writing to tables |
| P-04 | **PostgreSQL is the source of truth** | Trusting realtime payloads or client caches as data |
| P-05 | **Realtime is a convenience** | Logic that breaks when the WebSocket drops |
| P-06 | **Clerk is the identity provider; our DB owns authorisation** | Authorisation encoded only in Clerk metadata |
| P-07 | **Each store is a tenant** | Any query on tenant data without a `store_id` predicate |
| P-08 | **Storage is private** | Public document buckets; permanent links |
| P-09 | **File processing and cleanup are separate from customer-facing UI code** | Cleanup logic inside page components |
| P-10 | **Never trust the client for routing or identity** | Accepting `store_id` or `owner_id` from the browser as authority |
| P-11 | **One operation, one implementation**: business logic lives in a service function that every transport calls (RSC, route handler, server action) | Duplicated logic across route handlers and server actions |
| P-12 | **Every multi-row write is a single database transaction** (SQL function) | Partial orders, missing events |
| P-13 | **Not-found over forbidden**: unauthorised access to a tenant resource returns 404 | Leaking resource existence across tenants |
| P-14 | **Data minimisation by default**: collect, log and retain only what fulfils the request | Phone numbers in logs; filenames in object keys; indefinite retention |
| P-15 | **Fail visibly, recover automatically**: every failure has a user-visible state and an automatic cleanup path | Silent failures, orphaned files |

## 5. Technology stack

Exact versions are pinned during Phase 0 and recorded in the [tech stack register](../06-living-docs/tech-stack-register.md).

| Layer | Choice | Why | Alternatives not chosen |
| --- | --- | --- | --- |
| Web framework | **Next.js (App Router)** | PRD; server components keep public pages light; route handlers + server actions in one codebase | Remix, separate Express API |
| Language | **TypeScript (strict)** | PRD; shared types across client/server | JavaScript |
| Styling / UI | **Tailwind CSS + shadcn/ui** | PRD; accessible Radix primitives; components owned in-repo | Component libraries with heavy runtime |
| Forms / validation | **React Hook Form + Zod** | PRD; one Zod schema validates on client and server | Yup, ad-hoc checks |
| Identity | **Clerk** | PRD; hosted sign-up/in, sessions, invitations | Supabase Auth (would split identity) |
| Database | **Supabase PostgreSQL** | PRD; SQL functions for atomic writes; RLS | Separate managed Postgres |
| File storage | **Supabase Storage** (private bucket) | PRD; signed upload/download URLs; bucket-level size and MIME limits | S3 directly (more setup) |
| Realtime | **Supabase Realtime** (Postgres Changes + RLS) | PRD; no extra service | Pusher/Ably, SSE (serverless timeouts) |
| Data access | **supabase-js + generated types + SQL functions (RPC)** | Typed access; transactions via functions ([ADR-0011](adr/ADR-0011-data-access-supabase-js-and-postgres-functions.md)) | ORM with pooled direct connections |
| Client data cache | **TanStack Query** (dashboard live list only) | Refetch on reconnect/focus, polling fallback, dedupe | Hand-rolled fetch state |
| QR generation | **`qrcode`** (node-qrcode) | SVG + PNG generation server-side | Client-only QR libs |
| PDF preview | **Browser's built-in PDF viewer** via signed URL; PDF.js only if needed | Zero bundle cost; native print button | PDF.js by default (bundle size) |
| ZIP | **`client-zip`** (in browser, store-only) | No server payload limits; PDFs/JPEGs are already compressed | Server-side ZIP streaming |
| Hosting | **Vercel** (functions in `bom1`) | PRD; Git deploys, previews, cron | Self-hosted Node |
| Scheduled jobs | **Vercel Cron** → secret-protected route | Same codebase; versioned schedule ([ADR-0010](adr/ADR-0010-scheduled-jobs-vercel-cron.md)) | pg_cron + pg_net (documented fallback) |
| Rate limiting | **Postgres fixed-window counters** | No Redis (P-02) ([ADR-0009](adr/ADR-0009-postgres-rate-limiting-without-redis.md)) | Upstash Redis |
| Monitoring | **Sentry** + structured JSON logs + uptime check | PRD §9.1 ([ADR-0013](adr/ADR-0013-observability-sentry-structured-logs.md)) | Logs only |
| Testing | **Vitest, Testing Library, Playwright, `@clerk/testing`, Supabase CLI local stack** | PRD §18 ([ADR-0014](adr/ADR-0014-testing-stack.md)) | Jest + Cypress |

## 6. Key decisions

| ADR | Decision (one line) |
| --- | --- |
| [ADR-0001](adr/ADR-0001-modular-monolith-nextjs-vercel.md) | One modular Next.js app on Vercel; no microservices, no Redis |
| [ADR-0002](adr/ADR-0002-clerk-identity-with-database-memberships.md) | Clerk for identity; tenancy and roles in our own tables |
| [ADR-0003](adr/ADR-0003-server-side-authorization-with-rls-defense-in-depth.md) | Server-side authorisation with a server-only secret key; RLS on every table as a backstop |
| [ADR-0004](adr/ADR-0004-direct-to-storage-signed-uploads.md) | Browser uploads straight to private storage via server-issued signed upload URLs |
| [ADR-0005](adr/ADR-0005-two-phase-idempotent-submission.md) | Intent → upload → finalize, with an idempotency key and a transactional finalize |
| [ADR-0006](adr/ADR-0006-realtime-signal-and-refetch.md) | Realtime is a signal; the dashboard refetches; polling fallback |
| [ADR-0007](adr/ADR-0007-downloads-preview-and-client-side-zip.md) | Signed-URL preview/download; download-all ZIP built in the browser |
| [ADR-0008](adr/ADR-0008-public-identifiers-slug-and-order-reference.md) | Immutable `name-xxxx` slug; `XR-XXXXXX` random order reference |
| [ADR-0009](adr/ADR-0009-postgres-rate-limiting-without-redis.md) | Rate limits in Postgres |
| [ADR-0010](adr/ADR-0010-scheduled-jobs-vercel-cron.md) | Hourly Vercel Cron for retention; deletions via the Storage API |
| [ADR-0011](adr/ADR-0011-data-access-supabase-js-and-postgres-functions.md) | supabase-js + generated types; SQL functions for atomic writes |
| [ADR-0012](adr/ADR-0012-manual-printing-and-print-css-poster.md) | Manual printing; QR poster via print CSS |
| [ADR-0013](adr/ADR-0013-observability-sentry-structured-logs.md) | Sentry + redacted structured logs + uptime check |
| [ADR-0014](adr/ADR-0014-testing-stack.md) | Vitest/Playwright/local Supabase; tenant-isolation suite blocks merges |

## 7. Core runtime flows (summary)

| Flow | Summary | Detail |
| --- | --- | --- |
| Customer submission | Page resolves the store by slug (server) → customer fills the form → **intent** API validates and returns signed upload URLs → browser uploads files directly to storage → **finalize** API verifies objects and creates the order in one transaction → success page | [Submission flow](../02-system-design/05-customer-submission-flow.md) |
| Store receives order | The `orders` INSERT reaches the store's realtime channel (RLS-scoped) → dashboard refetches its list from the server → new row highlighted, optional chime | [Realtime design](../02-system-design/08-realtime-and-notifications.md) |
| Operator processes order | Open the detail (marks it viewed) → preview / download / download-all via signed URLs → print with the shop's own dialog → status change via `transition_order_status` with expected-status check | [Order lifecycle](../02-system-design/06-order-lifecycle-state-machine.md) |
| Retention | Hourly cron → find expired files → delete through the Storage API → mark `deleted_at` → record a `job_runs` row | [Jobs & retention](../02-system-design/12-background-jobs-and-retention.md) |

## 8. Refinements to the PRD

These docs refine a few PRD suggestions. Examples: storage keys without filenames, typed preference columns, a 7-day cap on files of unfinished orders, and a print-CSS poster. Every refinement is recorded as a **Proposed** decision (DEC-018 to DEC-038) in the [decision log](../06-living-docs/decision-log.md) and is confirmed through [OQ-029](../06-living-docs/open-questions.md) and related questions.

## 9. Quality-attribute scenarios (acceptance-level)

| ID | Stimulus | Expected response | Verified by |
| --- | --- | --- | --- |
| QAS-1 | Customer on a 4G phone submits 2 PDFs (6 MB total) | Success page shown; order visible on the open dashboard in ≤ 5 s (p50) | TC-E2E-03, TC-E2E-04 |
| QAS-2 | Network drops after files upload but before the finalize response arrives; customer retries | Exactly one order exists; customer sees the same reference | TC-INT-06, TC-EDGE-08 |
| QAS-3 | Owner of Store A changes an order ID in the URL to Store B's order | 404 page; no data leaked; nothing logged as success | TC-ISO-02, TC-EDGE-13 |
| QAS-4 | Dashboard PC loses internet for 10 minutes | Indicator shows offline/reconnecting; on reconnect the list refetches and shows all orders received meanwhile | TC-INT-11, TC-EDGE-12 |
| QAS-5 | A file is renamed from `.exe` to `.pdf` and uploaded | Finalize rejects that file by magic bytes; customer is told which file failed | TC-INT-05 |
| QAS-6 | Completed order passes 72 h | Next hourly job deletes the files; the order shows "files no longer available"; status unchanged | TC-INT-12, TC-EDGE-14 |
| QAS-7 | Two operators change the same order's status at once | One succeeds; the other sees "updated by someone else" and the fresh status | TC-INT-10, TC-EDGE-15 |

## 10. Open items affecting architecture

| Item | Where tracked |
| --- | --- |
| Realtime token refresh with short-lived Clerk tokens | Spike in Phase 5; risk R-014 |
| Resumable (TUS) uploads for weak networks | Spike in Phase 5; risk R-002 |
| Retention periods and PII scrub | OQ-001 to OQ-005 |
| Legal review of data protection | OQ-006 |
| Malware scanning before wider rollout | OQ-021, backlog BL-014 |
