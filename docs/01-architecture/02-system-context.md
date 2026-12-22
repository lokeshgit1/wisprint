# System Context (C4 Level 1)

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §4, §9, §19 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §3 · **Related:** [Architecture overview](01-architecture-overview.md) · [Container view](03-container-view.md) · [Security architecture](06-security-architecture.md)

## 1. Context diagram

```mermaid
flowchart TB
  CU["Customer - guest on a phone browser"]
  OW["Store owner - Clerk account"]
  OP["Store operator - Clerk account, P1"]
  AD["Platform admin - Clerk account + admin list"]
  subgraph SYS["QR Xerox platform"]
    QX["QR Xerox web application and data"]
  end
  CLERK["Clerk - identity, sessions, invitation emails"]
  VERCEL["Vercel - hosting, edge network, cron"]
  SUPA["Supabase - Postgres, Storage, Realtime"]
  SENTRY["Sentry - error monitoring"]
  UPTIME["Uptime monitor"]
  DNS["Domain registrar and DNS"]
  PC["Shop PC, browser print dialog, printer - outside the system"]
  QRP["Printed QR poster at the shop counter"]
  CU -->|scans| QRP
  QRP -->|encodes public store URL| QX
  CU -->|uploads documents| QX
  OW -->|sets up store, downloads QR, processes orders| QX
  OP -->|processes orders| QX
  AD -->|suspends stores, support lookups| QX
  QX -->|authenticates staff via| CLERK
  QX -->|runs on| VERCEL
  QX -->|stores data and files in| SUPA
  QX -->|reports errors to| SENTRY
  UPTIME -->|probes health endpoint| QX
  DNS -->|resolves domain to| VERCEL
  OP -->|prints downloaded files on| PC
  OW -->|prints downloaded files on| PC
```

## 2. Actors

| Actor | Goal | How they reach the system | Identity | Can access |
| --- | --- | --- | --- | --- |
| **Customer** | Send documents to *this* shop in under a minute | Scans the QR → `/s/{slug}` in a phone browser | None (guest). Gives name + phone per order | Public store info for that slug; their own submission flow and success receipt |
| **Store owner** | Register the shop, get the QR, receive and process orders | Desktop or phone browser → `/dashboard` | Clerk account + `store_members` role `owner` | Everything belonging to their store |
| **Store operator** (P1) | Process incoming orders | Shop PC browser → `/dashboard` | Clerk account + role `operator` | Orders and files of their store; status updates; read-only QR |
| **Platform admin** | Keep the platform healthy and safe | Browser → `/admin` (P1) or runbook procedures | Clerk account + row in `platform_admins` | Store list and status, order **metadata** lookup, audit log. **No** default document access |

## 3. External systems

| System | Role | Data exchanged | Failure impact | Mitigation |
| --- | --- | --- | --- | --- |
| **Clerk** | Sign-up, sign-in, session tokens, staff invitation emails (P1), user webhooks | Clerk user ID, email, display name, session JWT | Staff cannot sign in. **Customers unaffected** (no Clerk on public pages) | Long-lived sessions survive short outages; status page watch; [incident runbook](../06-living-docs/runbooks/incident-response.md) |
| **Supabase PostgreSQL** | System of record | All business data | Whole system down | Managed backups; health check alert; incident runbook |
| **Supabase Storage** | Private document storage, public logo storage | Document bytes, logos | Uploads and downloads fail | Clear retry UI; no order is created without verified files |
| **Supabase Realtime** | Push "orders changed" signals to dashboards | Change events (signal only) | Dashboard not live | 30 s polling fallback; refetch on reconnect ([ADR-0006](adr/ADR-0006-realtime-signal-and-refetch.md)) |
| **Vercel** | Hosting, TLS, edge, serverless functions, cron | HTTP traffic | Whole system down | Status monitoring; incident runbook |
| **Sentry** | Error aggregation and alerting | Error events with **redacted** context | Lose visibility only | Logs remain in Vercel |
| **Uptime monitor** | External availability probe | `GET /api/health` | Lose alerting only | Sentry alerts as a second signal |
| **Domain registrar / DNS** | Production domain that every printed QR encodes | DNS records | QR codes stop working | Auto-renew, registrar lock, 2FA ([DEC-025](../06-living-docs/decision-log.md)) |

## 4. Systems explicitly outside the boundary

| System | Why outside | Future |
| --- | --- | --- |
| Shop printers and print drivers | Browsers cannot reliably drive local printers (PRD §12.4) | Windows print agent, Release 4 ([post-MVP roadmap](../04-plan/13-post-mvp-roadmap.md)) |
| Payment gateways | No payments in MVP (DEC-011) | Release 3 |
| WhatsApp / SMS / email to customers | Must not be a dependency for submission (PRD §14) | Release 2 |
| Customer identity provider | Customers are guests (DEC-004) | Not planned |
| Malware scanning service | Considered before wider rollout (OQ-021) | Backlog BL-014 |

## 5. Key interactions

| # | From → To | Purpose | Channel / auth | Sensitive data |
| --- | --- | --- | --- | --- |
| I-1 | Customer → App | Load store page; create intent; finalize | HTTPS; anonymous; rate-limited | Name, phone (request body) |
| I-2 | Customer → Storage | Upload file bytes | HTTPS PUT to a **signed upload URL**: write-only, single path, 2 h validity | Document bytes |
| I-3 | Staff → App | Dashboard pages and APIs | HTTPS + Clerk session cookie; server verifies every request | Order metadata, PII |
| I-4 | Staff → Storage | Preview / download | HTTPS GET to a **signed read URL** (300 s preview / 60 s download), issued after authorisation | Document bytes |
| I-5 | Staff → Realtime | Live order signals | WebSocket; Clerk session token accepted by Supabase third-party auth; RLS filters rows | Order row (used only as a signal) |
| I-6 | App → Supabase | Queries, SQL functions, storage operations | HTTPS with **server-only secret key** | All |
| I-7 | Clerk → App | `user.updated`, `user.deleted` webhooks | HTTPS POST; signature verified | User ID, email |
| I-8 | Vercel Cron → App | Trigger retention and housekeeping | HTTPS GET with `Authorization: Bearer <CRON_SECRET>` | None |
| I-9 | App → Sentry | Error events | HTTPS; DSN | Redacted context only |

## 6. Trust boundaries

| ID | Boundary | Crossing | Main controls |
| --- | --- | --- | --- |
| TB-1 | Internet → App (public) | Anonymous requests to public pages and APIs | Input validation (Zod), rate limiting, slug-only store resolution, minimal responses |
| TB-2 | Internet → App (dashboard/admin) | Authenticated staff requests | Clerk session verification, membership resolution, permission checks, 404-on-foreign-resource |
| TB-3 | Browser → Storage | Direct upload/download | Path-scoped signed URLs, short TTLs, private bucket, bucket MIME/size limits, magic-byte verification at finalize |
| TB-4 | Browser → Realtime | Live signals | Clerk JWT + RLS policy restricted to active members; payload never trusted |
| TB-5 | App → Supabase | Privileged access | Secret key only in server env; `server-only` imports; never logged |
| TB-6 | Third party → App | Webhooks, cron | Signature verification (Clerk), bearer secret (cron), idempotent handlers |

The threats at each boundary and how they are mitigated are in the [security architecture](06-security-architecture.md).
