# Data Architecture

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §10, §13.4–§13.5, §17 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §15, §24–§26 · **Related:** [Domain model](../02-system-design/01-domain-model.md) · [Database schema](../02-system-design/02-database-schema.md) · [Jobs & retention](../02-system-design/12-background-jobs-and-retention.md) · [Privacy record](../06-living-docs/privacy-and-data-protection-record.md)

## 1. Data domains

| Domain | Tables / stores | Nature | System of record |
| --- | --- | --- | --- |
| **Tenant & identity link** | `stores`, `store_members`, `store_invitations` (P1), `platform_admins` | Slowly changing reference data | Postgres (identity itself in Clerk) |
| **Intake** | `submissions` | Short-lived workflow state (hours) | Postgres |
| **Orders** | `orders`, `order_files`, `order_events` | Transactional; PII; time-bounded | Postgres |
| **Documents** | Bucket `customer-documents` | Restricted blobs; transient (≤ 7 days) | Supabase Storage |
| **Branding** (P1) | Bucket `store-logos` | Public blobs | Supabase Storage |
| **Operations** | `audit_events`, `job_runs`, `rate_limit_counters` | Append-mostly operational records | Postgres |
| **Identity** | Clerk users, sessions | Staff PII (email, name) | Clerk |

## 2. Data classification

| Class | Definition | Examples | Handling rules |
| --- | --- | --- | --- |
| **Public** | Intentionally visible to anyone with the QR | Store name, address, public phone, logo, slug | May be cached and rendered on public pages |
| **Internal** | Platform operational data without personal content | Order status counts, job runs, store status | Dashboard/admin only |
| **Confidential – PII** | Personal data about customers or staff | Customer name and phone, instructions, staff email, hashed IPs, audit actor IDs | Server-side only; tenant-scoped; masked in logs; retention-limited |
| **Restricted** | Document contents and secrets | Uploaded files, secret keys | Private bucket; short-lived signed URLs; never logged; deleted on schedule |

Column-level classification lives in the [privacy record](../06-living-docs/privacy-and-data-protection-record.md#2-personal-data-inventory).

## 3. Data flow

```mermaid
flowchart LR
  subgraph Customer["Customer browser"]
    F["Form: name, phone, files, instructions"]
  end
  subgraph App["Next.js server"]
    I["Intent: validate, resolve store, allocate IDs"]
    Z["Finalize: verify objects, create order"]
    D["Dashboard services"]
    J["Retention job"]
  end
  subgraph PG["Postgres"]
    SUB[("submissions")]
    ORD[("orders, order_files, order_events")]
    AUD[("audit_events, job_runs")]
  end
  subgraph ST["Storage"]
    DOC[("customer-documents")]
  end
  F -->|metadata| I
  I --> SUB
  F -->|file bytes via signed upload URL| DOC
  F -->|finalize call| Z
  Z -->|verify size and magic bytes| DOC
  Z --> ORD
  Z -->|mark finalized, scrub copy| SUB
  D -->|read, status changes| ORD
  D -->|signed read URLs| DOC
  D --> AUD
  J -->|delete expired objects| DOC
  J -->|mark deleted, scrub PII| ORD
  J --> AUD
```

**Where PII lives over time:**

- *Intake.* Customer details are held in `submissions` for at most 3 h, then copied into `orders` at finalize. The submission copy is scrubbed at finalize, or deleted with the abandoned submission.
- *Order life.* The order row holds name, phone and instructions until the PII scrub. The proposal is 90 days after submission ([OQ-004](../06-living-docs/open-questions.md)).
- *Documents.* Files are deleted 72 h after completion, 24 h after cancellation, or 7 days after submission if the order was never finished (proposed defaults; see [config](../02-system-design/15-configuration-and-feature-flags.md)).

## 4. Lifecycle of a document

```mermaid
stateDiagram-v2
  [*] --> Reserved: intent creates file_id and path
  Reserved --> Uploaded: browser PUT succeeds
  Reserved --> Abandoned: intent older than 3 h
  Uploaded --> Rejected: finalize check fails
  Uploaded --> Active: finalize succeeds, order created
  Uploaded --> Abandoned: never finalized within 3 h
  Rejected --> Deleted: object removed immediately
  Abandoned --> Deleted: cleanup job removes object
  Active --> Expiring: expires_at reached
  Expiring --> Deleted: retention job removes object, sets deleted_at
  Deleted --> [*]
```

| State | Where recorded | Who can read the bytes |
| --- | --- | --- |
| Reserved | `submissions.file_manifest` | Nobody |
| Uploaded | Object exists; submission still `pending` | Nobody (server only, for verification) |
| Active | `order_files` row with `expires_at` | Members of the store, via signed URLs |
| Expiring / Deleted | `order_files.deleted_at` set | Nobody. UI shows "files no longer available" (RET-05) |

## 5. Retention schedule (summary)

| Data | Retention (default) | Mechanism | Decision |
| --- | --- | --- | --- |
| Files – order COMPLETED | 72 h after `completed_at` | Hourly retention job | PRD §10.9; [OQ-001](../06-living-docs/open-questions.md) |
| Files – order CANCELLED | 24 h after `cancelled_at` | Hourly retention job | [OQ-002](../06-living-docs/open-questions.md) |
| Files – order NEW/PRINTING | 7 days after `submitted_at` | Hourly retention job | [OQ-003](../06-living-docs/open-questions.md) |
| Abandoned submissions + objects | 3 h after intent | Hourly cleanup | proposed |
| Submission rows (finalized) | 7 days after finalize (already scrubbed of PII) | Hourly cleanup | operational |
| Order PII fields | Scrubbed 90 days after submission | Daily PII-scrub sub-job | [OQ-004](../06-living-docs/open-questions.md) |
| Order skeleton (ref, status, timestamps, counts) | Kept for statistics | — | revisit after legal review |
| `order_events` | Same lifetime as the order skeleton; notes scrubbed with PII | PII-scrub job | — |
| `audit_events` | 1 year | Daily housekeeping sub-job | [OQ-005](../06-living-docs/open-questions.md) |
| `rate_limit_counters` | 24 h | Hourly GC | operational |
| `job_runs` | 90 days | Daily housekeeping sub-job | operational |
| Backups (database) | Per Supabase plan (daily, ~7 days on Pro; verify at Phase 0) | Supabase managed | — |

All durations are configuration values ([config](../02-system-design/15-configuration-and-feature-flags.md)), so changing one does not require a code change.

## 6. Integrity rules

| Rule | Enforced by |
| --- | --- |
| An order belongs to exactly one store | `orders.store_id NOT NULL` FK |
| An order has ≥ 1 file | `finalize_submission()` rejects an empty manifest; `orders.file_count CHECK (file_count >= 1)` |
| A file belongs to exactly one order, in the same store | FK `order_files.order_id`; composite FK `(order_id, store_id) → orders(id, store_id)` |
| Order reference unique platform-wide | `UNIQUE (order_number)` |
| One order per submission | `UNIQUE (orders.submission_id)` |
| No duplicate idempotency keys per store | `UNIQUE (submissions.store_id, idempotency_key)` |
| Status values and transitions valid | CHECK constraint + `transition_order_status()` |
| Every status change has an event | Event inserted in the same transaction as the update |
| File expiry never changes order status | Retention job updates only `order_files` and the `files_purged_at` marker |
| Membership unique per store and user | `UNIQUE (store_id, clerk_user_id)` |
| Slug unique and immutable | `UNIQUE (slug)` + trigger rejecting updates to `slug` |

## 7. Residency, backups and recovery

| Topic | Decision |
| --- | --- |
| Primary region | Supabase `ap-south-1` (Mumbai) for database and storage; Vercel functions in `bom1` ([DEC-032](../06-living-docs/decision-log.md)) |
| Other processors | Clerk (staff identity) and Sentry (redacted errors) may process data outside India. They are listed as sub-processors in the [privacy record](../06-living-docs/privacy-and-data-protection-record.md) for legal review ([OQ-006](../06-living-docs/open-questions.md)) |
| Database backups | Supabase managed daily backups on the paid plan; point-in-time recovery is an optional add-on to consider after the pilot |
| Storage objects | **Not** covered by database backups. Acceptable by design: documents are transient, and losing in-flight files means the customer re-uploads |
| Pilot recovery targets | RPO ≤ 24 h for metadata (daily backup); RTO ≤ 4 h (restore + redeploy) |
| Restore drill | Once before the pilot on staging (task P5-T16); procedure in the [deployment & rollback runbook](../06-living-docs/runbooks/deployment-and-rollback.md) |

## 8. Reporting data

There is no separate analytics store. Metrics come from SQL over the operational tables:

| Metric family | Source | Consumer |
| --- | --- | --- |
| Store dashboard counts (today/new/printing/completed/cancelled) | `store_dashboard_stats(store_id)` SQL function, using the store timezone | Overview page (OBS-03) |
| Pilot metrics (submissions/store/day, upload success rate, completion rate, time-to-visible) | Saved SQL queries in [observability](09-observability.md) | Weekly pilot review |
| Storage consumption | Sum of `order_files.file_size_bytes where deleted_at is null` | Admin / ops |
| Upload failure rate | `submissions` by status (`finalized`, `failed`, `abandoned`) | Ops |

Revenue or payment metrics are **never** reported (PRD §17).

## 9. Schema evolution

- Migrations are SQL files under `supabase/migrations/` and are applied in order by the Supabase CLI.
- **Expand → migrate → contract** for any breaking change. Add the new column or table first, deploy code that writes both, backfill, then remove the old one in a later release. This keeps an instant rollback of the app safe ([release plan](../04-plan/09-release-and-deployment-plan.md)).
- After every migration, generated TypeScript types are refreshed and committed. CI fails if they are stale.
