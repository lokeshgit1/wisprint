# Container View (C4 Level 2)

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §9.1–§9.4, §11, §19 · **Related:** [System context](02-system-context.md) · [Component view](04-component-view.md) · [Deployment & environments](08-deployment-and-environments.md)

## 1. Container diagram

```mermaid
flowchart TB
  subgraph Browser["User browsers"]
    PUB["Public pages + upload island - no Clerk JS"]
    DASH["Dashboard + admin UI - Clerk JS, TanStack Query, realtime client"]
  end
  subgraph App["Next.js application on Vercel - Node.js runtime, region bom1"]
    PROXY["proxy - Clerk route protection"]
    RSC["Server components - pages and layouts"]
    ACT["Server actions - forms"]
    API["Route handlers - api public, dashboard, admin, webhooks, cron, health"]
    SVC["Service layer - all business logic and authorisation"]
  end
  CRON["Vercel Cron"]
  subgraph Supa["Supabase project - ap-south-1"]
    PG[(PostgreSQL)]
    STO[(Storage buckets)]
    RTS["Realtime server"]
  end
  CLERK["Clerk"]
  SENTRY["Sentry"]
  PUB -->|HTTPS| RSC
  PUB -->|JSON fetch| API
  PUB -->|PUT signed upload URL| STO
  DASH -->|HTTPS| PROXY
  PROXY --> RSC
  PROXY --> ACT
  PROXY --> API
  DASH -->|GET signed read URL| STO
  DASH -->|WebSocket with Clerk token| RTS
  RSC --> SVC
  ACT --> SVC
  API --> SVC
  SVC -->|secret key, SQL functions| PG
  SVC -->|secret key, signed URLs, deletes| STO
  SVC -->|verify session, read user| CLERK
  CLERK -->|webhooks| API
  CRON -->|Bearer CRON_SECRET| API
  PG -->|WAL change stream| RTS
  App -->|errors| SENTRY
```

## 2. Container catalogue

| Container | Technology | Responsibilities | Holds data? |
| --- | --- | --- | --- |
| **Public pages + upload island** | React (Server Components with one client component for the upload form) | Show the store's identity and state; collect name, phone and files; upload with progress; show the receipt | Only the idempotency key and receipt in `sessionStorage` |
| **Dashboard + admin UI** | React client islands inside server-rendered pages; Clerk JS; TanStack Query; supabase-js browser client (publishable key) | Live orders list, order detail, preview/download/ZIP, status changes, QR page, profile, settings, team (P1), admin (P1) | Per-device preferences (sound on/off) in `localStorage` |
| **proxy** (`proxy.ts`; `middleware.ts` before Next.js 16) | `clerkMiddleware()` | Redirect signed-out users away from `/onboarding`, `/dashboard/*`, `/admin/*`. **Never** the only authorisation check | No |
| **Server components** | Next.js App Router RSC | Render pages; call services directly for initial data (no HTTP hop) | No |
| **Server actions** | Next.js server actions | Form mutations: create store, update profile, set availability | No |
| **Route handlers** | Next.js route handlers | JSON APIs for client components, file redirects, webhooks, cron, health | No |
| **Service layer** | TypeScript modules marked `server-only` | Business rules, authorisation, validation, SQL function calls, signed URL issuance, audit | No (stateless) |
| **PostgreSQL** | Supabase Postgres | System of record; SQL functions for atomic writes; RLS; realtime publication of `orders` | **Yes:** all business data |
| **Storage** | Supabase Storage | `customer-documents` (private) and `store-logos` (public, P1) | **Yes:** files |
| **Realtime server** | Supabase Realtime (Postgres Changes) | Push `orders` changes to subscribed dashboards, filtered by RLS | No (transient) |
| **Vercel Cron** | `vercel.json` crons | Hourly `GET /api/cron/retention` | No |
| **Clerk** | Hosted | Identity, sessions, invitation emails (P1), webhooks | Staff identities |
| **Sentry** | Hosted | Error aggregation, alerting | Redacted error events |

## 3. Route groups inside the app

| Route group | Paths | Rendering | Auth | Clerk JS loaded |
| --- | --- | --- | --- | --- |
| `(marketing)` | `/`, `/privacy` | Static | None | No |
| `(public)` | `/s/[slug]`, `/s/[slug]/success` | Dynamic server page with a short cache on store lookup; client upload island | None (rate-limited APIs) | **No** ([DEC-023](../06-living-docs/decision-log.md)) |
| `(auth)` | `/sign-in/[[...sign-in]]`, `/sign-up/[[...sign-up]]`, `/invite/[token]` (P1) | Clerk components | Clerk | Yes |
| `(dashboard)` | `/onboarding`, `/dashboard`, `/dashboard/orders`, `/dashboard/orders/[orderId]`, `/dashboard/qr`, `/dashboard/qr/poster`, `/dashboard/store-profile`, `/dashboard/settings`, `/dashboard/team` (P1) | Dynamic, server-rendered with client islands | Clerk session + store membership | Yes |
| `(admin)` (P1) | `/admin`, `/admin/stores`, `/admin/stores/[storeId]`, `/admin/lookup`, `/admin/audit`, `/admin/jobs` | Dynamic | Clerk session + `platform_admins` | Yes |
| `api/public` | `GET stores/[slug]`, `POST stores/[slug]/submissions`, `POST submissions/[submissionId]/finalize` | Route handlers | Anonymous, rate-limited | n/a |
| `api/dashboard` | orders, order detail, viewed, status, file preview/download, download-all, stats, qr.png, team (P1) | Route handlers | Clerk + membership | n/a |
| `api/admin` (P1) | stores, suspend/reactivate, lookup, audit, jobs | Route handlers | Clerk + admin | n/a |
| `api/webhooks/clerk` | `POST` | Route handler | Clerk webhook signature | n/a |
| `api/cron/retention` | `GET` | Route handler | `Authorization: Bearer CRON_SECRET` | n/a |
| `api/health` | `GET` | Route handler | None (returns no internals) | n/a |

The full contracts are in the [API specification](../02-system-design/04-api-specification.md).

## 4. Communication matrix

| Caller → Callee | Protocol | Credential | Notes |
| --- | --- | --- | --- |
| Public browser → App | HTTPS (pages, JSON) | None | Rate-limited per hashed IP and per store |
| Public browser → Storage | HTTPS PUT | Signed upload token (path-scoped, 2 h) | Bucket enforces 20 MB and MIME allow-list; `upsert` disabled |
| Dashboard browser → App | HTTPS | Clerk session cookie | Server verifies the session and resolves membership on **every** request |
| Dashboard browser → Storage | HTTPS GET | Signed read URL (preview 300 s, download 60 s) | Issued only after authorisation; access audited |
| Dashboard browser → Realtime | WSS | Clerk session token (third-party auth) + publishable key | RLS restricts rows to active members' stores |
| App → Postgres / Storage | HTTPS (PostgREST, Storage API) | **Secret key** (server-only) | Bypasses RLS; therefore every query is explicitly store-scoped |
| App → Clerk | HTTPS | Clerk secret key | Read user, create invitations (P1) |
| Clerk → App | HTTPS POST | Webhook signing secret | `user.updated`, `user.deleted` |
| Vercel Cron → App | HTTPS GET | `CRON_SECRET` bearer | Hourly |
| App → Sentry | HTTPS | DSN | PII scrubbed before send |

## 5. Runtime characteristics

| Concern | Decision |
| --- | --- |
| Function runtime | Node.js runtime for all route handlers and server actions (Supabase SDK, crypto, streaming) |
| Region | Vercel functions pinned to `bom1` (Mumbai) next to Supabase `ap-south-1` ([DEC-032](../06-living-docs/decision-log.md)) |
| Request/response size | Never stream document bytes through functions: Vercel payloads are capped at 4.5 MB (C-003). All file bytes go browser ↔ Storage directly |
| Function duration | Every handler finishes in < 10 s; finalize does small range reads only; the retention job works in batches and stops early when its time budget is spent |
| Statelessness | No in-memory state between requests; everything persistent lives in Postgres or Storage |
| Caching | Public store lookup is cached ≤ 60 s and invalidated by tag on profile/availability change; dashboard responses are `no-store` |

## 6. Data ownership

| Data | Owner container | Other writers |
| --- | --- | --- |
| Stores, memberships, invitations | Postgres (via service layer) | None |
| Submissions, orders, files metadata, events | Postgres (via SQL functions) | Retention job (expiry, deletion marks) |
| Document bytes | Storage `customer-documents` | Customer browser (upload only, via signed URL); retention job (delete) |
| Logos | Storage `store-logos` | Service layer (server-side upload) |
| Audit events, job runs, rate-limit counters | Postgres | Service layer and jobs only |
| Identity (email, name, sessions) | Clerk | Synced snapshot in `store_members` via webhook |

## 7. Deliberately absent containers

| Not present | Reason | Revisit when |
| --- | --- | --- |
| Separate API server / microservices | P-01, ADR-0001 | Team grows or a component needs independent scaling |
| Redis / in-memory cache | P-02, ADR-0009 | Measured rate-limit or cache contention |
| Message queue / background worker | Finalize is fast; retention is hourly batch work | File processing grows (page counts, malware scan, conversions) |
| CDN for documents | Documents are private and short-lived | Never for documents; logos may use Supabase's CDN |
| Customer auth | DEC-004 | Customer tracking (Release 2) introduces phone verification |
