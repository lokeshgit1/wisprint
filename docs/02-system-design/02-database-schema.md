# Database Schema (Reference DDL)

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §10 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §24–§26 · **Related:** [Domain model](01-domain-model.md) · [Functions & RLS](03-database-functions-and-rls.md) · [Data architecture](../01-architecture/07-data-architecture.md) · [DEC-018…DEC-028](../06-living-docs/decision-log.md)

This is the **reference** schema. During Phase 1 it is turned into Supabase migrations in the order given in §9. The migrations then become the source of truth, and this document is updated whenever they change.

## 1. Conventions

| Topic | Convention |
| --- | --- |
| Schemas | `public` for application tables and RPC functions; `private` for helper functions and triggers (not exposed through the API) |
| Primary keys | `uuid` with `default gen_random_uuid()`, except where IDs are pre-allocated (orders, order_files) |
| Enumerations | `text` + `CHECK` constraint (easy to evolve; no `ALTER TYPE`) |
| Timestamps | `timestamptz`, UTC, `default now()` |
| Names | `snake_case`, plural tables, singular columns; FK columns `<entity>_id` |
| Tenant key | `store_id` on every tenant-owned table, `NOT NULL` |
| Sizes | "MB" means MiB: 20 MB = 20,971,520 bytes; 50 MB = 52,428,800 bytes |
| Updated-at | `private.set_updated_at()` trigger on mutable tables |

## 2. Foundation (migration `0001`)

```sql
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function private.reject_slug_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = 'SLUG_IMMUTABLE';
end $$;

-- New objects created by the migration role start closed to API roles.
-- PUBLIC's EXECUTE on functions is a global default: it can only be revoked
-- without IN SCHEMA. Supabase's grants to anon/authenticated are per-schema.
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

-- Helpers in "private" are used by public functions that run as service_role.
grant usage on schema private to service_role;
alter default privileges for role postgres in schema private
  grant execute on functions to service_role;
```

Every function migration also ends with explicit `revoke … from public, anon, authenticated` and `grant … to service_role` statements. A catalogue test checks the result ([RLS-T10, RLS-T11](03-database-functions-and-rls.md#9-rls-and-privilege-tests)).

## 3. Store management (migration `0002`)

### 3.1 `stores`

```sql
create table public.stores (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique
                        check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 6 and 60),
  name                  text not null check (char_length(btrim(name)) between 2 and 80),
  phone                 text not null check (phone ~ '^\+91[1-9][0-9]{9}$'),
  public_phone_visible  boolean not null default true,
  address               text not null check (char_length(btrim(address)) between 5 and 300),
  description           text null check (description is null or char_length(description) <= 280), -- reserved for BL-019
  logo_storage_path             text null,                                   -- store-logos/{store_id}/{uuid}.{ext}
  status                text not null default 'active'
                        check (status in ('active', 'paused', 'suspended')),
  status_reason         text null check (status_reason is null or char_length(status_reason) <= 300),
  paused_at             timestamptz null,
  suspended_at          timestamptz null,
  owner_clerk_user_id   text not null,
  timezone              text not null default 'Asia/Kolkata',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create unique index stores_one_per_owner_uidx on public.stores (owner_clerk_user_id); -- DEC-026; drop for multi-branch

create trigger stores_set_updated_at before update on public.stores
  for each row execute function private.set_updated_at();
create trigger stores_slug_immutable before update of slug on public.stores
  for each row when (old.slug is distinct from new.slug) execute function private.reject_slug_change();
```

| Column | Notes |
| --- | --- |
| `phone` | E.164; landlines allowed for stores (`+91` + area code + number = 10 national digits) |
| `public_phone_visible` | DEC-034 |
| `status_reason` | Admin's suspension reason (internal; never shown publicly) |
| PRD `public_code` | Not needed: the slug already carries a random suffix ([ADR-0008](../01-architecture/adr/ADR-0008-public-identifiers-slug-and-order-reference.md)) |

### 3.2 `store_members`

```sql
create table public.store_members (
  id              uuid primary key default gen_random_uuid(),
  store_id        uuid not null references public.stores (id) on delete cascade,
  clerk_user_id   text not null,
  role            text not null check (role in ('owner', 'operator')),
  status          text not null default 'active' check (status in ('active', 'invited', 'disabled')),
  email           text null,          -- display snapshot from Clerk; never used for authorisation
  display_name    text null,          -- display snapshot from Clerk
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (store_id, clerk_user_id)
);

create unique index store_members_one_owner_uidx on public.store_members (store_id) where role = 'owner';
create index store_members_active_user_idx on public.store_members (clerk_user_id) where status = 'active';

create trigger store_members_set_updated_at before update on public.store_members
  for each row execute function private.set_updated_at();
```

### 3.3 `store_invitations` (P1, migration `0009`)

```sql
create table public.store_invitations (
  id                         uuid primary key default gen_random_uuid(),
  store_id                   uuid not null references public.stores (id) on delete cascade,
  email                      text not null check (email = lower(email) and char_length(email) <= 254),
  role                       text not null default 'operator' check (role in ('operator')),
  token_hash                 text not null unique,           -- sha256(token), hex
  status                     text not null default 'pending'
                             check (status in ('pending', 'accepted', 'revoked', 'expired')),
  invited_by_clerk_user_id   text not null,
  accepted_by_clerk_user_id  text null,
  clerk_invitation_id        text null,
  expires_at                 timestamptz not null,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);

create unique index store_invitations_one_pending_uidx
  on public.store_invitations (store_id, email) where status = 'pending';
```

### 3.4 `platform_admins`

```sql
create table public.platform_admins (
  clerk_user_id  text primary key,
  note           text null,
  created_by     text not null,     -- who granted (person or migration name)
  created_at     timestamptz not null default now()
);
```

Rows are added only by migration or the runbook procedure. There is no UI for this.

## 4. Intake (migration `0003`)

### 4.1 `submissions`

```sql
create table public.submissions (
  id                  uuid primary key default gen_random_uuid(),
  store_id            uuid not null references public.stores (id) on delete cascade,
  idempotency_key     uuid not null,
  manifest_hash       text not null,
  status              text not null default 'pending'
                      check (status in ('pending', 'finalized', 'failed', 'abandoned')),
  order_id            uuid not null unique,                 -- pre-allocated
  customer_name       text null,                            -- scrubbed after finalize/abandon
  customer_phone      text null,                            -- E.164; scrubbed after finalize/abandon
  instructions        text null check (instructions is null or char_length(instructions) <= 500),
  print_mode          text not null default 'unspecified' check (print_mode in ('bw', 'colour', 'unspecified')),
  copies              smallint not null default 1 check (copies between 1 and 99),
  sides               text not null default 'unspecified' check (sides in ('single', 'double', 'unspecified')),
  file_manifest       jsonb not null,                       -- see 4.2
  file_count          smallint not null check (file_count between 1 and 10),
  total_size_bytes    bigint not null check (total_size_bytes between 1 and 52428800),
  failure_code        text null,
  client_ip_hash      text null,
  client_fill_ms      integer null check (client_fill_ms is null or client_fill_ms between 0 and 3600000),
  privacy_notice_version text not null,                     -- notice the customer accepted (OQ-007)
  expires_at          timestamptz not null,                 -- created_at + 2 h (upload URL validity)
  finalized_at        timestamptz null,
  objects_cleaned_at  timestamptz null,                     -- set when abandoned objects were removed
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (store_id, idempotency_key)
);

create index submissions_pending_created_idx on public.submissions (created_at) where status = 'pending';
create index submissions_cleanup_idx on public.submissions (created_at)
  where status = 'abandoned' and objects_cleaned_at is null;

create trigger submissions_set_updated_at before update on public.submissions
  for each row execute function private.set_updated_at();
```

### 4.2 `file_manifest` JSON shape

```json
[
  {
    "file_id": "6f1c5a0e-…",
    "client_file_id": "c1",
    "original_filename": "Assignment 3.pdf",
    "ext": "pdf",
    "mime_type": "application/pdf",
    "size_bytes": 2483021,
    "storage_path": "3b1e…/a77c…/6f1c5a0e-….pdf",
    "sort_index": 0
  }
]
```

The JSON is validated in TypeScript before insert. `finalize_submission()` reads it to create the `order_files` rows.

## 5. Orders (migration `0003`)

### 5.1 `orders`

```sql
create table public.orders (
  id                 uuid primary key,                       -- = submissions.order_id
  order_number       text not null unique check (order_number ~ '^XR-[0-9A-HJKMNP-TV-Z]{6}$'),
  store_id           uuid not null references public.stores (id) on delete restrict,
  submission_id      uuid null unique references public.submissions (id) on delete set null,
  customer_name      text not null check (char_length(customer_name) between 2 and 60),
  customer_phone     text not null,
  instructions       text null check (instructions is null or char_length(instructions) <= 500),
  print_mode         text not null default 'unspecified' check (print_mode in ('bw', 'colour', 'unspecified')),
  copies             smallint not null default 1 check (copies between 1 and 99),
  sides              text not null default 'unspecified' check (sides in ('single', 'double', 'unspecified')),
  privacy_notice_version text not null,                    -- copied from the submission (PRIV-01, OQ-007)
  status             text not null default 'NEW' check (status in ('NEW', 'PRINTING', 'COMPLETED', 'CANCELLED')),
  cancel_reason      text null check (cancel_reason is null or char_length(cancel_reason) <= 200),
  file_count         smallint not null check (file_count between 1 and 10),
  total_size_bytes   bigint not null check (total_size_bytes between 1 and 52428800),
  submitted_at       timestamptz not null default now(),
  first_listed_at    timestamptz null,
  first_viewed_at    timestamptz null,
  printing_at        timestamptz null,
  completed_at       timestamptz null,
  cancelled_at       timestamptz null,
  files_purged_at    timestamptz null,
  pii_scrubbed_at    timestamptz null,
  version            integer not null default 1,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, store_id),                                     -- target of composite FKs
  check (pii_scrubbed_at is not null or customer_phone ~ '^\+91[6-9][0-9]{9}$'),
  check (status <> 'COMPLETED' or completed_at is not null),
  check (status <> 'CANCELLED' or cancelled_at is not null)
);

create index orders_store_submitted_idx        on public.orders (store_id, submitted_at desc, id desc);   -- PRD §10.4
create index orders_store_status_submitted_idx on public.orders (store_id, status, submitted_at desc, id desc); -- PRD §10.4
create index orders_store_phone_idx            on public.orders (store_id, customer_phone);               -- ORD-12 search
create index orders_pii_scrub_idx              on public.orders (submitted_at) where pii_scrubbed_at is null;

create trigger orders_set_updated_at before update on public.orders
  for each row execute function private.set_updated_at();
```

### 5.2 `order_files`

```sql
create table public.order_files (
  id                 uuid primary key,                        -- pre-allocated file_id
  order_id           uuid not null,
  store_id           uuid not null,
  original_filename  text not null check (char_length(original_filename) between 1 and 180),
  extension          text not null check (extension in ('pdf', 'jpg', 'png')),
  mime_type          text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  file_size_bytes    bigint not null check (file_size_bytes between 1 and 20971520),
  storage_path       text not null unique,
  sort_index         smallint not null check (sort_index between 0 and 9),
  page_count         integer null,                            -- future: BL-005
  expires_at         timestamptz not null,
  claimed_until      timestamptz null,                        -- retention job claim lease
  deleted_at         timestamptz null,
  delete_attempts    smallint not null default 0,
  last_delete_error  text null,
  created_at         timestamptz not null default now(),
  foreign key (order_id, store_id) references public.orders (id, store_id) on delete cascade,
  unique (order_id, sort_index)
);

create index order_files_order_idx  on public.order_files (order_id);
create index order_files_expiry_idx on public.order_files (expires_at) where deleted_at is null;
```

### 5.3 `order_events`

```sql
create table public.order_events (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null,
  store_id             uuid not null,
  event_type           text not null
                       check (event_type in ('submitted', 'status_changed', 'viewed', 'files_expired', 'pii_scrubbed')),
  old_status           text null,
  new_status           text null,
  actor_type           text not null check (actor_type in ('customer', 'staff', 'system', 'admin')),
  actor_clerk_user_id  text null,
  note                 text null check (note is null or char_length(note) <= 200),
  created_at           timestamptz not null default now(),
  foreign key (order_id, store_id) references public.orders (id, store_id) on delete cascade,
  check (event_type <> 'status_changed' or (old_status is not null and new_status is not null)),
  check (actor_type <> 'staff' or actor_clerk_user_id is not null)
);

create index order_events_order_idx on public.order_events (order_id, created_at);
```

## 6. Platform operations (migration `0004`)

### 6.1 `audit_events`

```sql
create table public.audit_events (
  id                   uuid primary key default gen_random_uuid(),
  occurred_at          timestamptz not null default now(),
  actor_type           text not null check (actor_type in ('customer', 'staff', 'admin', 'system')),
  actor_clerk_user_id  text null,
  action               text not null,                 -- catalogue: 14-audit-logging-and-privacy-controls.md
  store_id             uuid null references public.stores (id) on delete set null,
  order_id             uuid null,
  file_id              uuid null,
  ip_hash              text null,
  request_id           text null,
  metadata             jsonb not null default '{}'::jsonb   -- never PII or document content
);

create index audit_events_store_time_idx  on public.audit_events (store_id, occurred_at desc);
create index audit_events_action_time_idx on public.audit_events (action, occurred_at desc);
create index audit_events_time_idx        on public.audit_events (occurred_at);
```

### 6.2 `rate_limit_counters`

```sql
create unlogged table public.rate_limit_counters (   -- unlogged: fast, loss on crash is harmless
  key           text not null,
  window_start  timestamptz not null,
  count         integer not null default 0,
  primary key (key, window_start)
);

create index rate_limit_counters_window_idx on public.rate_limit_counters (window_start);
```

### 6.3 `job_runs`

```sql
create table public.job_runs (
  id           uuid primary key default gen_random_uuid(),
  job_name     text not null,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz null,
  status       text not null default 'running' check (status in ('running', 'succeeded', 'partial', 'failed')),
  stats        jsonb not null default '{}'::jsonb,
  error        text null
);

create index job_runs_name_started_idx on public.job_runs (job_name, started_at desc);
```

## 7. Storage buckets (migration `0005`)

Buckets are created by migration, so every environment matches.

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-documents', 'customer-documents', false, 20971520,
        array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('store-logos', 'store-logos', true, 1048576,
        array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
```

No `storage.objects` policies are created for `anon` or `authenticated`. Access is only through the server (secret key) and signed URLs. Rationale and checks: [file storage design](07-file-storage-and-documents.md).

## 8. Mapping to PRD §10

| PRD table | Here | Differences |
| --- | --- | --- |
| `stores` (§10.1) | `stores` | + `public_phone_visible`, `status_reason`, `paused_at`, `suspended_at`, `timezone`, reserved `description`; − `public_code` (slug suffices) |
| `store_members` (§10.2) | `store_members` | + `email`, `display_name` (display snapshots), `updated_at`; one-owner unique index |
| `customers` (§10.3) | — | Not created; snapshot on the order (DEC-028) |
| `orders` (§10.4) | `orders` | + preferences columns, `cancel_reason`, counts, lifecycle timestamps, `first_listed_at`, `first_viewed_at`, `version`, `submission_id`, `privacy_notice_version`; − `customer_id` |
| `order_files` (§10.5) | `order_files` | + `extension`, `sort_index`, `claimed_until`, deletion bookkeeping; `storage_path` without filename (DEC-018) |
| `order_preferences` (§10.6) | columns on `orders` | DEC-019 |
| `order_events` (§10.7) | `order_events` | + `actor_type`, `note`; `new_status` nullable for non-status events |
| — | `submissions`, `audit_events`, `rate_limit_counters`, `job_runs`, `platform_admins`, `store_invitations` | DEC-020 |

## 9. Migration order

| # | File (indicative) | Contents | Phase / task |
| --- | --- | --- | --- |
| 0001 | `0001_foundation.sql` | Extensions, `private` schema, helper triggers, default privileges | P1-T01 |
| 0002 | `0002_store_management.sql` | `stores`, `store_members`, `platform_admins` | P1-T02 |
| 0003 | `0003_intake_and_orders.sql` | `submissions`, `orders`, `order_files`, `order_events` | P1-T03 |
| 0004 | `0004_platform_ops.sql` | `audit_events`, `rate_limit_counters`, `job_runs` | P1-T04 |
| 0005 | `0005_rls_grants_buckets.sql` | Enable RLS everywhere, revoke API-role grants, buckets | P1-T05 |
| 0006 | `0006_functions_core.sql` | `create_store_with_owner`, `generate_order_number`, `finalize_submission`, `transition_order_status`, `mark_order_viewed`, `mark_orders_listed`, `store_dashboard_stats`, `set_store_availability` + grants | P2-T01, P3-T10, P4-T10 |
| 0007 | `0007_rate_limit_and_retention.sql` | `rate_limit_hit`, `claim_expired_files`, `mark_files_deleted`, `record_file_delete_failure`, `abandon_stale_submissions`, `scrub_order_pii` | P5-T08, P5-T09 |
| 0008 | `0008_realtime_policy.sql` | `private.is_active_store_member`, `orders` SELECT grant + policy, publication | P5-T02 |
| 0009 | `0009_team_and_admin.sql` (P1) | `store_invitations`, `accept_store_invitation`, `admin_set_store_status` | P6-T01, P6-T08 |

Function bodies and RLS statements are in [functions & RLS](03-database-functions-and-rls.md). Migrations 0006–0009 may be split per phase; their order must be preserved.

## 10. Seed data (local and staging only)

| Seed | Purpose |
| --- | --- |
| Store A `alpha-xerox-test1` (owner `user_A_owner`, operator `user_A_operator`) | Tenant-isolation tests |
| Store B `bravo-prints-test2` (owner `user_B_owner`) | Tenant-isolation tests |
| Store C `paused-copy-test3` (status `paused`) and Store D `suspended-test4` (status `suspended`) | Availability tests |
| 30 orders across statuses for Store A, 5 for Store B, with tiny sample PDFs/PNGs | Dashboard and pagination tests |
| Platform admin `user_admin` | Admin tests (P1) |

Seed files never run against production.
