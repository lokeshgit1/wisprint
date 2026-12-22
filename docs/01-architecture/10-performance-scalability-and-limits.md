# Performance, Scalability and Platform Limits

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §3.3, §7.4, §15 · **Related:** [Container view](03-container-view.md) · [Responsive & device guidelines](../03-design/12-responsive-and-device-guidelines.md) · [Configuration](../02-system-design/15-configuration-and-feature-flags.md)

## 1. Capacity model

The inputs are estimates; replace them with pilot data ([OQ-016](../06-living-docs/open-questions.md)).

| Input | Pilot | Growth scenario (illustrative) |
| --- | --- | --- |
| Active stores | 5 | 100 |
| Orders per store per day (busy day) | 100 | 100 |
| Files per order (avg) | 2.5 | 2.5 |
| Average file size | 1.5 MB | 1.5 MB |
| Downloads per file (preview + download) | 1.5 | 1.5 |

| Derived | Pilot | Growth |
| --- | --- | --- |
| Orders/day | 500 | 10,000 |
| Uploaded bytes/day | ≈ 1.9 GB | ≈ 37 GB |
| Steady-state stored documents (most orders completed the same day; 72 h retention + stragglers up to 7 days) | ≈ 6–10 GB | ≈ 120–200 GB |
| Storage egress/month (downloads) | ≈ 85 GB | ≈ 1.7 TB |
| Peak request rate (lunch/exam rush, 10× avg) | ~1 intent/s | ~15 intents/s |
| `orders` rows/year | ≈ 180 k | ≈ 3.6 M |
| `order_files` rows/year | ≈ 450 k | ≈ 9 M |

**Conclusions**

- The pilot fits comfortably in entry-level paid plans (verify the included storage and egress at Phase 0).
- At the growth scenario, **storage egress** becomes the main cost driver. Postgres row counts stay small for years with the planned indexes.
- Request rates are tiny for serverless. The scarce resources are **upload bandwidth on weak networks** and the **shop's own internet**, not our servers.

## 2. Platform limits that shape the design

All values must be verified at Phase 0 ([tech stack register](../06-living-docs/tech-stack-register.md)); plans change.

| Limit | Value (as understood) | Design response |
| --- | --- | --- |
| Vercel function request/response body | 4.5 MB | No file bytes through functions: direct uploads and signed-URL downloads ([ADR-0004](adr/ADR-0004-direct-to-storage-signed-uploads.md), [ADR-0007](adr/ADR-0007-downloads-preview-and-client-side-zip.md)) |
| Vercel function duration | Plan-dependent; configurable per route | Keep handlers < 10 s; retention job works in time-boxed batches |
| Vercel Cron frequency | Hobby: daily; Pro: down to per-minute | Pro for production ([DEC-032](../06-living-docs/decision-log.md)) |
| Vercel Hobby usage terms | Non-commercial only | Pro for pilot and production |
| Supabase signed upload URL validity | 2 hours | Intent expires at 2 h; abandoned at 3 h |
| Supabase Storage per-file size | Free: 50 MB global cap; paid: configurable | Bucket limit set to 20 MB per file |
| Supabase Free project pausing | Pauses after a period of inactivity | Pro for production |
| Supabase Realtime concurrent connections and message quotas | Plan-dependent | Pilot needs < 20 connections; Broadcast is the scale path |
| Clerk session token lifetime | ~60 s, auto-refreshed by the SDK | Realtime auth refresh spike (P5-T03) |
| Browser autoplay policies | Audio blocked until user interaction | "Enable sound" switch unlocks audio (OQ-028) |
| Mobile browser memory | Low-end Android can kill background tabs | Upload one file at a time on low memory; keep the form state small |

## 3. Performance budgets

### 3.1 Customer pages (`/s/[slug]`, success)

| Budget | Target | How we stay within it |
| --- | --- | --- |
| Largest Contentful Paint (mid-range Android, 4G) | ≤ 2.5 s | Server-rendered store header; no Clerk; minimal client JS |
| JavaScript shipped (gzipped) | ≤ 150 KB on `/s/[slug]` | Only the upload island is a client component; no heavy libraries; no PDF.js on public pages |
| Time to First Byte (from India) | ≤ 600 ms | Functions in `bom1`; store lookup cached ≤ 60 s |
| Cumulative Layout Shift | < 0.1 | Fixed-size logo slot; reserved space for the file list |
| Interaction to Next Paint | < 200 ms | No main-thread work during upload (XHR progress events only) |
| Fonts | System font stack; Indic fallbacks via the OS | No web-font download on customer pages |

### 3.2 Dashboard and APIs (server-side p95, staging measurements)

| Operation | p95 target |
| --- | --- |
| `GET /api/dashboard/orders` (25 rows) | ≤ 500 ms |
| `GET /api/dashboard/orders/{id}` | ≤ 500 ms |
| Signed URL issuance (preview/download) | ≤ 300 ms |
| `POST …/submissions` (intent, up to 10 files) | ≤ 800 ms |
| `POST …/finalize` (10 files: info + 2 range reads each, in parallel) | ≤ 3 s |
| `PATCH …/status` | ≤ 400 ms |
| Realtime signal → list refetched and rendered | ≤ 2 s after the event |

## 4. Efficiency tactics

| Area | Tactic |
| --- | --- |
| Rendering | Server Components by default; client components only for interactivity (upload, live list, dialogs) |
| Data access | Composite indexes `(store_id, submitted_at desc)` and `(store_id, status, submitted_at desc)` (PRD §10.4); keyset pagination; select only the needed columns |
| Realtime | One channel per open dashboard; filter by `store_id`; refetch only the first page on signal; debounce bursts (500 ms) |
| Uploads | Parallelism of 2; per-file retry; small JSON payloads to the server |
| Finalize | Parallel `info()` + range reads; no full downloads; bounded concurrency (4) |
| Downloads | Browser fetches directly from storage; ZIP built in a stream in the browser |
| Caching | Public store lookup cached ≤ 60 s with tag invalidation; QR PNG cacheable per store (immutable slug) with `private, max-age=86400` |
| Bundle | Route-level code splitting; dynamic import for the ZIP builder and the preview modal |

## 5. Scale path (when, then what)

| Trigger (measured) | Change | Notes |
| --- | --- | --- |
| > ~200 concurrent dashboards, or realtime quota warnings | Move from Postgres Changes to **Realtime Broadcast** with private channels (DB trigger broadcasts `order_created` to `store:{id}` topics with RLS on `realtime.messages`) | Backlog BL-030 |
| Rate-limit table hot (> 50 writes/s) or latency > 50 ms | Edge rate limiting (Vercel Firewall rules) or a managed Redis | Revisit ADR-0009 |
| Finalize p95 > 3 s or new per-file processing (page count, malware scan, HEIC conversion) | Introduce an async **verification queue/worker** (e.g. Supabase Edge Function + queue); orders gain a `PROCESSING` pre-state | Backlog BL-005, BL-014, BL-016 |
| Storage egress cost significant | Per-store retention tuning; previews at reduced size for images | Never public CDN for documents |
| `orders` > ~10 M rows | Partition `orders`/`order_files` by month; archive scrubbed rows | Years away at growth scenario |
| Admin/reporting queries slow down the primary | Read replica or nightly aggregates table | Post-MVP |
| Multiple countries or regions | Region-specific deployments; data residency review | Out of scope |

## 6. Load and resilience testing

| Test | When | Method | Pass criteria |
| --- | --- | --- | --- |
| Submission burst | Phase 5 (P5-T13) | Script: 30 intents + finalizes over 60 s against staging (2 stores) | No 5xx; all orders visible; p95 within §3.2 |
| Slow network | Phase 5 (TC-DEV-05) | Chrome DevTools "Slow 4G"/"3G" on a real Android device | Progress visible; retries recover; no duplicate orders |
| Dashboard reconnect | Phase 5 (TC-INT-11, TC-EDGE-12) | Toggle network offline for 2 min while submitting orders | All orders appear on reconnect within 35 s |
| Retention batch | Phase 5 (TC-INT-12) | Seed 2,000 expired files on staging | Job completes across runs without timeouts; no file missed |
