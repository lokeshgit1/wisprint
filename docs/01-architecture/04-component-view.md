# Component View (C4 Level 3)

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §9.2, §9.4, §15 (Maintainability) · **Related:** [Container view](03-container-view.md) · [Project structure & coding standards](../02-system-design/16-project-structure-and-coding-standards.md) · [ADR-0011](adr/ADR-0011-data-access-supabase-js-and-postgres-functions.md)

## 1. Layers

```mermaid
flowchart TB
  subgraph L1["1. Presentation - src/app pages, src/components"]
    PAGES["Pages, layouts, UI components"]
  end
  subgraph L2["2. Transport adapters"]
    RH["Route handlers - src/app/api"]
    SA["Server actions - src/server/actions"]
    LOAD["RSC data loaders"]
  end
  subgraph L3["3. Application services - src/server/services"]
    SERV["stores, publicStore, submissions, orders, files, qr, team, admin, audit, rateLimit, retention"]
  end
  subgraph L4["4. Domain and shared - src/lib"]
    DOM["status machine, permissions, order ref, slug, error codes, Zod schemas, constants"]
  end
  subgraph L5["5. Infrastructure - src/server/infra"]
    INF["supabaseAdmin, storage, clerk, logger, sentry, env config, crypto"]
  end
  subgraph CL["Browser-only modules - src/client"]
    BR["uploadManager, liveOrders, zipBuilder, soundPlayer, supabaseBrowser"]
  end
  PAGES --> L2
  PAGES --> CL
  RH --> SERV
  SA --> SERV
  LOAD --> SERV
  SERV --> DOM
  SERV --> INF
  CL --> DOM
  PAGES --> DOM
```

| Layer | Folder | Rules |
| --- | --- | --- |
| 1 Presentation | `src/app/**` (pages, layouts), `src/components/**` | No business rules. Server pages call services directly; client components call route handlers or server actions |
| 2 Transport adapters | `src/app/api/**/route.ts`, `src/server/actions/*.ts`, loader functions in pages | Parse input with Zod, call **one** service function, map `AppError` → response. No SQL, no storage calls |
| 3 Services | `src/server/services/*.ts` | All authorisation and business logic. Each function takes an explicit context (`AuthContext` or `PublicContext`). The only layer that calls infrastructure |
| 4 Domain and shared | `src/lib/domain/*`, `src/lib/validation/*`, `src/lib/constants.ts` | Pure TypeScript, no I/O. Safe to import from client and server |
| 5 Infrastructure | `src/server/infra/*` | Adapters to Supabase, Clerk, logging, Sentry, env. Marked `import "server-only"` |
| Browser-only | `src/client/*` | Code that needs `window`/`XMLHttpRequest`/`Audio`/WebSocket. Never imports `src/server/**` |

## 2. Dependency rules (enforced)

| From ↓ may import → | app/components | server/actions, api | server/services | server/infra | lib | client |
| --- | --- | --- | --- | --- | --- | --- |
| **app/components** | ✔ | ✔ (actions only) | ✔ (server components only) | ✘ | ✔ | ✔ (client components only) |
| **server/actions, api** | ✘ | ✔ | ✔ | ✘ (except logger) | ✔ | ✘ |
| **server/services** | ✘ | ✘ | ✔ | ✔ | ✔ | ✘ |
| **server/infra** | ✘ | ✘ | ✘ | ✔ | ✔ | ✘ |
| **lib** | ✘ | ✘ | ✘ | ✘ | ✔ | ✘ |
| **client** | ✘ | ✘ | ✘ | ✘ | ✔ | ✔ |

How the rules are enforced:

- **`server-only`** is imported in every `src/server/**` module. If client code imports one, the build fails.
- An **ESLint** `no-restricted-imports` / restricted-paths rule implements the table above.
- **Environment variables**: secrets are read only through `src/server/infra/env.ts`, which validates them with Zod. Only the `NEXT_PUBLIC_*` variables listed in the [config doc](../02-system-design/15-configuration-and-feature-flags.md) may reach the browser.
- **CI check**: after build, CI scans `.next/static` for the secret key prefix and `SUPABASE_SECRET_KEY` value patterns. The build fails if either is found (SEC-06).

## 3. Component catalogue

### 3.1 Services (`src/server/services`)

| Service | Responsibilities | Key functions | Called by |
| --- | --- | --- | --- |
| `authContext` | Resolve the Clerk user, active memberships and the selected store; enforce permissions | `getAuthContext()`, `requireStoreAccess(permission)`, `requirePlatformAdmin()` | All dashboard/admin services |
| `storesService` | Onboarding, profile, availability, logo | `createStore()`, `updateProfile()`, `setAvailability()`, `uploadLogo()` (P1) | Server actions |
| `publicStoreService` | Resolve a slug to public info only | `getPublicStore(slug)` | `/s/[slug]` page, `GET /api/public/stores/[slug]`, submissions |
| `submissionsService` | Intent and finalize ([ADR-0005](adr/ADR-0005-two-phase-idempotent-submission.md)) | `createIntent()`, `finalize()` | Public route handlers |
| `ordersService` | List, detail, mark viewed, transitions, stats | `listOrders()`, `getOrder()`, `markViewed()`, `transitionStatus()`, `getStats()` | Dashboard pages and APIs |
| `filesService` | Signed preview/download URLs, download-all list, audit | `getPreviewUrl()`, `getDownloadUrl()`, `getDownloadAllManifest()` | Dashboard APIs |
| `qrService` | QR SVG/PNG for the caller's store | `getQrSvg()`, `getQrPng(size)` | QR page, `qr.png` route |
| `teamService` (P1) | Invitations, members | `invite()`, `acceptInvitation()`, `revoke()`, `setMemberStatus()` | Team APIs, invite page |
| `adminService` (P1) | Store list, suspend/reactivate, lookup, audit/jobs views | `listStores()`, `suspendStore()`, `reactivateStore()`, `lookupOrder()` | Admin APIs |
| `auditService` | Write audit events | `record(event)` | Files, admin, store status services |
| `rateLimitService` | Fixed-window checks | `hit(key, windowSec, max)` | Public handlers |
| `retentionJobs` | Expire files, abandon submissions, GC counters, PII scrub (OQ-004) | `runRetention(budgetMs)` | Cron route |
| `webhooksService` | Clerk user sync | `handleClerkEvent(evt)` | Webhook route |

### 3.2 Domain and shared modules (`src/lib`)

| Module | Contents |
| --- | --- |
| `domain/orderStatus.ts` | Status enum, labels, allowed transitions, `canTransition(from, to)` |
| `domain/permissions.ts` | Roles → permissions map; `hasPermission(role, permission)` |
| `domain/orderReference.ts` | Format regex `^XR-[0-9A-HJKMNP-TV-Z]{6}$`, display helpers |
| `domain/slug.ts` | `slugifyStoreName()`, suffix rules, validation regex |
| `domain/files.ts` | Allowed types, extensions, magic numbers, `sanitizeFilename()`, `dedupeNames()` |
| `domain/retention.ts` | `computeExpiry(status, timestamps, config)` |
| `domain/errors.ts` | Error codes and default HTTP statuses (single source for the [error catalogue](../02-system-design/11-validation-and-error-handling.md)) |
| `validation/*.ts` | Zod schemas shared by forms and APIs |
| `constants.ts` | Limits and TTLs from [config](../02-system-design/15-configuration-and-feature-flags.md) |

### 3.3 Infrastructure adapters (`src/server/infra`)

| Adapter | Purpose |
| --- | --- |
| `env.ts` | Zod-validated env; throws at startup on missing or invalid values |
| `supabaseAdmin.ts` | Singleton supabase-js client with the secret key; typed with generated `Database` types |
| `storage.ts` | `createSignedUploadUrl`, `createSignedUrl(s)`, `info`, ranged reads, `remove`: only the bucket and path patterns the design allows |
| `clerk.ts` | `auth()`, `currentUser()`, invitations, webhook verification |
| `logger.ts` | JSON logger with request ID and PII redaction ([audit & logging](../02-system-design/14-audit-logging-and-privacy-controls.md)) |
| `sentry.ts` | Sentry init and `beforeSend` scrubbing |
| `crypto.ts` | Salted hashing of IPs for rate limits and audit |
| `requestContext.ts` | Request ID, client IP extraction, timing |

### 3.4 Browser-only modules (`src/client`)

| Module | Purpose |
| --- | --- |
| `uploadManager.ts` | XHR PUT to signed URLs, per-file progress, concurrency 2, retry with backoff, 409 handling |
| `submissionSession.ts` | Idempotency key and receipt in `sessionStorage` |
| `supabaseBrowser.ts` | supabase-js client with the publishable key and `accessToken: () => clerk.session.getToken()` |
| `liveOrders.ts` | Realtime subscription, reconnect/visibility handling, refetch trigger, polling fallback |
| `zipBuilder.ts` | Fetch signed URLs and stream them into a ZIP with `client-zip`; deduplicated names |
| `soundPlayer.ts` | Chime playback after the user enables it (autoplay unlock) |

## 4. Request pipeline (dashboard API)

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as proxy
  participant H as Route handler
  participant A as authContext
  participant S as Service
  participant DB as Postgres
  B->>P: PATCH /api/dashboard/orders/{id}/status
  P->>P: Clerk session present? else 401
  P->>H: forward
  H->>H: parse body with Zod
  H->>A: getAuthContext()
  A->>DB: select active membership for Clerk user
  A-->>H: ctx with storeId, role
  H->>S: ordersService.transitionStatus(ctx, input)
  S->>S: requireStoreAccess(orders.update_status)
  S->>DB: rpc transition_order_status(order_id, store_id, expected, new, actor)
  DB-->>S: updated row or error code
  S-->>H: result or AppError
  H-->>B: 200 JSON or error envelope
```

Rules every handler follows:

1. **Validate input first** (Zod). Malformed input → `400 VALIDATION_FAILED`.
2. **Authenticate in the service**, not only in the proxy. The proxy is a convenience redirect.
3. **Scope every query** with `store_id = ctx.storeId`. Lookups by ID include the store predicate.
4. **Map errors in one place** (`toHttpResponse(AppError)`). Never return raw database errors.
5. **Log once per request** with the request ID, route, status, duration and redacted context.

## 5. Error model

| Element | Definition |
| --- | --- |
| `AppError` | `{ code, httpStatus, safeMessage, details? }`. Thrown by services; codes come from `domain/errors.ts` |
| Error envelope | `{ "error": { "code": "STATUS_CONFLICT", "message": "…", "details": { … }, "requestId": "…" } }` |
| Unknown errors | Logged with stack and sent to Sentry; client receives `500 INTERNAL` with the request ID only |
| UI mapping | Error code → user-facing copy in the [microcopy deck](../03-design/10-content-and-microcopy.md) |

## 6. Cross-cutting concerns

| Concern | Component | Notes |
| --- | --- | --- |
| Request ID | `requestContext` | Accept `x-request-id` from Vercel, else generate; echoed in responses and logs |
| Logging | `logger` | Redacts phone, names, filenames, signed URLs, tokens |
| Audit | `auditService` | File preview/download, download-all, store status changes, admin actions |
| Rate limiting | `rateLimitService` | Public endpoints; keys use salted IP hash + route + store |
| Feature flags | `env.ts` | `FEATURE_TEAM`, `FEATURE_ADMIN`, `FEATURE_PRINT_PREFERENCES`, `FEATURE_POSTER` |
| Time | `domain/retention.ts`, SQL `now()` | Server-side UTC timestamps; display in the store timezone |
