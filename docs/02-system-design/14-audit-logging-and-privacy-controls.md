# Audit, Logging and Privacy Controls

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §13.2, §13.4, §15 (Observability), §17 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §16, §20 · **Related:** [ADR-0013](../01-architecture/adr/ADR-0013-observability-sentry-structured-logs.md) · [Observability](../01-architecture/09-observability.md) · [Privacy record](../06-living-docs/privacy-and-data-protection-record.md)

## 1. Three records, three purposes

| Record | Stored in | Answers | Contains PII? | Retention |
| --- | --- | --- | --- | --- |
| **Audit events** | `audit_events` table | *Who accessed or changed what, and when?* (accountability) | No: IDs and hashes only | 1 year (proposed, OQ-005) |
| **Structured logs** | Vercel runtime logs (optional drain later) | *What happened in this request?* (debugging) | No: redacted | Vercel plan retention (verify at Phase 0) |
| **Error events** | Sentry | *What broke, and where?* (alerting) | No: scrubbed | Sentry plan retention (verify at Phase 0) |

Order history (`order_events`) is a fourth, **product-facing** record shown to store staff (ORD-11). It is not an audit log ([order lifecycle](06-order-lifecycle-state-machine.md#5-events-history)).

## 2. Audit event catalogue

Written by `auditService.record()` or inside SQL functions. `actor_type` ∈ customer, staff, admin, system.

| Action | Actor | Columns used | `metadata` | Requirement |
| --- | --- | --- | --- | --- |
| `store.created` | staff | store | `{ slug }` | AUTH-04 |
| `store.profile_updated` | staff | store | `{ fields: ["name","phone"] }` (names only, never values) | STORE-03 |
| `store.availability_changed` | staff | store | `{ from, to }` | STORE-05 |
| `store.logo_updated` (P1) | staff | store | `{}` | STORE-03 |
| `qr.downloaded` | staff | store | `{ size }` | QR-04, OBS-06 |
| `qr.poster_viewed` (P1) | staff | store | `{ size: "a4" \| "a5" }` | QR-05, OBS-06 |
| `file.preview` | staff | store, order, file | `{}` | SEC-05, PRIV-05 |
| `file.download` | staff | store, order, file | `{}` | SEC-05, PRIV-05 |
| `order.download_all` | staff | store, order | `{ fileCount, skipped }` | SEC-05, PRIV-05 |
| `submission.rejected` | customer | store | `{ code, fileCount }` + `ip_hash` | OBS-04, ADM-05 |
| `rate_limit.exceeded` | customer / staff | store (if known) | `{ scope }` + `ip_hash` | SEC-08, OBS-04 |
| `security.cross_tenant_attempt` | staff | store (the actor's) | `{ resource: "order" \| "file", route }` | SEC-02, OBS-04 |
| `member.invited` (P1) | staff | store | `{ invitationId }` | TEAM-01 |
| `invitation.revoked` (P1) | staff | store | `{ invitationId }` | TEAM-01 |
| `member.joined` (P1) | staff | store | `{ invitationId, role }` | TEAM-02 |
| `member.disabled` / `member.enabled` (P1) | staff / system | store | `{ memberId }` | TEAM-03 |
| `admin.store_suspended` / `admin.store_reactivated` (P1) | admin | store | `{ from, reason }` | ADM-03, ADM-06 |
| `admin.stores_listed`, `admin.store_viewed`, `admin.order_lookup`, `admin.audit_viewed`, `admin.jobs_viewed` (P1) | admin | store/order where relevant | Query parameters minus free text | ADM-06 |
| `admin.break_glass_access` | admin | store, order, file | `{ ticket, reason }` | ADM-08 |
| `privacy.deletion_processed` | admin / system | store, order | `{ scope, ticket }` | PRIV-06 |

Rules:

1. **No customer PII in audit rows.** Use IDs (`order_id`, `file_id`) and hashes (`ip_hash`). The order itself holds the PII, which is scrubbed on schedule. The audit trail then stays meaningful without keeping personal data.
2. **Audit writes never block the user action** except for document access. `file.preview`, `file.download` and `order.download_all` are written **before** the signed URL is returned. If the audit insert fails, the access is refused with `503`, so no document access goes unrecorded.
3. Audit rows are never updated. Deletion happens only by the retention purge.
4. Reading audit (P1) is limited to platform admins. A store-facing "access log" is a possible later feature.

## 3. Structured logs

One JSON object per line through `src/server/infra/logger.ts`:

```json
{
  "ts": "2027-01-27T06:16:41.512Z",
  "level": "info",
  "event": "submission.finalized",
  "requestId": "iad1::abcd-1234",
  "route": "POST /api/public/submissions/[submissionId]/finalize",
  "status": 201,
  "durationMs": 842,
  "storeId": "3b1e…",
  "orderId": "a77c…",
  "fileCount": 2,
  "totalBytes": 4313242,
  "ipHash": "3f9a1c0d5e6b7a88",
  "env": "production",
  "release": "1a2b3c4"
}
```

### 3.1 Allowed and forbidden fields

| Allowed | Forbidden (PRIV-04) |
| --- | --- |
| UUIDs (store, order, file, submission), order numbers, Clerk user IDs | Customer name, phone (unless masked as `+91******3210`), instructions, cancel reasons |
| Counts, sizes, durations, status codes, error codes | Filenames (original or sanitised) |
| `ipHash` | Raw IP addresses |
| Route **templates** (`/api/dashboard/orders/[orderId]`) | Full URLs with query strings; signed URLs; tokens; cookies; `Authorization` headers |
| Sub-job stats | Request or response bodies |
| Staff role | Staff emails |

### 3.2 Redaction

- **Typed context.** `logger.info(event, ctx: LogContext)`. `LogContext` is a TypeScript type with only the allowed keys, so most mistakes fail to compile.
- **Defensive scrubbing.** Every string value passes through `redact()`, which masks:
  - digit runs of 10+ that look like Indian phones → masked form
  - email addresses → `[email]`
  - URL query parameters named `token`, `sig`, `signature`, `X-Amz-*` → `[redacted]`
  - JWT-like strings (`eyJ…`) → `[jwt]`
- **Errors.** `err.message` is scrubbed. Stack traces are logged only for 5xx.
- **Tests:** TC-UNIT-13 feeds known PII patterns and asserts none survive.

### 3.3 Event names

| Event | Level | Emitted by |
| --- | --- | --- |
| `http.request` | info (warn for 4xx security codes, error for 5xx) | `withApi()` wrapper, one per request |
| `submission.intent_created` / `submission.intent_replayed` | info | Intent |
| `submission.finalized` | info | Finalize |
| `submission.rejected` | warn | Finalize verification failure |
| `order.status_changed` | info | Status route |
| `file.signed_url_issued` | info | Files service (kind, TTL; never the URL) |
| `rate_limit.exceeded` / `rate_limit.fail_open` | warn | Rate limiter |
| `security.cross_tenant_attempt` | warn | Orders and files services |
| `webhook.clerk_processed` | info | Webhook |
| `job.subjob_finished` | info (warn on partial, error on failure) | Retention job |
| `config.invalid` | error | Startup env validation |

## 4. Sentry configuration

| Setting | Value | Why |
| --- | --- | --- |
| `sendDefaultPii` | `false` | No IPs, cookies or user details by default |
| `beforeSend` | Drop `request.data`, `request.cookies` and `request.query_string`; keep only these headers: `user-agent`, `content-type`, `x-request-id`; run `redact()` on the message and exception values | PRIV-04 |
| `beforeBreadcrumb` | Drop the URLs of XHR/fetch breadcrumbs that target the storage domain (they contain tokens); keep method and status | Signed URLs never leave the browser through Sentry |
| User context | Dashboard: `{ id: clerkUserId }` only. Public pages: none | Pseudonymous |
| Session Replay | **Off** | It would record PII on screen |
| Tracing | `tracesSampleRate = 0.1` in production, 1.0 in staging | Cost |
| Tags | `environment`, `release` (git SHA), `storeId` where known, `route` | Triage |
| Cron monitor | `retention-hourly` (ADR-0010) | AL-04 |

## 5. Privacy controls map

The full data inventory and legal-review checklist live in the [privacy record](../06-living-docs/privacy-and-data-protection-record.md).

| Requirement | Control | Where |
| --- | --- | --- |
| PRIV-01 Notice before submission | Notice above *Send* (wording in the [microcopy deck](../03-design/10-content-and-microcopy.md#6-privacy-and-retention-notices)) with a link to `/privacy`. Required consent checkbox (proposed, OQ-007); the accepted notice version is stored on the order (`privacy_notice_version`) | [Customer screens](../03-design/06-screens-public-and-customer.md) |
| PRIV-02 Minimal data | Only name, phone, files and optional preferences/instructions. No account, no email, no location | Schemas |
| PRIV-03 No marketing use | No marketing fields or exports; stated on `/privacy`; store owners are told in onboarding | Copy, pilot agreement |
| PRIV-04 Logs exclude PII and URLs | §3, §4 | Logger, Sentry |
| PRIV-05 Staff access restricted and audited | Members only; audited document access; admins have no document access by default | [Auth](09-authentication-and-authorization.md), §2 |
| PRIV-06 Deletion and incident process | [Data deletion runbook](../06-living-docs/runbooks/data-deletion-requests.md), [incident runbook](../06-living-docs/runbooks/incident-response.md) | Living docs |
| PRIV-07 Legal review | Checklist in the privacy record; outcome gates the pilot (P7-T05) | Plan |

## 6. Break-glass access (ADM-08)

The platform admin has **no** document access in normal operation. Exceptional access, such as a store asking for help with a specific file, requires all of the following:

- a written request from the store owner
- a ticket reference
- a reason

The procedure in the [support runbook](../06-living-docs/runbooks/store-support-and-suspension.md) uses a one-off script that creates a single 60 s signed URL and writes `admin.break_glass_access` first. There is no UI for this in the MVP.

## 7. Tests

| Test | Covers |
| --- | --- |
| TC-UNIT-13 | Redaction of phones, emails, tokens, JWTs, filenames in messages |
| TC-INT-08 | Preview, download and download-all write audit rows **before** URLs are returned; an audit failure blocks access |
| TC-ISO-03 | Cross-store file access writes `security.cross_tenant_attempt` and returns 404 |
| P5-T10 | CI scan: no secret values in client bundles; no `console.log` of request bodies (lint rule) |
