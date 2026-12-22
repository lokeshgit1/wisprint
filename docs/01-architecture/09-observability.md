# Observability

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §3.2–§3.3, §9.1, §13.5, §15, §17, §19 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §15, §21 · **Related:** [ADR-0013](adr/ADR-0013-observability-sentry-structured-logs.md) · [Audit & logging design](../02-system-design/14-audit-logging-and-privacy-controls.md) · [Incident runbook](../06-living-docs/runbooks/incident-response.md)

## 1. Goals

1. **Know before the store does.** Detect broken submissions, dashboards or cleanup before a shop owner phones.
2. **Measure the pilot.** Every PRD §3.2 success metric can be computed from data we already store.
3. **Debug alone, fast.** One request ID ties together browser error, server log, Sentry event and database rows.
4. **Never observe what we must not.** No document contents, signed URLs or full phone numbers in any telemetry (PRIV-04).

## 2. Signals

| Signal | Tool | Retention | Used for |
| --- | --- | --- | --- |
| Structured server logs | Vercel runtime logs (optional log drain later) | Per Vercel plan (verify at Phase 0) | Request tracing, debugging |
| Errors (server + browser) | **Sentry** | Per Sentry plan | Alerting, triage |
| Cron health | Sentry Cron Monitoring (or a heartbeat monitor) | — | Missed or failed retention runs |
| Availability | External uptime monitor on `GET /api/health` | — | Outage alerting |
| Job results | `job_runs` table | 90 days | Cleanup success/failure, counts |
| Security-relevant actions | `audit_events` table | 1 year (proposed) | Investigations, abuse review |
| Business/pilot metrics | SQL over operational tables (§6) | Lifetime of rows | Weekly pilot review |

## 3. Logging

### 3.1 Log line format (JSON, one line per event)

```json
{
  "ts": "2027-02-10T09:15:02.311Z",
  "level": "info",
  "msg": "request.completed",
  "requestId": "req_8f2c…",
  "route": "POST /api/public/submissions/[submissionId]/finalize",
  "status": 200,
  "durationMs": 412,
  "storeId": "3b1e…",
  "orderId": "a77c…",
  "submissionId": "c0d1…",
  "actor": { "type": "customer", "ipHash": "h_91ac…" },
  "fileCount": 2,
  "totalBytes": 6182220,
  "errorCode": null
}
```

### 3.2 Rules

| Rule | Detail |
| --- | --- |
| One summary line per request | Emitted by the transport wrapper, plus `warn`/`error` lines for exceptional paths |
| Allowed identifiers | UUIDs (store, order, file, submission, member), order reference, request ID, hashed IP |
| **Never logged** | Request/response bodies; customer names; phone numbers (masked form `+91******3210` only when essential); filenames; instructions; signed URLs; tokens; cookies; secret values |
| Levels | `debug` (local only), `info` (normal), `warn` (handled anomalies: rate-limited, validation spikes, conflicts), `error` (unexpected failures, always also sent to Sentry) |
| Correlation | `requestId` comes from the Vercel request header when present, else is generated. It is returned in the `x-request-id` response header and in error envelopes |

Redaction is implemented once in `src/server/infra/logger.ts` and unit-tested (TC-UNIT-13).

## 4. Error monitoring (Sentry)

| Setting | Value |
| --- | --- |
| Projects | One Next.js project; environments `staging`, `production` |
| Coverage | Server (route handlers, server actions, RSC), browser (dashboard + public pages), cron |
| Release tagging | Git commit SHA from Vercel |
| Sampling | 100 % of errors; performance tracing at a low rate (e.g. 10 %) during the pilot |
| PII | `sendDefaultPii: false`; `beforeSend` strips request bodies, cookies, query strings on `/s/*` and `/api/*`, and any value matching phone or signed-URL patterns |
| Source maps | Uploaded at build; not served publicly |
| User context | Staff: Clerk user ID only. Customers: none |

## 5. Health and uptime

| Endpoint | Behaviour |
| --- | --- |
| `GET /api/health` | Runs a trivial database query with a 2 s timeout. Returns `200 {"status":"ok"}` or `503 {"status":"degraded"}`. Never reveals versions, hosts or error details |

| Monitor | Interval | Alert when |
| --- | --- | --- |
| Uptime check on `/api/health` | 1–5 min | 2 consecutive failures |
| Uptime check on a known public store page (pilot store) | 5 min | 2 consecutive failures, or the response lacks the store name |
| Sentry Cron Monitor for retention | hourly check-in | No successful check-in for 2 h, or a failed check-in |

## 6. Pilot metrics (PRD §3.2) and how each is measured

| PRD metric | Measurement | Source |
| --- | --- | --- |
| Stores successfully onboarded | `count(*) from stores where status <> 'suspended'` | `stores` |
| % onboarded stores that generated and displayed a QR | Stores with ≥ 1 `qr.downloaded` or `qr.poster_viewed` audit event ÷ stores; *displayed* confirmed at onboarding visit | `audit_events`, pilot checklist |
| Submissions per store per day | `count(*) from orders group by store_id, day in store timezone` | `orders` |
| % orders visible to the correct store | By design 100 %. Measured as the number of misroute reports, which must be 0 | Support log |
| Median time submission → dashboard visibility | `percentile_cont(0.5)` of `first_listed_at - submitted_at` for orders listed within 10 min (an open dashboard) | `orders.first_listed_at` |
| Median customer completion time | Median of `submissions.client_fill_ms` (page open → finalize success) | `submissions` |
| File upload success rate | Finalized ÷ (finalized + failed + abandoned) submissions | `submissions.status` |
| % orders moved to Completed | `count(*) filter (status='COMPLETED') / count(*)` | `orders` |
| Duplicate, misrouted or inaccessible orders | Duplicates: same phone + same file sizes within 10 min. Inaccessible: count of `FILE_EXPIRED`/preview errors in logs. Misrouted: support reports | SQL + logs + support |
| Store-owner feedback and repeat usage | Interviews (weeks 2 and 4); active days per store | [Pilot plan](../04-plan/10-pilot-plan.md) |

The queries are kept in `supabase/queries/pilot_metrics.sql` (created in task P7-T11) and reviewed weekly.

### 6.1 Platform metrics (PRD §17)

| Metric | Query basis |
| --- | --- |
| Registered / active stores | `stores` by status; active = ≥ 1 order in the last 7 days |
| Total submissions | `orders` count |
| Upload success / failure rate | `submissions` by status and `failure_code` |
| Order completion rate | `orders` by status |
| Storage consumption | `sum(file_size_bytes) where deleted_at is null` |
| Realtime connection errors | Sentry events tagged `realtime` |

## 7. Alerts

| ID | Condition | Severity | Channel | Response |
| --- | --- | --- | --- | --- |
| AL-01 | Uptime check fails twice | SEV-1 | Phone push + email | [Incident runbook](../06-living-docs/runbooks/incident-response.md) |
| AL-02 | New Sentry issue in production | SEV-3 | Email | Triage within 1 business day |
| AL-03 | Sentry error spike (> 10 events in 5 min) | SEV-2 | Phone push | Incident runbook |
| AL-04 | Retention run missed or failed | SEV-2 | Phone push | [Retention runbook](../06-living-docs/runbooks/retention-cleanup-failures.md) |
| AL-05 | A rate-limit key exceeds 5× its threshold in an hour | SEV-3 | Email (Sentry warning) | Abuse review per [support runbook](../06-living-docs/runbooks/store-support-and-suspension.md) |
| AL-06 | Upload failure rate > 10 % over the last 24 h | SEV-3 | Daily pilot check | Investigate networks/limits (OQ-016) |
| AL-07 | Storage usage > 80 % of the plan quota | SEV-3 | Weekly check | Review retention / plan |
| AL-08 | Domain or TLS certificate expiry < 30 days | SEV-2 | Registrar + uptime monitor | Renew |

## 8. Pilot service objectives

These are targets, not contractual SLAs.

| Objective | Target |
| --- | --- |
| Availability of public pages and submission APIs during shop hours (08:00–21:00 IST) | ≥ 99.5 % per month |
| Successful customer submissions under normal networks | ≥ 95 % (PRD §3.3) |
| Submission → dashboard visibility | p50 ≤ 5 s; p95 ≤ 35 s (realtime, else the 30 s polling fallback) |
| Retention runs succeeding | ≥ 99 % of hourly runs; no file kept more than 2 h past `expires_at` |
| Cross-store access incidents | 0 |

## 9. Daily and weekly routine during the pilot

| When | Check |
| --- | --- |
| Daily (5 min) | Sentry new issues; uptime history; last `job_runs` rows; rate-limit warnings |
| Weekly | Pilot metrics queries (§6); storage usage; audit review for unusual download volumes; dependency alerts |
| After each deploy | Health endpoint, one public store page, dashboard sign-in, a test submission on staging |
