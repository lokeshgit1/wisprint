# Architecture Decision Records (ADRs)

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §9 · **Related:** [Architecture overview](../01-architecture-overview.md) · [Decision log (product decisions)](../../06-living-docs/decision-log.md) · [ADR template](../../06-living-docs/templates/adr-template.md)

An ADR captures **one** significant technical decision: the context, the options weighed, the choice, and its consequences. Product and scope decisions go in the [decision log](../../06-living-docs/decision-log.md) instead.

## Index

| ADR | Title | Status | Date | Key requirement links |
| --- | --- | --- | --- | --- |
| [ADR-0001](ADR-0001-modular-monolith-nextjs-vercel.md) | Modular monolith: one Next.js app on Vercel | Accepted | 2026-12-18 | PRD §9.2, NFR-12 |
| [ADR-0002](ADR-0002-clerk-identity-with-database-memberships.md) | Clerk for identity, database tables for memberships and roles | Accepted | 2026-12-18 | AUTH-01…06 |
| [ADR-0003](ADR-0003-server-side-authorization-with-rls-defense-in-depth.md) | Server-side authorisation with RLS as defense in depth | Accepted | 2026-12-18 | SEC-01, SEC-02, SEC-07 |
| [ADR-0004](ADR-0004-direct-to-storage-signed-uploads.md) | Direct-to-storage uploads with signed upload URLs | Accepted | 2026-12-18 | UP-04, UP-07, UP-08, SEC-04 |
| [ADR-0005](ADR-0005-two-phase-idempotent-submission.md) | Two-phase, idempotent submission (intent → upload → finalize) | Accepted | 2026-12-18 | UP-12, ORD-01, NFR-05 |
| [ADR-0006](ADR-0006-realtime-signal-and-refetch.md) | Realtime as a signal; refetch from the server; polling fallback | Accepted (pending spike P5-T03) | 2026-12-18 | RT-01…05 |
| [ADR-0007](ADR-0007-downloads-preview-and-client-side-zip.md) | Signed-URL preview/download; download-all ZIP built in the browser | Accepted | 2026-12-18 | ORD-07…09, SEC-05, SEC-15 |
| [ADR-0008](ADR-0008-public-identifiers-slug-and-order-reference.md) | Public identifiers: immutable store slug and random order reference | Accepted | 2026-12-18 | STORE-04, QR-06, QR-07, ORD-03 |
| [ADR-0009](ADR-0009-postgres-rate-limiting-without-redis.md) | Rate limiting with Postgres counters (no Redis) | Accepted | 2026-12-18 | SEC-08 |
| [ADR-0010](ADR-0010-scheduled-jobs-vercel-cron.md) | Scheduled jobs on Vercel Cron; deletes through the Storage API | Accepted | 2026-12-18 | RET-01…06 |
| [ADR-0011](ADR-0011-data-access-supabase-js-and-postgres-functions.md) | Data access with supabase-js and transactional SQL functions | Accepted | 2026-12-18 | NFR-12, ORD-01, ORD-11 |
| [ADR-0012](ADR-0012-manual-printing-and-print-css-poster.md) | Manual printing; QR poster as a print-CSS page | Accepted | 2026-12-18 | QR-05, PRD §12.4 |
| [ADR-0013](ADR-0013-observability-sentry-structured-logs.md) | Observability with Sentry, redacted structured logs and uptime checks | Accepted | 2026-12-18 | OBS-01, PRIV-04 |
| [ADR-0014](ADR-0014-testing-stack.md) | Testing stack and mandatory tenant-isolation suite | Accepted | 2026-12-18 | NFR-13, PRD §18 |

"Accepted" means accepted at the plan approval on 2026-12-18. ADR-0006 is confirmed only after its Phase 5 spike succeeds.

## When to write an ADR

Write one when a decision:

- is hard or expensive to reverse (data model shape, identity, hosting, storage layout), or
- affects security, privacy or tenant isolation, or
- picks between credible alternatives someone will later ask about ("why not Redis?"), or
- deviates from the PRD's suggested approach.

## Process

1. Copy the [ADR template](../../06-living-docs/templates/adr-template.md) to `ADR-nnnn-short-title.md` (next free number).
2. Status `Proposed`. Fill in context, options (at least two), decision and consequences.
3. Self-review against the [security architecture](../06-security-architecture.md) and the affected requirements.
4. Set `Accepted` with the date; add it to the index above and to the [CHANGELOG](../../../CHANGELOG.md).
5. **Never rewrite an accepted ADR's decision.** To change course, write a new ADR with status `Accepted` and `Supersedes ADR-nnnn`, and mark the old one `Superseded by ADR-mmmm`.

## Status values

`Proposed` → `Accepted` → (`Deprecated` | `Superseded by ADR-nnnn`). `Rejected` for proposals that were declined; keep them to record why.
