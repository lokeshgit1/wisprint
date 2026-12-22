-- Phase 4 (P4-T01, P4-T05, P4-T10, P4-T13): Order lifecycle, viewed/listed markers, and stats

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

create or replace function public.transition_order_status(
  p_store_id                 uuid,
  p_order_id                 uuid,
  p_expected_status          text,
  p_new_status               text,
  p_actor_clerk_user_id      text,
  p_cancel_reason            text,
  p_terminal_file_ttl_hours  integer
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

create or replace function public.mark_order_viewed(
  p_store_id uuid, p_order_id uuid, p_actor_clerk_user_id text)
returns boolean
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

revoke execute on function public.transition_order_status(uuid, uuid, text, text, text, text, integer) from public, anon, authenticated;
grant  execute on function public.transition_order_status(uuid, uuid, text, text, text, text, integer) to service_role;

revoke execute on function public.mark_order_viewed(uuid, uuid, text) from public, anon, authenticated;
grant  execute on function public.mark_order_viewed(uuid, uuid, text) to service_role;

revoke execute on function public.mark_orders_listed(uuid, uuid[]) from public, anon, authenticated;
grant  execute on function public.mark_orders_listed(uuid, uuid[]) to service_role;

revoke execute on function public.store_dashboard_stats(uuid) from public, anon, authenticated;
grant  execute on function public.store_dashboard_stats(uuid) to service_role;
