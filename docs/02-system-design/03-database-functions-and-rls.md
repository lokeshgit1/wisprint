# Database Functions, RLS and Grants

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6.3, §9.3, §10, §11.2, §11.7, §11.8, §18.3 · **Related:** [ADR-0003](../01-architecture/adr/ADR-0003-server-side-authorization-with-rls-defense-in-depth.md) · [ADR-0011](../01-architecture/adr/ADR-0011-data-access-supabase-js-and-postgres-functions.md) · [Database schema](02-database-schema.md) · [Error handling](11-validation-and-error-handling.md)

The SQL here is a **sketch at implementation quality**: it is meant to be pasted into migrations and then tested. Integration tests (TC-INT-…) and pgTAP tests (RLS-T…) are the arbiter. If the migrations differ from this document, fix the document in the same PR.

## 1. Rules for every function

| Rule | Why |
| --- | --- |
| `security invoker` (except the RLS helper in §7.2) | Called by `service_role` through `.rpc()`; never needs elevated rights |
| `set search_path = ''`; every name schema-qualified | Prevents search-path hijacking |
| Tenant functions take `p_store_id` and filter by it | Defense in depth against a forgotten predicate in TypeScript |
| Errors: `raise exception using errcode = 'P0001', message = '<APP_ERROR_CODE>' [, detail = …]` | Mapped centrally to `AppError` (§8) |
| Output columns prefixed `r_` | Avoids PL/pgSQL name clashes with table columns |
| Retention durations are **parameters**, not literals | Canonical values live once, in [configuration](15-configuration-and-feature-flags.md) |
| Ends with `revoke execute … from public, anon, authenticated; grant execute … to service_role;` | [ADR-0003](../01-architecture/adr/ADR-0003-server-side-authorization-with-rls-defense-in-depth.md) |

## 2. Function catalogue

| Function | Called by | Kind | Task |
| --- | --- | --- | --- |
| `private.random_string(alphabet, length)` | Other functions | helper | P2-T01 |
| `private.is_allowed_transition(from, to)` | `transition_order_status` | helper | P4-T10 |
| `public.generate_order_number()` | `finalize_submission` | helper | P3-T10 |
| `public.create_store_with_owner(…)` | Onboarding server action | write | P2-T01 |
| `public.set_store_availability(…)` (P1) | Settings server action | write | P2-T09 |
| `public.finalize_submission(…)` | `POST …/finalize` | write | P3-T10 |
| `public.mark_orders_listed(…)` | `POST /api/dashboard/orders/seen` | write | P4-T01 |
| `public.mark_order_viewed(…)` | `POST …/orders/{id}/viewed` | write | P4-T05 |
| `public.transition_order_status(…)` | `PATCH …/orders/{id}/status` | write | P4-T10 |
| `public.store_dashboard_stats(…)` | `GET /api/dashboard/stats` | read | P4-T13 |
| `public.rate_limit_hit(…)` | Rate limiter | write | P5-T08 |
| `public.claim_expired_files(…)` | Cron `expire-files` | write | P5-T09 |
| `public.mark_files_deleted(…)` / `public.record_file_delete_failure(…)` | Cron `expire-files` | write | P5-T09 |
| `public.abandon_stale_submissions(…)` | Cron `abandon-submissions` | write | P5-T09 |
| `public.scrub_order_pii(…)` | Cron `scrub-order-pii` | write | P5-T09 |
| `private.is_active_store_member(store_id)` | RLS policy (realtime) | security definer | P5-T02 |
| `public.accept_store_invitation(…)` (P1) | Invite acceptance | write | P6-T03 |
| `public.admin_set_store_status(…)` (P1) | Admin suspend / reactivate | write | P6-T08 |

Simple single-row reads and writes use supabase-js directly. Examples: profile update, audit insert, submission insert, `objects_cleaned_at` update, Clerk webhook membership disable.

## 3. Helpers

```sql
create or replace function private.random_string(p_alphabet text, p_length integer)
returns text
language plpgsql volatile
set search_path = ''
as $$
declare
  v_bytes  bytea := extensions.gen_random_bytes(p_length);
  v_result text  := '';
begin
  -- 32-symbol alphabets: 256 % 32 = 0, so there is no modulo bias.
  for i in 0 .. p_length - 1 loop
    v_result := v_result || substr(p_alphabet, (get_byte(v_bytes, i) % char_length(p_alphabet)) + 1, 1);
  end loop;
  return v_result;
end $$;

create or replace function private.is_allowed_transition(p_from text, p_to text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select (p_from, p_to) in (
    ('NEW', 'PRINTING'), ('NEW', 'COMPLETED'), ('NEW', 'CANCELLED'),
    ('PRINTING', 'COMPLETED'), ('PRINTING', 'CANCELLED')
  );
$$;

create or replace function public.generate_order_number()
returns text
language sql volatile
set search_path = ''
as $$
  select 'XR-' || private.random_string('0123456789ABCDEFGHJKMNPQRSTVWXYZ', 6);
$$;
```

The same transition table exists in TypeScript (`src/lib/domain/orderStatus.ts`) for UI and early validation. TC-UNIT-06 asserts that the two tables are identical.

## 4. Write functions

### 4.1 `create_store_with_owner`

```sql
create or replace function public.create_store_with_owner(
  p_owner_clerk_user_id  text,
  p_owner_email          text,
  p_owner_display_name   text,
  p_name                 text,
  p_phone                text,
  p_address              text,
  p_slug_base            text            -- slugifyStoreName(name), computed in TypeScript (TC-UNIT-04)
)
returns table (r_store_id uuid, r_slug text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_store_id   uuid;
  v_slug       text;
  v_constraint text;
begin
  if p_slug_base !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug_base) not between 3 and 40 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'slugBase';
  end if;

  for v_attempt in 1 .. 5 loop
    v_slug := p_slug_base || '-' || private.random_string('0123456789abcdefghjkmnpqrstvwxyz', 4);
    begin
      insert into public.stores (slug, name, phone, address, owner_clerk_user_id)
      values (v_slug, btrim(p_name), p_phone, btrim(p_address), p_owner_clerk_user_id)
      returning id into v_store_id;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'stores_one_per_owner_uidx' then
        raise exception using errcode = 'P0001', message = 'STORE_ALREADY_EXISTS';
      elsif v_attempt = 5 then
        raise exception using errcode = 'P0001', message = 'SLUG_GENERATION_FAILED';
      end if;
    end;
  end loop;

  insert into public.store_members (store_id, clerk_user_id, role, status, email, display_name)
  values (v_store_id, p_owner_clerk_user_id, 'owner', 'active', lower(p_owner_email), p_owner_display_name);

  insert into public.audit_events (actor_type, actor_clerk_user_id, action, store_id, metadata)
  values ('staff', p_owner_clerk_user_id, 'store.created', v_store_id, jsonb_build_object('slug', v_slug));

  return query select v_store_id, v_slug;
end $$;
```

Tests: TC-INT-02 (happy path; second store refused; slug collision retry forced with a stubbed suffix) and TC-UNIT-04.

### 4.2 `set_store_availability` (P1)

```sql
create or replace function public.set_store_availability(
  p_store_id uuid, p_status text, p_actor_clerk_user_id text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current text;
begin
  if p_status not in ('active', 'paused') then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'status';
  end if;

  select s.status into v_current from public.stores s where s.id = p_store_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  elsif v_current = 'suspended' then
    raise exception using errcode = 'P0001', message = 'STORE_SUSPENDED';
  elsif v_current = p_status then
    return v_current;                                  -- idempotent
  end if;

  update public.stores s
     set status = p_status,
         paused_at = case when p_status = 'paused' then now() end
   where s.id = p_store_id;

  insert into public.audit_events (actor_type, actor_clerk_user_id, action, store_id, metadata)
  values ('staff', p_actor_clerk_user_id, 'store.availability_changed', p_store_id,
          jsonb_build_object('from', v_current, 'to', p_status));

  return p_status;
end $$;
```

### 4.3 `finalize_submission`

The caller has already verified every object in storage: existence, size and magic bytes ([submission flow](05-customer-submission-flow.md)). This function makes the order exist **atomically**.

```sql
create or replace function public.finalize_submission(
  p_submission_id          uuid,
  p_idempotency_key        uuid,
  p_client_fill_ms         integer,
  p_active_file_ttl_hours  integer        -- 168 (7-day cap, DEC-021)
)
returns table (r_order_id uuid, r_order_number text, r_submitted_at timestamptz,
               r_file_count integer, r_replayed boolean)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sub          public.submissions%rowtype;
  v_order        public.orders%rowtype;
  v_store_status text;
  v_constraint   text;
begin
  if p_active_file_ttl_hours is null or p_active_file_ttl_hours not between 1 and 720 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'ttl';
  end if;

  select * into v_sub from public.submissions s where s.id = p_submission_id for update;
  if not found or v_sub.idempotency_key <> p_idempotency_key then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';     -- no hint which part was wrong
  end if;

  if v_sub.status = 'finalized' then                                     -- idempotent replay
    return query
      select o.id, o.order_number, o.submitted_at, o.file_count::integer, true
        from public.orders o
       where o.id = v_sub.order_id;
    return;
  end if;

  -- Finalize is accepted until the submission would be abandoned (expires_at + 1 h = created_at + 3 h).
  if v_sub.status <> 'pending' or now() > v_sub.expires_at + interval '1 hour' then
    raise exception using errcode = 'P0001', message = 'SUBMISSION_EXPIRED';
  end if;

  select st.status into v_store_status from public.stores st where st.id = v_sub.store_id for share;
  if v_store_status = 'paused' then
    raise exception using errcode = 'P0001', message = 'STORE_PAUSED';
  elsif v_store_status is distinct from 'active' then
    raise exception using errcode = 'P0001', message = 'STORE_UNAVAILABLE';
  end if;

  for v_attempt in 1 .. 5 loop
    begin
      insert into public.orders (
        id, order_number, store_id, submission_id,
        customer_name, customer_phone, instructions,
        print_mode, copies, sides, privacy_notice_version, file_count, total_size_bytes)
      values (
        v_sub.order_id, public.generate_order_number(), v_sub.store_id, v_sub.id,
        v_sub.customer_name, v_sub.customer_phone, v_sub.instructions,
        v_sub.print_mode, v_sub.copies, v_sub.sides, v_sub.privacy_notice_version,
        v_sub.file_count, v_sub.total_size_bytes)
      returning * into v_order;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint <> 'orders_order_number_key' then
        raise;
      elsif v_attempt = 5 then
        raise exception using errcode = 'P0001', message = 'ORDER_NUMBER_GENERATION_FAILED';
      end if;
    end;
  end loop;

  insert into public.order_files (
    id, order_id, store_id, original_filename, extension, mime_type,
    file_size_bytes, storage_path, sort_index, expires_at)
  select (f ->> 'file_id')::uuid, v_order.id, v_order.store_id,
         f ->> 'original_filename', f ->> 'ext', f ->> 'mime_type',
         (f ->> 'size_bytes')::bigint, f ->> 'storage_path', (f ->> 'sort_index')::smallint,
         v_order.submitted_at + make_interval(hours => p_active_file_ttl_hours)
    from jsonb_array_elements(v_sub.file_manifest) as f;

  insert into public.order_events (order_id, store_id, event_type, new_status, actor_type)
  values (v_order.id, v_order.store_id, 'submitted', 'NEW', 'customer');

  update public.submissions s
     set status = 'finalized', finalized_at = now(), client_fill_ms = p_client_fill_ms,
         failure_code = null, customer_name = null, customer_phone = null, instructions = null
   where s.id = v_sub.id;

  return query select v_order.id, v_order.order_number, v_order.submitted_at,
                      v_order.file_count::integer, false;
end $$;
```

| Concurrency case | Outcome |
| --- | --- |
| Two finalize calls race (double tap, retry after a lost response) | The second waits on `for update`, then sees `finalized` and returns the same receipt with `r_replayed = true` (TC-INT-06) |
| Cron abandons while finalize runs | Finalize holds the row lock; the cron `update … where status = 'pending'` re-checks after the lock and skips the row |
| Store paused between intent and finalize | `STORE_PAUSED`; uploaded objects are removed when the submission is abandoned (TC-INT-16) |

### 4.4 `transition_order_status`

```sql
create or replace function public.transition_order_status(
  p_store_id                 uuid,
  p_order_id                 uuid,
  p_expected_status          text,
  p_new_status               text,
  p_actor_clerk_user_id      text,
  p_cancel_reason            text,       -- only used for CANCELLED
  p_terminal_file_ttl_hours  integer     -- 72 for COMPLETED, 24 for CANCELLED, null otherwise
)
returns table (r_order_id uuid, r_status text, r_version integer, r_updated_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order  public.orders%rowtype;
  v_reason text := nullif(btrim(coalesce(p_cancel_reason, '')), '');
begin
  if p_new_status in ('COMPLETED', 'CANCELLED')
     and (p_terminal_file_ttl_hours is null or p_terminal_file_ttl_hours not between 1 and 720) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'ttl';
  end if;

  select * into v_order
    from public.orders o
   where o.id = p_order_id and o.store_id = p_store_id
   for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;

  if v_order.status <> p_expected_status then
    raise exception using errcode = 'P0001', message = 'STATUS_CONFLICT', detail = v_order.status;
  end if;

  if not private.is_allowed_transition(v_order.status, p_new_status) then
    raise exception using errcode = 'P0001', message = 'INVALID_TRANSITION';
  end if;

  update public.orders o
     set status        = p_new_status,
         version       = o.version + 1,
         printing_at   = case when p_new_status = 'PRINTING'  then now() else o.printing_at  end,
         completed_at  = case when p_new_status = 'COMPLETED' then now() else o.completed_at end,
         cancelled_at  = case when p_new_status = 'CANCELLED' then now() else o.cancelled_at end,
         cancel_reason = case when p_new_status = 'CANCELLED' then v_reason else o.cancel_reason end
   where o.id = p_order_id
  returning * into v_order;

  insert into public.order_events (order_id, store_id, event_type, old_status, new_status,
                                   actor_type, actor_clerk_user_id, note)
  values (v_order.id, v_order.store_id, 'status_changed', p_expected_status, p_new_status,
          'staff', p_actor_clerk_user_id,
          case when p_new_status = 'CANCELLED' then v_reason end);

  if p_new_status in ('COMPLETED', 'CANCELLED') then
    update public.order_files f
       set expires_at = least(
             now() + make_interval(hours => p_terminal_file_ttl_hours),
             v_order.submitted_at + interval '7 days'
           )
     where f.order_id = v_order.id and f.store_id = v_order.store_id and f.deleted_at is null;
  end if;

  return query select v_order.id, v_order.status, v_order.version, v_order.updated_at;
end $$;
```

Two staff members acting on the same order: the first wins, and the second gets `STATUS_CONFLICT` with the current status in `detail`. The UI shows who changed it, taken from history, and refreshes (TC-INT-10, TC-EDGE-15). State rules: [order lifecycle](06-order-lifecycle-state-machine.md).

### 4.5 `mark_order_viewed` and `mark_orders_listed`

```sql
create or replace function public.mark_order_viewed(
  p_store_id uuid, p_order_id uuid, p_actor_clerk_user_id text)
returns boolean                                       -- true only on the first view
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.orders o
     set first_viewed_at = now()
   where o.id = p_order_id and o.store_id = p_store_id and o.first_viewed_at is null
  returning o.id into v_id;

  if v_id is null then
    if not exists (select 1 from public.orders o where o.id = p_order_id and o.store_id = p_store_id) then
      raise exception using errcode = 'P0001', message = 'NOT_FOUND';
    end if;
    return false;
  end if;

  insert into public.order_events (order_id, store_id, event_type, actor_type, actor_clerk_user_id)
  values (p_order_id, p_store_id, 'viewed', 'staff', p_actor_clerk_user_id);
  return true;
end $$;

create or replace function public.mark_orders_listed(p_store_id uuid, p_order_ids uuid[])
returns integer
language sql
security invoker
set search_path = ''
as $$
  with upd as (
    update public.orders o
       set first_listed_at = now()
     where o.store_id = p_store_id
       and o.id = any (p_order_ids)
       and o.first_listed_at is null
    returning 1
  )
  select count(*)::integer from upd;
$$;
```

`mark_orders_listed` ignores IDs from other stores silently: it reveals nothing and changes nothing. The route caps the array at 50 IDs.

## 5. Read functions

### 5.1 `store_dashboard_stats`

"Today" means local midnight in `stores.timezone` up to now.

```sql
create or replace function public.store_dashboard_stats(p_store_id uuid)
returns table (r_new integer, r_new_unviewed integer, r_printing integer,
               r_completed_today integer, r_cancelled_today integer,
               r_received_today integer, r_day_start timestamptz)
language sql stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select (date_trunc('day', now() at time zone s.timezone) at time zone s.timezone) as local_midnight
      from public.stores s
     where s.id = p_store_id
  )
  select
    (count(o.id) filter (where o.status = 'NEW'))::integer,
    (count(o.id) filter (where o.status = 'NEW' and o.first_viewed_at is null))::integer,
    (count(o.id) filter (where o.status = 'PRINTING'))::integer,
    (count(o.id) filter (where o.completed_at >= b.local_midnight))::integer,
    (count(o.id) filter (where o.cancelled_at >= b.local_midnight))::integer,
    (count(o.id) filter (where o.submitted_at >= b.local_midnight))::integer,
    b.local_midnight
  from bounds b
  left join public.orders o
         on o.store_id = p_store_id
        and (o.status in ('NEW', 'PRINTING')
             or o.submitted_at >= b.local_midnight
             or o.completed_at >= b.local_midnight
             or o.cancelled_at >= b.local_midnight)
  group by b.local_midnight;
$$;
```

## 6. Platform functions

### 6.1 `rate_limit_hit` (fixed window)

```sql
create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer, p_max integer)
returns table (r_allowed boolean, r_count integer, r_retry_after_seconds integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_window_start timestamptz :=
    to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count integer;
begin
  insert into public.rate_limit_counters as c (key, window_start, count)
  values (p_key, v_window_start, 1)
  on conflict (key, window_start) do update set count = c.count + 1
  returning c.count into v_count;

  return query select
    v_count <= p_max,
    v_count,
    greatest(1, ceil(extract(epoch from
      (v_window_start + make_interval(secs => p_window_seconds) - now())))::integer);
end $$;
```

The caller records a `rate_limit.exceeded` audit event only when `r_count = p_max + 1`, the first rejection in a window. This keeps the audit table small under attack ([rate limiting](13-rate-limiting-and-abuse.md)).

### 6.2 Retention functions

```sql
create or replace function public.claim_expired_files(
  p_limit integer, p_lease_seconds integer, p_max_attempts integer)
returns table (r_file_id uuid, r_order_id uuid, r_store_id uuid,
               r_storage_path text, r_delete_attempts smallint)
language sql
security invoker
set search_path = ''
as $$
  with candidates as (
    select f.id
      from public.order_files f
     where f.deleted_at is null
       and f.expires_at <= now()
       and (f.claimed_until is null or f.claimed_until < now())
       and f.delete_attempts < p_max_attempts
     order by f.expires_at
     limit p_limit
     for update skip locked
  )
  update public.order_files f
     set claimed_until = now() + make_interval(secs => p_lease_seconds)
    from candidates c
   where f.id = c.id
  returning f.id, f.order_id, f.store_id, f.storage_path, f.delete_attempts;
$$;

create or replace function public.mark_files_deleted(p_file_ids uuid[])
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.order_files f
     set deleted_at = now(), claimed_until = null
   where f.id = any (p_file_ids) and f.deleted_at is null;
  get diagnostics v_count = row_count;

  -- Orders whose last file just went: stamp them and record history (triggers a realtime UPDATE).
  with purged as (
    update public.orders o
       set files_purged_at = now()
     where o.id in (select distinct f.order_id from public.order_files f where f.id = any (p_file_ids))
       and o.files_purged_at is null
       and not exists (select 1 from public.order_files f2
                        where f2.order_id = o.id and f2.deleted_at is null)
    returning o.id, o.store_id
  )
  insert into public.order_events (order_id, store_id, event_type, actor_type)
  select p.id, p.store_id, 'files_expired', 'system' from purged p;

  return v_count;
end $$;

create or replace function public.record_file_delete_failure(p_file_ids uuid[], p_error text)
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.order_files f
     set delete_attempts = f.delete_attempts + 1,
         last_delete_error = left(p_error, 500),
         claimed_until = null
   where f.id = any (p_file_ids) and f.deleted_at is null;
$$;

create or replace function public.abandon_stale_submissions(p_older_than_minutes integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.submissions s
     set status = 'abandoned', customer_name = null, customer_phone = null, instructions = null
   where s.status = 'pending'
     and s.created_at < now() - make_interval(mins => p_older_than_minutes);
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create or replace function public.scrub_order_pii(p_older_than_days integer, p_limit integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  with target as (
    select o.id
      from public.orders o
     where o.pii_scrubbed_at is null
       and o.submitted_at < now() - make_interval(days => p_older_than_days)
     order by o.submitted_at
     limit p_limit
     for update skip locked
  ), scrubbed as (
    update public.orders o
       set customer_name = '[removed]', customer_phone = '', instructions = null,
           cancel_reason = null, pii_scrubbed_at = now()
      from target t
     where o.id = t.id
    returning o.id, o.store_id
  ), cleared_notes as (
    update public.order_events e
       set note = null
      from scrubbed s
     where e.order_id = s.id and e.note is not null
    returning 1
  )
  insert into public.order_events (order_id, store_id, event_type, actor_type)
  select s.id, s.store_id, 'pii_scrubbed', 'system' from scrubbed s;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
```

How the job uses these functions (batching, time budget, Storage API calls): [jobs & retention](12-background-jobs-and-retention.md).

### 6.3 P1 functions

```sql
create or replace function public.accept_store_invitation(
  p_token_hash text, p_clerk_user_id text, p_verified_emails text[], p_display_name text)
returns table (r_store_id uuid, r_role text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_inv public.store_invitations%rowtype;
begin
  select * into v_inv from public.store_invitations i where i.token_hash = p_token_hash for update;
  if not found or v_inv.status <> 'pending' or v_inv.expires_at < now() then
    raise exception using errcode = 'P0001', message = 'INVITATION_INVALID';
  end if;

  if not exists (select 1 from unnest(p_verified_emails) e where lower(e) = v_inv.email) then
    raise exception using errcode = 'P0001', message = 'INVITATION_EMAIL_MISMATCH';
  end if;

  insert into public.store_members (store_id, clerk_user_id, role, status, email, display_name)
  values (v_inv.store_id, p_clerk_user_id, 'operator', 'active', v_inv.email, p_display_name)
  on conflict (store_id, clerk_user_id) do update
     set status = 'active', email = excluded.email, display_name = excluded.display_name
   where public.store_members.role <> 'owner';     -- never downgrade or touch the owner

  update public.store_invitations i
     set status = 'accepted', accepted_by_clerk_user_id = p_clerk_user_id
   where i.id = v_inv.id;

  insert into public.audit_events (actor_type, actor_clerk_user_id, action, store_id, metadata)
  values ('staff', p_clerk_user_id, 'member.joined', v_inv.store_id,
          jsonb_build_object('invitationId', v_inv.id, 'role', 'operator'));

  return query select v_inv.store_id, 'operator'::text;
end $$;

create or replace function public.admin_set_store_status(
  p_store_id uuid, p_action text, p_reason text, p_admin_clerk_user_id text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current text;
begin
  if p_action not in ('suspend', 'reactivate')
     or (p_action = 'suspend' and (p_reason is null or char_length(btrim(p_reason)) not between 5 and 300)) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED';
  end if;

  select s.status into v_current from public.stores s where s.id = p_store_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;

  if p_action = 'suspend' then
    update public.stores s
       set status = 'suspended', suspended_at = now(), status_reason = btrim(p_reason)
     where s.id = p_store_id;
  else
    update public.stores s
       set status = 'active', suspended_at = null, paused_at = null, status_reason = null
     where s.id = p_store_id;
  end if;

  insert into public.audit_events (actor_type, actor_clerk_user_id, action, store_id, metadata)
  values ('admin', p_admin_clerk_user_id,
          case when p_action = 'suspend' then 'admin.store_suspended' else 'admin.store_reactivated' end,
          p_store_id, jsonb_build_object('from', v_current, 'reason', p_reason));

  return case when p_action = 'suspend' then 'suspended' else 'active' end;
end $$;
```

An expired invitation keeps `status = 'pending'` in the row. Any `pending` row with `expires_at < now()` is shown and treated as **expired**. A raised exception would roll back a status update anyway.

## 7. RLS and privileges

### 7.1 Migration `0005`: RLS everywhere, API roles closed

```sql
alter table public.stores              enable row level security;
alter table public.store_members       enable row level security;
alter table public.platform_admins     enable row level security;
alter table public.submissions         enable row level security;
alter table public.orders              enable row level security;
alter table public.order_files         enable row level security;
alter table public.order_events        enable row level security;
alter table public.audit_events        enable row level security;
alter table public.rate_limit_counters enable row level security;
alter table public.job_runs            enable row level security;
-- store_invitations (P1) gets the same statement in migration 0009.

revoke all     on all tables    in schema public from anon, authenticated;
revoke all     on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant  execute on all functions in schema public to service_role;
```

`FORCE ROW LEVEL SECURITY` is deliberately **not** used. The table owner (`postgres`) must bypass RLS inside the security-definer helper below. `service_role` bypasses RLS anyway, through its `BYPASSRLS` attribute.

### 7.2 Migration `0008`: the one realtime policy

```sql
create or replace function private.is_active_store_member(p_store_id uuid)
returns boolean
language sql stable
security definer                     -- reads store_members, which authenticated cannot
set search_path = ''
as $$
  select exists (
    select 1
      from public.store_members m
     where m.store_id = p_store_id
       and m.clerk_user_id = (auth.jwt() ->> 'sub')
       and m.status = 'active'
  );
$$;

revoke all on function private.is_active_store_member(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_active_store_member(uuid) to authenticated;

-- Column-level grant keeps PII out of realtime payloads and PostgREST (verify at P5-T03;
-- fallback: table-level SELECT, which is still limited to the member's own store).
grant select (id, store_id, status, submitted_at, updated_at, version, first_viewed_at, files_purged_at)
  on public.orders to authenticated;

create policy orders_select_active_members
  on public.orders
  for select
  to authenticated
  using (private.is_active_store_member(store_id));

alter publication supabase_realtime add table public.orders;
```

| Design point | Reason |
| --- | --- |
| The policy does not check `stores.status` | Suspended stores can still process existing orders (DEC-038), so realtime stays on |
| Disabled member → `is_active_store_member` = false | Realtime stops on that member's next token refresh, at most about 60 s (TEAM-03) |
| Clerk `sub` (`user_…`) compared as text | Clerk IDs are not UUIDs. Never use `auth.uid()` (PRD §9.3) |
| No INSERT/UPDATE/DELETE grants or policies | Browsers never write through PostgREST |

### 7.3 Storage

- `customer-documents`: **no** `storage.objects` policies. The server (secret key) creates signed upload and read URLs only after authorisation.
- `store-logos`: a public bucket. Reads go through public URLs, which need no policy. Uploads happen only from the server.
- Why policy-free works: signed upload URLs carry their own token, and the storage server validates them without RLS ([file storage](07-file-storage-and-documents.md)).

## 8. Error mapping

| SQL message | `AppError` code | HTTP |
| --- | --- | --- |
| `NOT_FOUND` | `NOT_FOUND` | 404 |
| `VALIDATION_FAILED` | `VALIDATION_FAILED` | 400 |
| `STORE_ALREADY_EXISTS` | `STORE_ALREADY_EXISTS` | 409 |
| `STORE_PAUSED` | `STORE_PAUSED` | 409 |
| `STORE_UNAVAILABLE` | `STORE_UNAVAILABLE` | 409 |
| `STORE_SUSPENDED` | `STORE_SUSPENDED` | 403 |
| `SUBMISSION_EXPIRED` | `SUBMISSION_EXPIRED` | 410 |
| `STATUS_CONFLICT` (detail = current status) | `STATUS_CONFLICT` (`details.currentStatus`) | 409 |
| `INVALID_TRANSITION` | `INVALID_TRANSITION` | 422 |
| `INVITATION_INVALID` / `INVITATION_EMAIL_MISMATCH` | same | 410 / 403 |
| `SLUG_GENERATION_FAILED`, `ORDER_NUMBER_GENERATION_FAILED`, `SLUG_IMMUTABLE`, any other SQLSTATE | `INTERNAL` (original logged, never returned) | 500 |

Mapping code: `src/server/infra/dbErrors.ts`. Full catalogue: [validation & errors](11-validation-and-error-handling.md#5-error-catalogue).

## 9. RLS and privilege tests

pgTAP files in `supabase/tests/`, run by `supabase test db` in CI ([ADR-0014](../01-architecture/adr/ADR-0014-testing-stack.md)). Each test runs inside a transaction:

```sql
begin;
select plan(3);
set local role authenticated;
set local request.jwt.claims = '{"sub":"user_A_owner","role":"authenticated"}';
select is((select count(*) from public.orders where store_id <> :'store_a_id')::int, 0, 'A sees no B orders');
select throws_ok('select * from public.order_files', '42501', null, 'no grant on order_files');
select throws_ok($$ select public.finalize_submission(gen_random_uuid(), gen_random_uuid(), 0, 168) $$,
                 '42501', null, 'authenticated cannot execute RPC');
select * from finish();
rollback;
```

| ID | Assertion | Maps to |
| --- | --- | --- |
| RLS-T1 | `anon` gets `42501` (permission denied) on SELECT from every `public` table | TC-ISO-07 |
| RLS-T2 | `anon` cannot execute any `public` function | TC-ISO-07 |
| RLS-T3 | `authenticated` as `user_A_owner` sees only Store A orders, and only the granted columns | TC-ISO-08 |
| RLS-T4 | `authenticated` cannot read `order_files`, `stores`, `store_members`, `submissions`, `audit_events` | TC-ISO-07 |
| RLS-T5 | A disabled member sees zero orders | TC-ISO-09 |
| RLS-T6 | `authenticated` cannot INSERT/UPDATE/DELETE `orders` | TC-ISO-07 |
| RLS-T7 | `anon`/`authenticated` cannot select or insert `storage.objects` in `customer-documents` | TC-INT-07 |
| RLS-T8 | A token with an unknown `sub` sees zero orders | TC-ISO-08 |
| RLS-T9 | `authenticated` cannot execute any `public` function | TC-ISO-07 |
| RLS-T10 | Catalogue: every table in `public` has `relrowsecurity = true` | TC-ISO-07 |
| RLS-T11 | Catalogue: no `public` function is executable by `anon`/`authenticated` (`has_function_privilege`) | TC-ISO-07 |

RLS-T10 and RLS-T11 stop a future migration from adding an unprotected table or function.
