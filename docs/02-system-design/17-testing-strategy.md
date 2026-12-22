# Testing Strategy and Test Catalogue

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §15, §16, §18 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §28 · **Related:** [ADR-0014](../01-architecture/adr/ADR-0014-testing-stack.md) · [QA plan](../04-plan/08-quality-assurance-plan.md) · [Traceability matrix](../04-plan/02-requirements-traceability-matrix.md) · [MVP definition of done](../05-tracking/mvp-definition-of-done.md)

This document **defines every test ID** (`TC-…`). Trackers, the traceability matrix and the definition of done reference these IDs and never redefine them.

## 1. Test levels

| Level | ID prefix | Tool | Runs against | When | Gate |
| --- | --- | --- | --- | --- | --- |
| Unit | `TC-UNIT` | Vitest (+ Testing Library for components) | Pure modules, fake timers | Every push | Merge |
| Integration | `TC-INT` | Vitest | Local Supabase (CLI, Docker) + seeded data; services and route handlers called with a fake `AuthContext` | Every PR | Merge |
| Database policy | `RLS-T` | pgTAP (`supabase test db`) | Local Supabase | Every PR | Merge |
| Tenant isolation | `TC-ISO` | Vitest + pgTAP + one Playwright check | Local Supabase; preview for the realtime check | Every PR | **Merge (mandatory, PRD §18.3)** |
| End-to-end | `TC-E2E` | Playwright + `@clerk/testing` | Vercel preview (staging services) | Smoke on PRs to `main`; full nightly and before release | Release |
| Device and network | `TC-DEV` | Real devices + Chrome throttling; evidence recorded | Staging | Phase 5 and before go-live | Go-live |
| Edge cases | `TC-EDGE` | Mapped to automated tests where possible, otherwise a manual script | Staging | Phase 5 and before go-live | Go-live |

## 2. Environments and test data

| Item | Detail |
| --- | --- |
| Seed (`supabase/seed.sql`) | Store A `alpha-xerox-test1` (owner `user_A_owner`, operator `user_A_operator`); Store B `bravo-prints-test2` (owner `user_B_owner`); Store C paused; Store D suspended; 30 orders for A across statuses; 5 for B; tiny fixture files uploaded by the integration setup |
| Fixtures (`tests/fixtures`) | `sample.pdf` (2 pages), `large-19mb.pdf`, `corrupt.pdf` (truncated, no `%%EOF`), `renamed.pdf` (PNG bytes with a `.pdf` name), `photo.jpg`, `image.png`, `iphone.heic`, `empty.pdf` (0 B), 10 small images |
| Clerk (E2E) | Development instance; test users with `+clerk_test` email addresses and the fixed test code (via `@clerk/testing`); tokens in CI secrets |
| Time control | Retention tests move `expires_at` and `created_at` into the past with SQL rather than waiting |
| Isolation | Each integration test file truncates and re-seeds the tables it touches inside a transaction or with a fresh schema reset per file (whichever is faster at implementation, P1-T15) |

## 3. Unit tests (`TC-UNIT`)

| ID | Subject | Key cases | Covers | Task |
| --- | --- | --- | --- | --- |
| TC-UNIT-01 | Phone normalisation and validation | Formats in the [phone table](11-validation-and-error-handling.md#3-phone-normalisation); 6–9 start for mobiles; landlines for stores; masking | UP-03, PRIV-04 | P3-T02 |
| TC-UNIT-02 | File validation | 0/1/10/11 files; 0 B; 20 MB ± 1; 50 MB total ± 1; extension/type mismatch; empty browser type; HEIC by extension | UP-05, UP-06, UP-07 | P3-T05 |
| TC-UNIT-03 | Order reference helpers | Regex accepts and rejects; excluded letters I, L, O, U; display formatting | ORD-03 | P3-T10 |
| TC-UNIT-04 | Slug generation | Examples in [onboarding §2](10-store-onboarding-and-qr.md#2-slug-generation-adr-0008-dec-030); Unicode; `&`; length cut at a hyphen; `store` fallback | STORE-04, QR-06 | P2-T01 |
| TC-UNIT-05 | Slug resolution | Case and whitespace normalisation; regex rejection without a DB call; no prefix matching | QR-02, SEC-03 | P2-T04 |
| TC-UNIT-06 | Status transitions | All 16 status pairs; `allowedNext()`; the TypeScript table equals the SQL table (snapshot of `is_allowed_transition` results) | ORD-10 | P4-T10 |
| TC-UNIT-07 | Filename sanitisation | Paths, control and bidi characters, reserved Windows names, long names, extension normalisation, empty names | SEC-15 | P4-T07 |
| TC-UNIT-08 | Name deduplication | Case-insensitive duplicates → `(2)`, `(3)`; stable ordering | SEC-15, ORD-08 | P4-T08 |
| TC-UNIT-09 | Permissions | Owner and operator matrix; admin permissions not reachable via store roles; suspended-store rule | AUTH-06, TEAM-04 | P1-T10 |
| TC-UNIT-10 | Content signatures | PDF/JPEG/PNG magic bytes; `%%EOF` in the last 1 KB; HEIC `ftyp`; renamed files | SEC-09 | P3-T09 |
| TC-UNIT-11 | Retention expiry | `computeExpiry` per status; 7-day cap; 72 h and 24 h terminal rules | RET-01, RET-02, RET-03 | P4-T14 |
| TC-UNIT-12 | Error mapping | Every SQL message → `AppError` → HTTP; unknown → `INTERNAL`; envelope shape; client copy fallback | NFR-06 | P1-T12 |
| TC-UNIT-13 | Log redaction | Phones, emails, tokens, JWTs and signed URLs removed from strings and nested objects | PRIV-04 | P1-T12 |
| TC-UNIT-14 | Rate-limit keys and IP hashing | Key formats; salted hash is stable and 16 hex characters; IPv6 /64 reduction; `x-forwarded-for` parsing | SEC-08 | P5-T08 |
| TC-UNIT-15 | Upload manager | Concurrency 2; retry delays 1/3/9 s; 409 = success; no retry on 400; stall abort; cancel; progress aggregation | UP-08, NFR-04 | P3-T08 |
| TC-UNIT-16 | Live orders logic | 500 ms debounce; single flight with one follow-up; merge by ID; stale-version guard; polling switch on status changes | RT-01, RT-03 | P5-T04 |

**Coverage target:** ≥ 90 % lines for `src/lib/domain` and `src/lib/validation`, measured by Vitest. The rest of the code is not gated; integration tests cover the services.

## 4. Integration tests (`TC-INT`)

| ID | Subject | Assertions | Covers | Task |
| --- | --- | --- | --- | --- |
| TC-INT-01 | Authentication and membership | No session → 401; signed in with no membership → 403 `NO_ACTIVE_MEMBERSHIP`; `xr_active_store` cookie for a foreign store ignored; disabled membership → 403 on the next request; mutation with a foreign `Origin` → 403 | AUTH-01, AUTH-02, AUTH-03, SEC-01, SEC-02 | P1-T09 |
| TC-INT-02 | Store creation | `create_store_with_owner`: store + owner membership + audit in one transaction; second store → `STORE_ALREADY_EXISTS`; forced slug collision retried; slug immutable (trigger) | STORE-01, STORE-02, STORE-04, AUTH-04, QR-06 | P2-T01 |
| TC-INT-03 | Submission intent | Validation errors per field; store from the slug only; signed targets per file under server paths; same-key replay returns the same IDs; different manifest → 409; response has no internal fields | UP-02…UP-07, UP-12, QR-07 | P3-T07 |
| TC-INT-04 | Upload + finalize (2 files) | Real PUTs to local storage; finalize creates the order, 2 file rows and a `submitted` event; reference format; `expires_at` = +7 days; submission PII cleared | ORD-01, ORD-02, ORD-03, UP-04, UP-13 | P3-T10 |
| TC-INT-05 | Finalize rejections | Missing object → `UPLOAD_INCOMPLETE`; size mismatch; renamed file → `FILE_CONTENT_MISMATCH` and the object removed; truncated PDF → `FILE_CORRUPT`; no order created in any case | SEC-09, NFR-05, UP-13 | P3-T09 |
| TC-INT-06 | Idempotency | Finalize twice → same receipt, `replayed`; 5 concurrent finalize calls → exactly one order; intent replay after finalize returns the receipt | UP-12, NFR-05 | P3-T11 |
| TC-INT-07 | Private storage | Anonymous `GET` on object paths fails; `list` with the publishable key returns nothing; signed upload cannot overwrite (`upsert: false` → 409); bucket rejects disallowed MIME and size | SEC-04, UP-07 | P3-T06 |
| TC-INT-08 | Signed URLs after authorisation | Preview, download and download-all write audit rows **before** URLs are returned; TTLs as configured; an audit insert failure blocks access; download `Content-Disposition` carries the sanitised name | ORD-07, ORD-08, ORD-09, SEC-05, PRIV-05 | P4-T07 |
| TC-INT-09 | Status changes | Each allowed transition: status, timestamps, `version + 1`, history event, file expiry update; cancel reason stored and scrubbed later | ORD-10, ORD-11 | P4-T10 |
| TC-INT-10 | Concurrent status change | Two parallel PATCHes with the same `expectedStatus`: one 200, one 409 with `currentStatus` | ORD-10, NFR-05 | P4-T11 |
| TC-INT-11 | Realtime + reconnect | With local Supabase Realtime and a JWT signed for test (third-party auth emulation or a local JWT secret): INSERT/UPDATE received for own store; after a forced disconnect, `SUBSCRIBED` triggers a refetch | RT-01, RT-03, RT-04 | P5-T04 |
| TC-INT-12 | Retention job | 2,000 expired files deleted over runs; two overlapping runs never double-delete; storage failure increments attempts; stuck after 5; `files_purged_at` and the `files_expired` event; cron 401 without the secret | RET-02, RET-04, RET-05 | P5-T09 |
| TC-INT-13 | Abandoned submissions | Pending > 3 h → abandoned; objects removed; PII cleared; finalize after abandonment → `SUBMISSION_EXPIRED`; purge after 7 days | RET-03, NFR-05 | P5-T09 |
| TC-INT-14 | Rate limiting | 11th new intent within 10 min → 429 with `Retry-After`; replays not counted; per-store cap; audit only on the first rejection; fail-open when the RPC errors | SEC-08 | P5-T08 |
| TC-INT-15 | Clerk webhook | Invalid signature → 400; `user.updated` refreshes snapshots; `user.deleted` disables memberships + audit | AUTH-01, TEAM-03 | P1-T14 |
| TC-INT-16 | Paused and suspended stores | Intent and finalize refused (`STORE_PAUSED` / `STORE_UNAVAILABLE`); dashboard still lists orders for the suspended store; owner profile edits refused (`STORE_SUSPENDED`) | STORE-05, UP-01 | P3-T14 |
| TC-INT-17 | Download-all manifest | Unique sanitised names; expired files in `skipped`; all expired → 410; URLs for the same order only | ORD-08, SEC-15 | P4-T08 |
| TC-INT-18 (P1) | Invitations | Create → hash stored; accept with matching verified email → operator; mismatched email → 403; reuse → 410; revoke; expired | TEAM-01, TEAM-02 | P6-T12 |
| TC-INT-19 (P1) | Admin suspend | Admin suspends with a reason → store suspended + audit; reactivate; non-admin → 404 | ADM-03, ADM-06 | P6-T12 |

## 5. Tenant-isolation suite (`TC-ISO`, mandatory)

Folder `tests/isolation/` plus pgTAP `supabase/tests/rls_*.sql`. CI job `isolation` is a **required check** on `main`. Every test is written from Owner A's perspective against Store B's data, unless noted.

| ID | Scenario | Expected | PRD |
| --- | --- | --- | --- |
| TC-ISO-01 | A lists orders (any filter, any cursor) | Only Store A orders; B's never appear | §18.3 "cannot list" |
| TC-ISO-02 | A opens a B order ID (API and page) | 404, identical to an unknown ID; `security.cross_tenant_attempt` audited | §18.3 "cannot open" |
| TC-ISO-03 | A previews, downloads or downloads-all a B file or order | 404; no URL issued; no `file.*` audit for B | §18.3 "cannot download" |
| TC-ISO-04 | A changes a B order's status | 404; B's order unchanged; no event | §18.3 "cannot change status" |
| TC-ISO-05 | Tampering: `storeId` in bodies or queries; B IDs in `seen`; forged cursor; swapped `orderId`/`fileId` | 400 for unknown keys; no effect or 404; never B data | §18.3 "changing URL IDs or payloads" |
| TC-ISO-06 | Public submission to Store A with tampered client state: B's slug in the finalize body, B's paths in the manifest, `storeId` field added, submission ID from a B intent with A's key | Order always lands in the store resolved from the intent's slug; mismatched submission/key → 404; unknown fields → 400 | §18.3 "public submission cannot be redirected" |
| TC-ISO-07 | Publishable (anon) key used directly against PostgREST, RPC and Storage | No table rows, no function execution, no object reads (RLS-T1, T2, T4, T6, T7, T9, T10, T11) | §9.3, SEC-07 |
| TC-ISO-08 | Realtime: B's token subscribes with filter `store_id=eq.{A}` | No events delivered; own-store events still delivered (RLS-T3, T8) | RT-04 |
| TC-ISO-09 (P1) | Operator role and disabled members: operator calls owner-only actions; disabled member calls any API | 403 `FORBIDDEN`; 403 `NO_ACTIVE_MEMBERSHIP`; realtime stops (RLS-T5) | TEAM-03, TEAM-04 |
| TC-ISO-10 (P1) | Non-admin calls `/api/admin/*` or opens `/admin` | 404 | ADM-01 |
| TC-ISO-11 | Within Store A: a file ID of order X with order ID Y | 404 | §12.3 |

TC-ISO-01…08 and TC-ISO-11 are delivered progressively: list/detail in P4-T15, the public one in P3-T14, realtime in P5-T11. They are consolidated and reviewed in **P5-T11**. TC-ISO-09/10 come in **P6-T05/P6-T12**.

## 6. End-to-end scenarios (`TC-E2E`)

Playwright projects: Desktop Chrome, Desktop Edge (`channel: 'msedge'`), Pixel 7 emulation, iPhone 14 emulation.

| ID | Scenario (PRD §18.4 step) | Assertions |
| --- | --- | --- |
| TC-E2E-01 | Owner registers and creates a store (1) | Sign-up with a test email → onboarding → QR page with the welcome checklist |
| TC-E2E-02 | Owner downloads the QR; it opens the right store (2, 3) | PNG downloaded; decoded (jsQR in the test) to `${NEXT_PUBLIC_APP_URL}/s/{slug}`; navigating shows the store name |
| TC-E2E-03 | Customer submits name, phone and two files (4) | Progress shown; success page with an `XR-` reference |
| TC-E2E-04 | Order appears in the correct dashboard (5) | A second browser context with the owner's dashboard shows the order within 5 s, without reload; tab title badge |
| TC-E2E-05 | Operator opens the order and downloads files (6, 7) | Detail shows files and preferences; single download filename; download-all produces `XR-….zip` with 2 entries |
| TC-E2E-06 | Print flow (8) | PDF *Print* opens a new tab with the PDF; image print page calls `window.print` (stubbed). The physical print dialog is verified manually in TC-DEV-04 |
| TC-E2E-07 | Printing → Completed (9, 10) | Status buttons; history entries; list reflects the final state after reload |
| TC-E2E-08 | Second store cannot access (11) | Owner B pastes A's order URL → "not available" page; the download URL gets 404 |
| TC-E2E-09 | Double submit | Double-click and Enter spam → one order in the dashboard |
| TC-E2E-10 | Paused store | Store C page shows the paused message; no form |
| TC-E2E-11 | Unsupported or oversized file | `.docx` and a 21 MB file rejected inline with the right copy; *Send* is blocked until they are removed |

**Accessibility check inside E2E:** `@axe-core/playwright` runs on `/s/[slug]`, success, orders list and order detail. Serious or critical violations fail the run (NFR-07…NFR-09).

## 7. Device and network tests (`TC-DEV`)

Manual. Each run records device, OS, browser version, network, result and screenshots in the [Phase 5 tracker](../05-tracking/phase-5-realtime-and-hardening.md) (P5-T13) and again before go-live (P7-T04).

| ID | Device / condition | Procedure | Pass |
| --- | --- | --- | --- |
| TC-DEV-01 | Android Chrome, mid-range (≤ ₹12k class) phone, 4G | Scan the printed QR → submit 2 PDFs + 1 photo | Success < 60 s for 5 MB; layout fine at 360 px |
| TC-DEV-02 | iPhone Safari (current iOS − 1), including a HEIC photo from the library | Scan → pick photos | Photos arrive as JPEG (iOS conversion), or HEIC is rejected with the clear message; no crash |
| TC-DEV-03 | Windows 10/11 Chrome (counter PC) | Dashboard all day; order flow; download-all | Works; realtime live |
| TC-DEV-04 | Windows Edge + a real printer | Preview, print a PDF and an image | Correct output; preferences visible next to *Print* |
| TC-DEV-05 | Slow network (Chrome "Slow 4G" and "3G" throttling; a real weak signal) | Upload 3 files totalling 15 MB | Progress continues; retries recover; no false success |
| TC-DEV-06 | Large valid PDF (about 19 MB) | Upload on 4G | Succeeds; no timeout |
| TC-DEV-07 | 10 images in one order | Upload | Succeeds; ZIP contains 10 unique names |
| TC-DEV-08 | Corrupt PDF | Upload `corrupt.pdf` | Specific error for that file; others unaffected |
| TC-DEV-09 | Repeated taps on *Send* | Tap 5× quickly | One order |
| TC-DEV-10 | Refresh during upload | Reload mid-upload → re-pick the same files | Interrupted message; upload resumes or restarts; one order |
| TC-DEV-11 | Firefox desktop | Dashboard + one customer submission | Works (secondary browser) |

## 8. Edge-case verification (`TC-EDGE`, PRD §16 in order)

| ID | PRD §16 scenario | Verified by |
| --- | --- | --- |
| TC-EDGE-01 | QR points to an unknown store | TC-UNIT-05; E2E check for the not-found page (no form) |
| TC-EDGE-02 | Store is paused | TC-E2E-10, TC-INT-16 |
| TC-EDGE-03 | Store is suspended | TC-INT-16; manual page check (neutral message) |
| TC-EDGE-04 | Required details blank | Component test of `UploadForm` (inline errors, focus on the first error) |
| TC-EDGE-05 | Invalid phone | TC-UNIT-01; component test |
| TC-EDGE-06 | Unsupported file | TC-E2E-11, TC-UNIT-02, TC-UNIT-10 |
| TC-EDGE-07 | File exceeds the limit | TC-E2E-11, TC-UNIT-02, TC-INT-07 (bucket) |
| TC-EDGE-08 | Network disconnects during upload | TC-UNIT-15; TC-DEV-05 (manual: toggle airplane mode) |
| TC-EDGE-09 | One file fails in a multi-file upload | TC-UNIT-15; manual: block one URL with devtools request blocking |
| TC-EDGE-10 | Double-click submit | TC-E2E-09, TC-INT-06 |
| TC-EDGE-11 | Database insert fails after upload | Integration: finalize with the RPC forced to fail (fault-injection flag in tests) → 503; retry succeeds; objects untouched; abandonment cleans up if never retried (TC-INT-13) |
| TC-EDGE-12 | Store dashboard offline | TC-UNIT-16; manual: Wi-Fi off 2 min → indicator → missed orders appear (P5-T03 spike §7) |
| TC-EDGE-13 | Operator opens another store's order URL | TC-ISO-02, TC-E2E-08 |
| TC-EDGE-14 | File expired | TC-INT-12; manual: expired badge, 410 on download, status buttons still work |
| TC-EDGE-15 | Two staff update status simultaneously | TC-INT-10; manual two-browser check of the conflict toast |
| TC-EDGE-16 | Very large PDF | TC-DEV-06 (valid 19 MB); TC-E2E-11 (21 MB rejected) |

## 9. Non-functional checks

| Check | Tool | Threshold | Task |
| --- | --- | --- | --- |
| Performance of `/s/[slug]` | Lighthouse (mobile, simulated 4G) in CI on preview | LCP ≤ 2.5 s, TBT ≤ 200 ms, JS ≤ 150 KB gzip | P5-T17 |
| Accessibility | axe (E2E) + manual keyboard and screen-reader pass (TalkBack, VoiceOver, NVDA) | No serious/critical issues; [a11y checklist](../03-design/11-accessibility.md) complete | P5-T17 |
| Security headers | `curl -I` script against preview + securityheaders.com | All headers in the [security architecture](../01-architecture/06-security-architecture.md) present | P5-T10 |
| Secret leakage | `scripts/secret-scan.mjs` on `.next/static` | No matches | P5-T10 |
| Dependency audit | `pnpm audit --prod` | No high/critical issues without a documented exception | P5-T10 |
| Backup/restore | Restore the latest backup into a scratch project; row counts match | Done once before the pilot | P5-T16 |
| Burst load | Script: 50 submissions in 5 minutes against staging (k6 or a Node script) | No errors except designed 429s; p95 finalize < 3 s | P5-T13 |

## 10. CI pipeline mapping

| Job | Contents | Trigger | Required |
| --- | --- | --- | --- |
| `static` | Lint, typecheck, Prettier check | Push / PR | ✔ |
| `unit` | TC-UNIT + component tests + coverage | Push / PR | ✔ |
| `db` | `supabase start` → migrations → pgTAP (RLS-T) → generated-types diff | PR | ✔ |
| `integration` | TC-INT (except TC-INT-11 when Realtime emulation is unavailable in CI; it then runs nightly against staging) | PR | ✔ |
| `isolation` | TC-ISO suite | PR | ✔ **mandatory** |
| `build` | `next build` + secret scan + bundle-size report for `/s/[slug]` | PR | ✔ |
| `e2e-smoke` | TC-E2E-01, 03, 04, 08 on the preview deployment | PR to `main` | ✔ for release PRs |
| `e2e-full` | All TC-E2E + axe + Lighthouse | Nightly + before release | Release gate |

## 11. Policies

| Policy | Rule |
| --- | --- |
| Bug → test | Every fixed bug gets a regression test that references `BUG-nnn` in its title ([issues log](../05-tracking/issues-and-bugs-log.md)) |
| Flaky tests | Quarantined only with a linked issue and an owner date; isolation tests may **never** be quarantined |
| Test IDs | New tests get the next free ID in this document, added in the same PR |
| Evidence | Manual results (TC-DEV, manual parts of TC-EDGE) are recorded in the phase tracker with date, device and pass/fail |
| Release regression | Before each production release: `e2e-full` green; the TC-DEV subset 01, 03, 04 on real devices for releases touching upload or printing |
