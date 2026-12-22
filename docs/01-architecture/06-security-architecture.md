# Security Architecture

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §11, §12, §13, §16, §19 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §27 · **Related:** [Multi-tenancy & access control](05-multi-tenancy-and-access-control.md) · [Rate limiting & abuse](../02-system-design/13-rate-limiting-and-abuse.md) · [Audit & privacy controls](../02-system-design/14-audit-logging-and-privacy-controls.md) · [Incident runbook](../06-living-docs/runbooks/incident-response.md)

> PRD §13: *"Security and privacy are launch requirements, not optional enhancements."*

## 1. Security objectives

1. **Confidentiality of customer documents.** Only members of the receiving store can read them. They are reachable only through short-lived links and are deleted on schedule.
2. **Tenant isolation.** No cross-store access through URLs, payloads, realtime or storage.
3. **Integrity of routing and status.** An order always reaches the store whose QR was scanned. Status history is complete and attributable.
4. **Abuse resistance.** Anonymous endpoints cannot be used to flood stores, exhaust storage or enumerate data.
5. **Minimal data exposure.** No PII or document content in logs, object keys, URLs or error messages.

## 2. Assets

| Asset | Classification | Where it lives |
| --- | --- | --- |
| Customer documents | **Restricted** (may contain identity, academic, financial data) | Storage `customer-documents` |
| Customer name, phone, instructions | **Confidential – PII** | `orders`, `submissions` (transient) |
| Store profile (name, address, phone) | Public | `stores` |
| Store membership and staff emails | Confidential | `store_members`, Clerk |
| Audit events, job runs | Confidential – internal | Postgres |
| Secrets (Supabase secret key, Clerk secret, webhook secret, cron secret, Sentry DSN, IP-hash salt) | **Restricted** | Vercel env vars per environment |
| Production domain + DNS | Critical availability asset (printed QRs depend on it) | Registrar |

## 3. Threat actors

| Actor | Motivation | Capability |
| --- | --- | --- |
| Internet bots | Spam, storage abuse, scraping | Scripted HTTP, many IPs |
| Malicious customer | Upload malware or offensive content; disrupt a shop; snoop on others' orders | Browser dev tools, request replay |
| Curious or malicious operator of another store | See a competitor's or customer's documents | Valid Clerk account + membership elsewhere |
| Compromised staff account | Exfiltrate documents | Valid session for one store |
| Insider / platform admin | Misuse of elevated access | Console access, admin UI |
| Shop-floor bystander | Read the screen; use an unlocked shop PC | Physical access |

## 4. Threat model (STRIDE per trust boundary)

Trust boundaries TB-1…TB-6 are defined in the [system context](02-system-context.md#6-trust-boundaries).

| # | Threat | STRIDE | Boundary | Mitigation | Verified by |
| --- | --- | --- | --- | --- | --- |
| T-01 | Customer edits form/network data to submit into another store | Tampering | TB-1 | Store resolved from slug on the server; no `store_id` accepted; intent stores the resolved `store_id`; finalize uses only server data | TC-ISO-06 |
| T-02 | Operator of Store A requests Store B's order by ID | Info disclosure | TB-2 | Tenant-scoped queries; 404 on foreign IDs | TC-ISO-02, TC-EDGE-13 |
| T-03 | Operator obtains a Store B file through a guessed file ID | Info disclosure | TB-2, TB-3 | File lookup requires `file_id` + `order_id` + `store_id`; signed URLs only after the check; UUIDs not guessable | TC-ISO-03, TC-ISO-11 |
| T-04 | Signed URL is forwarded or leaked | Info disclosure | TB-3 | TTL 60 s (download) / 300 s (preview); URLs never logged; no-store responses; `Referrer-Policy` set | TC-INT-08 |
| T-05 | Anonymous user reads tables using the publishable key | Info disclosure | TB-4 | RLS on all tables; no grants or policies for `anon`; `EXECUTE` revoked on functions | TC-ISO-07 |
| T-06 | Member subscribes to another store's realtime feed | Info disclosure | TB-4 | RLS policy evaluated per change for the subscriber's JWT | TC-ISO-08 |
| T-07 | Upload of executable/HTML disguised as PDF | Tampering, EoP on shop PC | TB-3 | Bucket MIME allow-list; magic-byte verification at finalize; rejected objects deleted; files served with their verified content type | TC-INT-05, TC-UNIT-10 |
| T-08 | Malicious but valid PDF (exploit or phishing link) harms the shop PC | EoP | Outside system | Encourage preview in the browser's sandboxed viewer; operator guidance; malware scanning before wider rollout (OQ-021) | Pilot checklist; risk R-016 |
| T-09 | Flood of submissions exhausts storage or annoys a store | DoS | TB-1 | Per-IP and per-store rate limits; file/count/size limits enforced by server **and** bucket; intent expiry; abandoned-object cleanup; store can cancel; admin can suspend | TC-INT-14 |
| T-10 | Enumeration of stores or orders | Info disclosure | TB-1 | Slugs carry a random suffix; no public order lookup; success receipt held only in the browser session; uniform 404s; rate limits | TC-EDGE-01, TC-ISO-05 |
| T-11 | Replay of an intent/finalize request to create duplicates | Tampering | TB-1 | Idempotency key unique per store; finalize idempotent; `submissions.status` state machine | TC-INT-06, TC-EDGE-10 |
| T-12 | Overwrite another upload by reusing a signed upload token | Tampering | TB-3 | Tokens are path-scoped; `upsert=false`; finalize checks the size recorded at upload against the declared size | TC-INT-05 |
| T-13 | Two operators race on a status change | Tampering (integrity) | TB-2 | Expected-status check + version in a single SQL function; conflict returned | TC-INT-10, TC-EDGE-15 |
| T-14 | Status changes without accountability | Repudiation | TB-2 | `order_events` with actor and timestamp, written in the same transaction | TC-INT-09 |
| T-15 | Admin silently reads documents | Repudiation, info disclosure | TB-2 | No admin document path in the MVP; break-glass procedure with mandatory audit entry | Runbook review |
| T-16 | Stolen or forged webhook / cron call | Spoofing | TB-6 | Clerk webhook signature verification; cron bearer secret (constant-time compare); idempotent handlers | TC-INT-15 |
| T-17 | Secret key shipped to the browser | Info disclosure | TB-5 | `server-only` modules; env validation; build-output scan in CI | CI check P5-T10 |
| T-18 | XSS via customer name, filename or instructions | Tampering | TB-2 | React escaping; never `dangerouslySetInnerHTML`; filenames sanitised; CSP | Code review checklist |
| T-19 | CSRF on dashboard mutations | Spoofing | TB-2 | Server actions' built-in origin check; route handlers require JSON + same-origin `Origin` header; Clerk cookies are `SameSite=Lax` | TC-INT-09 (negative case) |
| T-20 | Unlocked shop PC used by someone else | Spoofing | Physical | Session lifetime configured in Clerk; explicit sign-out in settings; guidance in the operator cheat sheet | Pilot training |
| T-21 | Logs or Sentry capture PII | Info disclosure | All | Redaction in logger and Sentry `beforeSend`; no request bodies logged | TC-UNIT-13 |
| T-22 | Domain lapses or is hijacked, so printed QRs point to an attacker | Spoofing | DNS | Auto-renew, registrar lock, 2FA on registrar and DNS, expiry alerts | [Third-party register](../06-living-docs/third-party-services-and-accounts.md) |
| T-23 | Path traversal through filenames in ZIP or storage | Tampering | TB-3 | Server-generated object keys; ZIP entry names sanitised and deduplicated | TC-UNIT-07, TC-UNIT-08 |

## 5. Security requirements and controls

The requirement statements are canonical in the [traceability matrix](../04-plan/02-requirements-traceability-matrix.md). This table shows where each one is implemented.

| ID | Requirement (short) | Implemented in |
| --- | --- | --- |
| SEC-01 | Validate the Clerk session on every protected operation | `authContext.getAuthContext()`; proxy as a first gate |
| SEC-02 | Resolve membership before touching store data; never trust a client `store_id` | `authContext`, tenant-scoped repositories, SQL functions with `p_store_id` |
| SEC-03 | Route public submissions only via server-side slug resolution | `submissionsService.createIntent()` |
| SEC-04 | Private bucket; no public document URLs | Bucket config migration; storage adapter |
| SEC-05 | Short-lived signed URLs, only after authorisation | `filesService` |
| SEC-06 | Secret keys never in client bundles | `server-only`, env module, CI scan |
| SEC-07 | RLS on all tables; anon denied; policies tested | RLS migration; TC-ISO-07/08 |
| SEC-08 | Rate-limit public endpoints | `rateLimitService` + `rate_limit_hit()` |
| SEC-09 | Validate actual file content; reject unsupported/executable files | Bucket allow-list + finalize magic bytes |
| SEC-10 | No anonymous enumeration of stores or orders | Slug suffix, no lookup API, rate limits |
| SEC-11 | Unauthorised access returns not-found without leaking data | Error mapping rule P-13 |
| SEC-12 | Security headers (HSTS, CSP, frame, referrer, nosniff) | `next.config` headers + proxy nonce |
| SEC-13 | Secrets per environment, never committed, rotated when exposed | [Secrets register](../06-living-docs/environments-and-secrets-register.md), [rotation runbook](../06-living-docs/runbooks/secret-rotation.md) |
| SEC-14 | Admin access separate from store permissions, and logged | `requirePlatformAdmin()`, `audit_events` |
| SEC-15 | Safe download/ZIP names; no path traversal | `domain/files.ts` sanitise + dedupe |

## 6. HTTP security headers

Headers are applied to all routes unless noted. The CSP starts in **Report-Only** mode on staging and is enforced before the pilot (task P5-T10).

| Header | Value (production) |
| --- | --- |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` (add `preload` only once the domain is final) |
| `Content-Security-Policy` | `default-src 'self'`; `script-src 'self' 'nonce-{n}' 'strict-dynamic' https://<clerk-frontend-api>`; `connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co https://<clerk-frontend-api> https://*.ingest.sentry.io`; `img-src 'self' data: blob: https://<project>.supabase.co https://img.clerk.com`; `frame-src https://<project>.supabase.co https://challenges.cloudflare.com`; `worker-src 'self' blob:`; `style-src 'self' 'unsafe-inline'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Frame-Options` | `DENY` (legacy companion to `frame-ancestors`) |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| `Cache-Control` | `no-store` on every `/api/dashboard/*`, `/api/admin/*` and dashboard page response |

The Clerk and Sentry hostnames are confirmed during provisioning (verify at Phase 0). The Clerk domains needed depend on the instance configuration.

## 7. Secrets and keys

| Secret | Used by | Scope | Rotation |
| --- | --- | --- | --- |
| `SUPABASE_SECRET_KEY` (legacy: service-role key) | Service layer | Server only | On exposure; at least yearly |
| `CLERK_SECRET_KEY` | Server SDK | Server only | On exposure |
| `CLERK_WEBHOOK_SIGNING_SECRET` | Webhook route | Server only | On exposure |
| `CRON_SECRET` | Cron route | Server + Vercel Cron | On exposure; every 6 months |
| `IP_HASH_SALT` | Rate limit + audit hashing | Server only | Yearly (counters reset harmlessly) |
| `SENTRY_DSN` / `ERROR_MONITORING_DSN` | Client + server | Public by nature (DSNs are not secrets), but rate-limited at Sentry | On abuse |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser realtime | Public (safe only because of RLS) | On suspicion |

The rules come from PRD §19, and the procedures are in the [secret rotation runbook](../06-living-docs/runbooks/secret-rotation.md):

- Never commit `.env*` files.
- Never prefix a secret with `NEXT_PUBLIC_`.
- Keep staging and production projects separate.
- Rotate on exposure.

## 8. File-content risks

| Risk | Control in MVP | Later |
| --- | --- | --- |
| Wrong type disguised by extension | Magic bytes + bucket MIME allow-list | — |
| Corrupt/truncated PDF | PDF trailer check (`%%EOF` within the last 1 KB); customer told which file failed | Full parse/page count (BL-005) |
| Encrypted/password PDF | Accepted (cannot be checked cheaply); the operator may cancel with reason "Files unreadable" | Detect on upload |
| Malicious valid PDF | Open in the browser's built-in viewer (sandboxed) rather than desktop readers; keep shop OS/browser updated (operator cheat sheet) | Malware scanning (BL-014) |
| Offensive content | Store cancels the order; admin can suspend abusive patterns; rate limits | Reporting flow |

## 9. Privacy-preserving defaults

- **Logs**: no request bodies; phone masked as `+91******3210`; filenames and names never logged; signed URLs and tokens never logged.
- **Object keys** contain only UUIDs ([DEC-018](../06-living-docs/decision-log.md)).
- **Error messages** to anonymous users never echo internal state.
- **Analytics**: operational counts only; no third-party trackers on customer pages.

Details are in [audit, logging & privacy controls](../02-system-design/14-audit-logging-and-privacy-controls.md) and the [privacy record](../06-living-docs/privacy-and-data-protection-record.md).

## 10. Security verification and review cadence

| When | Activity |
| --- | --- |
| Every PR | Security checklist in the [development workflow](../06-living-docs/development-workflow.md); tenant-isolation suite must pass |
| Phase 5 | Full review: headers/CSP, RLS tests, secret scan, rate-limit tests, dependency audit (`pnpm audit`), manual cross-tenant probing |
| Before pilot (P7-T01) | Production readiness review including this document's control list |
| Monthly during pilot | Review audit events for unusual download volumes; review rate-limit hits; dependency updates |
| On incident | [Incident response runbook](../06-living-docs/runbooks/incident-response.md); postmortem |
