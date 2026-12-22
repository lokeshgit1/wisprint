# ADR-0013: Observability with Sentry, redacted structured logs and uptime checks

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §9.1 (Monitoring), §13.4–§13.5, §15, §17, §19 · **Related:** [Observability](../09-observability.md) · [Audit & logging design](../../02-system-design/14-audit-logging-and-privacy-controls.md)

## Context

What the PRD asks for:

- "Application error monitoring and structured server logs" (§9.1), with an optional `ERROR_MONITORING_DSN` (§19).
- Logs must avoid "document contents, signed URLs, or full phone numbers" (§13.4).
- Administrators should be alerted to repeated upload abuse (§13.5).

The situation:

- A single developer must notice failures quickly, including failures of background cleanup.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Sentry (errors, cron monitors) + JSON logs via a small redacting logger + external uptime check + `job_runs`/`audit_events` tables** | Alerting and grouping out of the box; Next.js SDK; cron check-ins; low cost at pilot scale | Another sub-processor to list in the privacy record |
| B. Vercel logs only | No extra vendor | No alerting, grouping or cron monitoring; short retention |
| C. Full APM (Datadog/New Relic) | Deep visibility | Cost and setup out of proportion for the MVP |
| D. Self-hosted OpenTelemetry stack | Vendor-neutral | Operations burden for one person |

## Decision

**Option A.**

- **`@sentry/nextjs`** on server, browser and cron. `sendDefaultPii: false`. `beforeSend` scrubs:
  - bodies, cookies and query strings on public/API routes
  - any phone-number or signed-URL patterns

  Releases are tagged with the commit SHA, and environments are `staging`/`production`.
- **Logger** (`src/server/infra/logger.ts`): one JSON line per request plus warn/error lines, with a request ID.
  - **Allow-listed fields only:** IDs, counts, codes, durations, hashed IP.
  - Redaction is unit-tested (TC-UNIT-13).
- **Uptime monitoring:** an external monitor on `GET /api/health` and on one pilot store page.
- **Cron monitoring:** Sentry Cron Monitor check-ins from the retention route.
- **Business telemetry:** derived from our own tables (SQL); no third-party analytics scripts on customer pages.

## Consequences

**Positive**

- Failures surface as alerts (AL-01 to AL-08 in [observability](../09-observability.md#7-alerts)).
- Personal data stays out of telemetry by construction.

**Negative**

- Sentry is a sub-processor, recorded in the [privacy record](../../06-living-docs/privacy-and-data-protection-record.md).
- Log retention depends on the Vercel plan. A log drain can be added later if investigations need longer history.

**Follow-ups**

- Set up in P0-T09 (accounts) and P1-T12 (wiring).
- Alert rules in P5-T15.
