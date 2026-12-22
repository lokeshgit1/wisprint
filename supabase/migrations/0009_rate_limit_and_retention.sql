-- Phase 5: Atomic rate limiter & scheduled retention / cleanup RPCs

create or replace function public.rate_limit_hit(
  p_key             text,
  p_window_seconds  integer,
  p_max             integer
)
returns table (r_allowed boolean, r_count integer, r_retry_after_s integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_window       integer := greatest(coalesce(p_window_seconds, 60), 1);
  v_max          integer := greatest(coalesce(p_max, 1), 1);
  v_bucket_epoch bigint;
  v_window_start timestamptz;
  v_reset_at     timestamptz;
  v_count        integer;
  v_retry_s      integer;
begin
  if p_key is null or char_length(btrim(p_key)) = 0 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'rate_limit_key';
  end if;

  v_bucket_epoch := (floor(extract(epoch from now()) / v_window)::bigint) * v_window;
  v_window_start := to_timestamp(v_bucket_epoch);
  v_reset_at := v_window_start + make_interval(secs => v_window);

  insert into public.rate_limit_counters (key, window_start, count)
  values (p_key, v_window_start, 1)
  on conflict (key, window_start) do update
    set count = public.rate_limit_counters.count + 1
  returning count into v_count;

  v_retry_s := greatest(1, ceil(extract(epoch from (v_reset_at - now())))::integer);

  r_allowed := (v_count <= v_max);
  r_count := v_count;
  r_retry_after_s := case when v_count <= v_max then 0 else v_retry_s end;
  return next;
end $$;

create or replace function public.claim_expired_files(
  p_limit         integer default 500,
  p_lease_seconds integer default 600,
  p_max_attempts  integer default 5
)
returns table (
  r_file_id         uuid,
  r_order_id        uuid,
  r_store_id        uuid,
  r_storage_path    text,
  r_delete_attempts smallint
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_limit        integer := greatest(1, least(coalesce(p_limit, 500), 1000));
  v_lease_s      integer := greatest(30, least(coalesce(p_lease_seconds, 600), 3600));
  v_max_attempts integer := greatest(1, least(coalesce(p_max_attempts, 5), 20));
begin
  return query
  with candidates as (
    select f.id
      from public.order_files f
     where f.deleted_at is null
       and f.expires_at <= now()
       and f.delete_attempts < v_max_attempts
       and (f.claimed_until is null or f.claimed_until < now())
     order by f.expires_at asc
     limit v_limit
       for update skip locked
  ),
  updated as (
    update public.order_files f
       set claimed_until = now() + make_interval(secs => v_lease_s)
      from candidates c
     where f.id = c.id
    returning f.id, f.order_id, f.store_id, f.storage_path, f.delete_attempts
  )
  select u.id, u.order_id, u.store_id, u.storage_path, u.delete_attempts
    from updated u;
end $$;

create or replace function public.mark_files_deleted(
  p_file_ids uuid[]
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_deleted_count integer := 0;
  v_purged_order  record;
begin
  if p_file_ids is null or cardinality(p_file_ids) = 0 then
    return 0;
  end if;

  with marked as (
    update public.order_files f
       set deleted_at = now(),
           claimed_until = null,
           last_delete_error = null
     where f.id = any(p_file_ids)
       and f.deleted_at is null
    returning f.id, f.order_id, f.store_id
  ),
  affected_orders as (
    select distinct m.order_id, m.store_id
      from marked m
  ),
  newly_purged as (
    update public.orders o
       set files_purged_at = now()
      from affected_orders ao
     where o.id = ao.order_id
       and o.store_id = ao.store_id
       and o.files_purged_at is null
       and not exists (
         select 1
           from public.order_files remaining
          where remaining.order_id = o.id
            and remaining.deleted_at is null
       )
    returning o.id as order_id, o.store_id
  )
  insert into public.order_events (order_id, store_id, event_type, actor_type, note)
  select np.order_id, np.store_id, 'files_expired', 'system', 'files deleted on schedule'
    from newly_purged np;

  select count(*)::integer into v_deleted_count
    from public.order_files f
   where f.id = any(p_file_ids)
     and f.deleted_at is not null;

  return coalesce(v_deleted_count, 0);
end $$;

create or replace function public.record_file_delete_failure(
  p_file_ids uuid[],
  p_error    text
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_updated integer := 0;
begin
  if p_file_ids is null or cardinality(p_file_ids) = 0 then
    return 0;
  end if;

  update public.order_files f
     set delete_attempts = f.delete_attempts + 1,
         claimed_until = null,
         last_delete_error = left(coalesce(nullif(btrim(p_error), ''), 'storage_delete_failed'), 500)
   where f.id = any(p_file_ids)
     and f.deleted_at is null;

  get diagnostics v_updated = row_count;
  return coalesce(v_updated, 0);
end $$;

create or replace function public.abandon_stale_submissions(
  p_stale_minutes integer default 30,
  p_limit         integer default 500
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_stale_mins integer := greatest(1, least(coalesce(p_stale_minutes, 30), 1440));
  v_limit      integer := greatest(1, least(coalesce(p_limit, 500), 1000));
  v_updated    integer := 0;
begin
  with candidates as (
    select s.id
      from public.submissions s
     where s.status = 'pending'
       and (
         s.expires_at <= now()
         or s.created_at <= now() - make_interval(mins => v_stale_mins)
       )
     order by s.created_at asc
     limit v_limit
       for update skip locked
  )
  update public.submissions s
     set status = 'abandoned',
         failure_code = coalesce(s.failure_code, 'STALE_PENDING_ABANDONED')
    from candidates c
   where s.id = c.id;

  get diagnostics v_updated = row_count;
  return coalesce(v_updated, 0);
end $$;

create or replace function public.scrub_order_pii(
  p_retention_days integer default 90,
  p_limit          integer default 500
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_days    integer := greatest(1, least(coalesce(p_retention_days, 90), 3650));
  v_limit   integer := greatest(1, least(coalesce(p_limit, 500), 1000));
  v_scrubbed integer := 0;
begin
  with candidates as (
    select o.id
      from public.orders o
     where o.pii_scrubbed_at is null
       and o.status in ('COMPLETED', 'CANCELLED')
       and o.submitted_at < now() - make_interval(days => v_days)
       and not exists (
         select 1
           from public.order_files f
          where f.order_id = o.id
            and f.deleted_at is null
       )
     order by o.submitted_at asc
     limit v_limit
       for update skip locked
  ),
  scrubbed_orders as (
    update public.orders o
       set customer_name = '[scrubbed]',
           customer_phone = '[scrubbed]',
           instructions = null,
           cancel_reason = null,
           pii_scrubbed_at = now()
      from candidates c
     where o.id = c.id
    returning o.id, o.store_id, o.submission_id
  ),
  scrubbed_subs as (
    update public.submissions s
       set customer_name = null,
           customer_phone = null,
           instructions = null
      from scrubbed_orders so
     where s.id = so.submission_id
  ),
  logged_events as (
    insert into public.order_events (order_id, store_id, event_type, actor_type, note)
    select so.id, so.store_id, 'pii_scrubbed', 'system', 'scheduled pii scrub'
      from scrubbed_orders so
  )
  select count(*)::integer into v_scrubbed
    from scrubbed_orders;

  return coalesce(v_scrubbed, 0);
end $$;

revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.claim_expired_files(integer, integer, integer) from public, anon, authenticated;
revoke execute on function public.mark_files_deleted(uuid[]) from public, anon, authenticated;
revoke execute on function public.record_file_delete_failure(uuid[], text) from public, anon, authenticated;
revoke execute on function public.abandon_stale_submissions(integer, integer) from public, anon, authenticated;
revoke execute on function public.scrub_order_pii(integer, integer) from public, anon, authenticated;

grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
grant execute on function public.claim_expired_files(integer, integer, integer) to service_role;
grant execute on function public.mark_files_deleted(uuid[]) to service_role;
grant execute on function public.record_file_delete_failure(uuid[], text) to service_role;
grant execute on function public.abandon_stale_submissions(integer, integer) to service_role;
grant execute on function public.scrub_order_pii(integer, integer) to service_role;
