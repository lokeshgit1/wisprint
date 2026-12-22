# 02 — System Design (technical)

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §9–§18 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §20–§28 · **Related:** [Architecture](../01-architecture/README.md) · [UI/UX design](../03-design/README.md) · [Phase trackers](../05-tracking/README.md)

This folder holds the exact technical contracts the code must follow: tables, SQL functions, endpoints, algorithms, limits and tests. The [architecture](../01-architecture/README.md) explains *why*; this folder says *what exactly*. Screens and copy live in [03-design](../03-design/README.md).

## Contents

| # | Document | What it covers | Built in |
| --- | --- | --- | --- |
| 01 | [Domain model](01-domain-model.md) | Bounded contexts, ER diagram, entities and invariants, value objects, domain events | P1 |
| 02 | [Database schema](02-database-schema.md) | Reference DDL for every table, checks, indexes, triggers, buckets, migration order, seed data | P1 |
| 03 | [Database functions and RLS](03-database-functions-and-rls.md) | SQL functions (RPC) with full sketches, grants, RLS policies, realtime publication, pgTAP tests RLS-T1…T11 | P1–P5 |
| 04 | [API specification](04-api-specification.md) | All 27 route handlers and the server actions: auth, schemas, responses, errors, limits | P1–P6 |
| 05 | [Customer submission flow](05-customer-submission-flow.md) | Intent → upload → finalize sequences, client state machine, retries, refresh recovery, success page | P3 |
| 06 | [Order lifecycle state machine](06-order-lifecycle-state-machine.md) | Statuses, allowed transitions, optimistic concurrency, history events, retention hooks | P4 |
| 07 | [File storage and documents](07-file-storage-and-documents.md) | Buckets, object keys, layered limits, content verification, filenames, preview, print, ZIP, deletion, logos | P3–P4 |
| 08 | [Realtime and notifications](08-realtime-and-notifications.md) | Clerk token → Supabase, channel, refetch, polling fallback, indicators, sound, token spike protocol | P5 |
| 09 | [Authentication and authorisation](09-authentication-and-authorization.md) | Clerk setup, proxy, auth context, permissions, page guards, webhook, invitations, admins | P1, P6 |
| 10 | [Store onboarding and QR](10-store-onboarding-and-qr.md) | Onboarding, slug algorithm, profile, availability, public data caching, QR generation, poster | P2 |
| 11 | [Validation and error handling](11-validation-and-error-handling.md) | Zod schema catalogue, phone normalisation, text rules, **error catalogue**, error display rules | P1–P3 |
| 12 | [Background jobs and retention](12-background-jobs-and-retention.md) | Retention schedule, cron design, sub-jobs, `job_runs`, monitoring, fallback | P5 |
| 13 | [Rate limiting and abuse](13-rate-limiting-and-abuse.md) | Limits, counter algorithm, IP hashing, shared-IP handling, enumeration defence, abuse signals | P5 |
| 14 | [Audit logging and privacy controls](14-audit-logging-and-privacy-controls.md) | **Audit action catalogue**, log format and redaction, Sentry settings, privacy controls, break-glass | P1–P5 |
| 15 | [Configuration and feature flags](15-configuration-and-feature-flags.md) | **Canonical values**, environment variables, feature flags, startup validation, platform settings | P0–P1 |
| 16 | [Project structure and coding standards](16-project-structure-and-coding-standards.md) | Repository tree, naming, TypeScript/Next.js rules, data-access rules, PR security checklist, dependencies | P0 |
| 17 | [Testing strategy](17-testing-strategy.md) | Test levels, test data, **definition of every TC ID**, non-functional checks, CI jobs, test policies | All |

## Single homes for shared facts

Each fact below is defined once, in the document named. Everything else links to it.

| Fact | Home |
| --- | --- |
| Limits, TTLs, retention periods, rate limits, budgets | [15 §3 Canonical values](15-configuration-and-feature-flags.md#3-canonical-values) |
| Environment variable names | [15 §4](15-configuration-and-feature-flags.md#4-environment-variables) |
| Error codes and HTTP statuses | [11 §5 Error catalogue](11-validation-and-error-handling.md#5-error-catalogue) |
| Audit actions | [14 Audit logging](14-audit-logging-and-privacy-controls.md) |
| Status transitions | [06 State machine](06-order-lifecycle-state-machine.md) (mirrored by `private.is_allowed_transition` in [03](03-database-functions-and-rls.md)) |
| Table definitions | [02 Database schema](02-database-schema.md) |
| Endpoint contracts | [04 API specification](04-api-specification.md) |
| Test IDs (`TC-…`, `RLS-T…`) | [17 Testing strategy](17-testing-strategy.md) and [03 §9](03-database-functions-and-rls.md#9-rls-and-privilege-tests) |
| User-facing wording of errors | [Content and microcopy](../03-design/10-content-and-microcopy.md#4-error-messages-by-code) |

## Suggested reading order

1. Domain model → 2. Schema → 3. Functions and RLS → 4. API → 5. Submission flow → 6. State machine → 7. Files → then the rest as each phase needs them.

Before starting a phase, read the documents in the *Built in* column for that phase, plus 11, 15 and 17.

## Maintenance

| Trigger | Update |
| --- | --- |
| A schema change | 02 (DDL + migration order), 01 if an entity or invariant changes; regenerate types |
| A new or changed SQL function | 03 (sketch, grants, error mapping), 04 if an endpoint changes |
| A new endpoint or a changed contract | 04; 11 for new error codes; 14 for new audit actions |
| A changed limit or TTL | 15 §3 first, then `src/lib/constants.ts` in the same PR |
| A new test | 17 (next free ID, same PR) |
| A decision that changes any of the above | A DEC entry in the [decision log](../06-living-docs/decision-log.md) or a new ADR, then the docs |
