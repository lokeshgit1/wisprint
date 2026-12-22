# Domain Model

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §4, §6, §10 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §3, §24–§26 · **Related:** [Glossary](../06-living-docs/glossary.md) · [Database schema](02-database-schema.md) · [Order state machine](06-order-lifecycle-state-machine.md)

## 1. Bounded contexts

| Context | Responsibility | Core entities |
| --- | --- | --- |
| **Store management** | Tenants, their public identity and their people | Store, StoreMember, StoreInvitation (P1), PlatformAdmin |
| **Intake** | Turning a customer's form + files into a verified order | Submission (intent), FileManifestEntry |
| **Order operations** | Processing orders at the counter | Order, OrderFile, OrderEvent |
| **Platform operations** | Safety, retention, accountability | AuditEvent, JobRun, RateLimitCounter |

## 2. Entity-relationship diagram

```mermaid
erDiagram
  STORES ||--o{ STORE_MEMBERS : has
  STORES ||--o{ STORE_INVITATIONS : issues
  STORES ||--o{ SUBMISSIONS : receives
  STORES ||--o{ ORDERS : owns
  SUBMISSIONS ||--o| ORDERS : becomes
  ORDERS ||--|{ ORDER_FILES : contains
  ORDERS ||--o{ ORDER_EVENTS : records
  STORES ||--o{ AUDIT_EVENTS : concerns
  STORES {
    uuid id PK
    text slug UK "immutable"
    text name
    text phone
    boolean public_phone_visible
    text address
    text logo_storage_path
    text status "active paused suspended"
    text owner_clerk_user_id UK
    text timezone
  }
  STORE_MEMBERS {
    uuid id PK
    uuid store_id FK
    text clerk_user_id
    text role "owner operator"
    text status "active invited disabled"
  }
  STORE_INVITATIONS {
    uuid id PK
    uuid store_id FK
    text email
    text token_hash UK
    text status
    timestamptz expires_at
  }
  SUBMISSIONS {
    uuid id PK
    uuid store_id FK
    uuid idempotency_key
    text status "pending finalized failed abandoned"
    uuid order_id UK "pre-allocated"
    jsonb file_manifest
    timestamptz expires_at
  }
  ORDERS {
    uuid id PK
    text order_number UK
    uuid store_id FK
    uuid submission_id UK
    text customer_name
    text customer_phone
    text status "NEW PRINTING COMPLETED CANCELLED"
    timestamptz submitted_at
    timestamptz first_viewed_at
    int version
  }
  ORDER_FILES {
    uuid id PK
    uuid order_id FK
    uuid store_id FK
    text original_filename
    text storage_path UK
    text mime_type
    bigint file_size_bytes
    timestamptz expires_at
    timestamptz deleted_at
  }
  ORDER_EVENTS {
    uuid id PK
    uuid order_id FK
    uuid store_id FK
    text event_type
    text old_status
    text new_status
    text actor_type
  }
  AUDIT_EVENTS {
    uuid id PK
    text action
    text actor_type
    uuid store_id FK
    jsonb metadata
  }
  PLATFORM_ADMINS {
    text clerk_user_id PK
  }
  JOB_RUNS {
    uuid id PK
    text job_name
    text status
    jsonb stats
  }
  RATE_LIMIT_COUNTERS {
    text key PK
    timestamptz window_start PK
    int count
  }
```

The full column list, with types, constraints and indexes, is in the [database schema](02-database-schema.md).

## 3. Entities

### 3.1 Store (aggregate root: Store management)

| Attribute | Rule |
| --- | --- |
| `slug` | Generated once; immutable; unique; format `name-xxxx` ([ADR-0008](../01-architecture/adr/ADR-0008-public-identifiers-slug-and-order-reference.md)) |
| `name`, `phone`, `address` | Required (STORE-02). Editable without affecting the QR (QR-06) |
| `status` | `active` → accepts orders; `paused` → owner-paused; `suspended` → admin-blocked |
| `owner_clerk_user_id` | Set from the authenticated session at creation; one store per owner in MVP (DEC-026) |
| `timezone` | Used for "today" boundaries; default `Asia/Kolkata` |

**Invariants**

- A store always has exactly one active `owner` membership.
- `status = suspended` can be set or cleared only by a platform admin.
- The owner can switch only between `active` and `paused`.

### 3.2 StoreMember

| Attribute | Rule |
| --- | --- |
| `(store_id, clerk_user_id)` | Unique (PRD §10.2) |
| `role` | `owner` or `operator` |
| `status` | `active` grants access; `disabled` revokes it immediately; `invited` reserved (invitations use `store_invitations`) |

### 3.3 StoreInvitation (P1)
- Created by the owner for an email address. Single-use token; stored as a hash; expires after 7 days.
- Accepting it requires a signed-in user whose **verified** email equals the invitation email. Acceptance creates an `operator` membership.

### 3.4 Submission (aggregate root: Intake)

A submission is the server-side record of **one submit attempt**. It exists so that uploads can happen directly to storage while orders are created only when every file is verified ([ADR-0005](../01-architecture/adr/ADR-0005-two-phase-idempotent-submission.md)).

| Attribute | Rule |
| --- | --- |
| `(store_id, idempotency_key)` | Unique. Repeating a key returns the same submission |
| `manifest_hash` | SHA-256 of the canonical manifest. A different manifest with the same key → conflict |
| `order_id`, `file_manifest[].file_id` | Pre-allocated UUIDs, used for storage paths and later for the order rows |
| `status` | `pending` → `finalized` \| `abandoned` (\| `failed` when a server error makes it unrecoverable) |
| Customer fields | Copied to the order at finalize and then scrubbed from the submission |

### 3.5 Order (aggregate root: Order operations)

| Attribute | Rule |
| --- | --- |
| `order_number` | `XR-` + 6 Crockford Base32 characters; unique platform-wide; never grants access |
| `store_id` | Exactly one store (ORD-02); copied from the submission, never from the client |
| Customer snapshot | `customer_name`, `customer_phone` (E.164) captured at submission; scrubbed after the retention period |
| Preferences | `print_mode`, `copies`, `sides`; instructions only, not pricing (PRD §7.5) |
| `status` | See the [state machine](06-order-lifecycle-state-machine.md) |
| `first_listed_at` | First time any member's dashboard displayed the order (measures time-to-visible) |
| `first_viewed_at` | First time any member opened the order (unread indicator) |
| `version` | Incremented on every status change (optimistic concurrency) |

**Invariants** (Workflow §24)

1. An order belongs to exactly one store.
2. An order contains 1–10 files. It cannot exist with zero valid files.
3. The customer can never choose the store ID.
4. Status changes happen only through allowed transitions, each with an event.
5. File expiry never changes the order status.
6. A completed order may outlive its files. The UI then shows that the files are no longer available.

### 3.6 OrderFile

| Attribute | Rule |
| --- | --- |
| `id` | Pre-allocated at intent time; also the object name |
| `store_id` | Denormalised tenant key; must equal the order's `store_id` (composite FK) |
| `original_filename` | Sanitised display name; unique within an order only for download purposes (deduplicated at download time) |
| `storage_path` | `{store_id}/{order_id}/{file_id}.{ext}` |
| `expires_at` | Retention deadline; recomputed on COMPLETED/CANCELLED |
| `deleted_at` | Set when the object was removed by the retention job |

### 3.7 OrderEvent

An append-only history entry. Each one has a type (`submitted`, `status_changed`, `viewed`, `files_expired`, `pii_scrubbed`), the old and new status when relevant, and an actor:

- `customer` for submission
- `staff` with a Clerk user ID
- `system` for the jobs
- `admin`

It is shown in the dashboard as "History" (ORD-11).

### 3.8 AuditEvent, JobRun, RateLimitCounter

These are internal operational records. The catalogues are in:

- [Audit & logging design](14-audit-logging-and-privacy-controls.md)
- [Jobs & retention](12-background-jobs-and-retention.md)
- [Rate limiting](13-rate-limiting-and-abuse.md)

## 4. Value objects

| Value object | Representation | Validation |
| --- | --- | --- |
| `IndianMobile` | E.164 string `+91XXXXXXXXXX` | Normalised from flexible input; first digit 6–9 ([validation](11-validation-and-error-handling.md#3-phone-normalisation)) |
| `StorePhone` | E.164 `+91` + 10 digits (mobile or landline) | First national digit 1–9 |
| `OrderReference` | `XR-[0-9A-HJKMNP-TV-Z]{6}` | Database-generated |
| `StoreSlug` | `^[a-z0-9]+(-[a-z0-9]+)*$`, 6–60 chars | Generated; immutable |
| `PrintPreferences` | `{ printMode: bw\|colour\|unspecified, copies: 1–99, sides: single\|double\|unspecified }` | Defaults `unspecified`, 1, `unspecified` |
| `FileDescriptor` | `{ name, size, mimeType, ext }` | Allowed types PDF/JPEG/PNG; size 1 B – 20 MB |

## 5. Domain events (internal)

| Event | Raised by | Consumers |
| --- | --- | --- |
| `StoreCreated` | `create_store_with_owner` | Audit (`store.created`); redirect to QR page |
| `SubmissionFinalized` → `OrderSubmitted` | `finalize_submission` | `order_events` (submitted); Realtime (row INSERT); metrics |
| `OrderStatusChanged` | `transition_order_status` | `order_events`; Realtime (row UPDATE); retention expiry recalculation |
| `OrderViewed` | `mark_order_viewed` | `order_events` (viewed); unread badge |
| `FilesExpired` | Retention job | `order_events` (files_expired); `orders.files_purged_at` |
| `StoreSuspended` / `StoreReactivated` (P1) | Admin service | Audit; public page message; dashboard banner |

These are not published on a bus. They are rows written in the same transaction as the state change, which makes them reliable without extra infrastructure.
