# Rate Limiting and Abuse Handling

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §9.2, §13.3, §13.5, §16 · **Related:** [ADR-0009](../01-architecture/adr/ADR-0009-postgres-rate-limiting-without-redis.md) · [Functions §6.1](03-database-functions-and-rls.md#61-rate_limit_hit-fixed-window) · [Security architecture](../01-architecture/06-security-architecture.md) · [Store support runbook](../06-living-docs/runbooks/store-support-and-suspension.md)

## 1. Goals

| Goal | Requirement |
| --- | --- |
| Public endpoints cannot be flooded cheaply | SEC-08 |
| Stores and orders cannot be enumerated | SEC-10 |
| Abuse is visible to the platform owner | OBS-04, ADM-05 |
| A busy counter behind one college Wi-Fi IP is not blocked | R-024, OQ-020 |

## 2. Limits

Proposed defaults, configurable by environment variable ([configuration](15-configuration-and-feature-flags.md#4-environment-variables)):

| Scope | Key | Window | Max | Counts | Where |
| --- | --- | --- | --- | --- | --- |
| Store lookup | `lookup:ip:{ipHash}` | 60 s | 60 | Every API lookup and every **unknown-slug** page render | `GET /api/public/stores/{slug}`, `/s/[slug]` (not-found path) |
| Intent per IP | `intent:ip:{ipHash}` | 600 s | 10 | **New** submissions only (replays of an existing key are free) | `POST …/submissions` |
| Intent per store | `intent:store:{storeId}` | 3600 s | 300 | New submissions only | `POST …/submissions` |
| Finalize per IP | `finalize:ip:{ipHash}` | 600 s | 20 | Every call | `POST …/finalize` |
| Invitations (P1) | `invite:store:{storeId}` | 86400 s | 20 | Every invite | `POST /api/dashboard/team/invitations` |
| Admin lookup (P1) | `admin_lookup:user:{userId}` | 3600 s | 60 | Every lookup | `GET /api/admin/orders/lookup` |

Sign-in and sign-up limits are Clerk's (built in).

**Why replays are free.** A retry with the same idempotency key creates no new work, and a valid key is unguessable. Counting replays would punish customers on flaky networks: a retry is exactly what they are supposed to do.

## 3. Algorithm

```mermaid
flowchart TD
  A["Public request"] --> B["Derive ipHash"]
  B --> C{"Intent with a known key for this store?"}
  C -- yes --> R["Replay - no counting"]
  C -- no --> D["rate_limit_hit per scope key"]
  D --> E{"Call failed?"}
  E -- yes --> F["Fail open - log warning, continue"]
  E -- no --> G{"allowed?"}
  G -- yes --> H["Continue to the service"]
  G -- no --> I{"count = max + 1?"}
  I -- yes --> J["Audit rate_limit.exceeded with scope and ipHash"]
  I -- no --> K["No audit"]
  J --> L["429 RATE_LIMITED with Retry-After"]
  K --> L
```

| Rule | Detail |
| --- | --- |
| Window | Fixed, aligned to the epoch (`floor(now / window)`). Bursts up to 2× at a window edge are acceptable |
| Multiple scopes | Checked in order IP → store. The first denial wins. A denied request still increments the scopes already checked (simple and conservative) |
| Fail-open | If `rate_limit_hit` errors (database hiccup), the request proceeds and a `warn` log is written. Hard limits (size, count, type) still apply (ADR-0009) |
| Response | `429` + `Retry-After: <seconds>` + envelope `RATE_LIMITED` with `details.retryAfterSeconds`. The customer UI shows a countdown |
| Abuse signal | A key that reaches 5× its max within an hour triggers a Sentry warning `rate_limit.abuse` with the scope and ipHash (AL-05) |

Code: `src/server/services/rateLimitService.ts` (`hit(scope, subject)`). Tests: TC-UNIT-14 (keys, hashing) and TC-INT-14 (429 and `Retry-After`; replay exemption).

## 4. Client IP and hashing

| Step | Rule |
| --- | --- |
| Source | On Vercel, the first address in `x-forwarded-for`; Vercel sets this header and overwrites client-supplied values. Locally: `127.0.0.1` |
| IPv6 | Reduced to its /64 prefix before hashing. One device can rotate addresses within a /64 |
| Hash | `sha256(IP_HASH_SALT + ":" + ip)` → first 16 hex characters |
| Storage | Only the hash is stored (in counters and audit). The raw IP is never logged or stored (PRIV-04) |
| Salt rotation | Rotating `IP_HASH_SALT` resets the continuity of counters and audit correlation. Acceptable; noted in the [secret rotation runbook](../06-living-docs/runbooks/secret-rotation.md) |

## 5. Shared-IP counters (R-024)

Many students on a college network can share one public IP. With the defaults, a single IP may create 10 new submissions per 10 minutes. During the pilot:

- the weekly review counts `rate_limit.exceeded` audit events by scope and store
- if any legitimate shop hits the per-IP intent limit, raise `RATE_LIMIT_INTENT_PER_IP` (for example to 30) the same day, as an environment change with no deploy of code, and record it in the decision log under OQ-020
- the per-store cap (300/h) still bounds the total damage per shop

## 6. Enumeration resistance (SEC-10)

| Surface | Protection |
| --- | --- |
| Store slugs | 4-character random suffix (about 1 million combinations per name); exact match only; 404 for unknown slugs; lookup rate limit |
| Orders | No public order lookup exists (status lookup is BL-001). Order numbers grant nothing |
| Submissions | Finalize needs `submissionId` **and** the idempotency key; mismatches return 404 |
| Dashboard IDs | UUIDs; foreign IDs return the same 404 as unknown ones |
| Errors | The same messages for "doesn't exist" and "not yours"; no timing-sensitive comparisons on public paths |

## 7. Abuse signals and responses

| Signal | Detection | First response | Escalation |
| --- | --- | --- | --- |
| Floods from one IP | `rate_limit.exceeded` audit; AL-05 warning | None needed (already limited) | Vercel Firewall rule blocking the IP or range |
| Spam orders to one store | Store reports; per-store cap hit; many orders cancelled with "Other" | Store cancels them; admin reviews the audit | Lower the per-store cap; enable a CAPTCHA (BL-015) |
| Disguised files (renamed executables) | `FILE_CONTENT_MISMATCH` at finalize (logged with ipHash) | Rejected automatically | Repeated → firewall block |
| Cross-tenant probing | A 404 on a dashboard order/file ID that exists in **another** store → `security.cross_tenant_attempt` audit + warn log | Review the account | Disable the membership; contact the store |
| Fake stores (phishing a real shop's name) | Admin store list review (ADM-02); reports | Suspend (ADM-03) | Block the Clerk user |
| Inappropriate content | Store reports to support (R-007) | Store cancels; files expire in 24 h | Suspend the store if it is the source; legal guidance per the [incident runbook](../06-living-docs/runbooks/incident-response.md) |

Admin review tools (P1) are in the [admin screens](../03-design/08-screens-platform-admin.md). Without Phase 6, the same reviews run as SQL from the [support runbook](../06-living-docs/runbooks/store-support-and-suspension.md).

## 8. Not in the MVP

| Item | When to add |
| --- | --- |
| CAPTCHA / Cloudflare Turnstile (BL-015) | Measured bot abuse on submissions |
| Malware scanning (BL-014) | Before wider rollout beyond the pilot (R-016) |
| Redis / sliding windows | The counter table becomes a hotspot (> 50 writes/s sustained) |
| Per-store configurable limits | A store's legitimate volume exceeds 300 new orders per hour |
