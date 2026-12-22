-- Per-file optional print preferences and notes on order_files

alter table public.order_files
  add column if not exists print_mode text null check (print_mode is null or print_mode in ('bw', 'colour', 'unspecified')),
  add column if not exists sides text null check (sides is null or sides in ('single', 'double', 'unspecified')),
  add column if not exists copies smallint null check (copies is null or copies between 1 and 99),
  add column if not exists instructions text null check (instructions is null or char_length(instructions) <= 300);

create or replace function public.finalize_submission(
  p_submission_id          uuid,
  p_idempotency_key        uuid,
  p_client_fill_ms         integer,
  p_active_file_ttl_hours  integer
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
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;

  if v_sub.status = 'finalized' then
    return query
      select o.id, o.order_number, o.submitted_at, o.file_count::integer, true
        from public.orders o
       where o.id = v_sub.order_id;
    return;
  end if;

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
    file_size_bytes, storage_path, sort_index, expires_at,
    print_mode, sides, copies, instructions)
  select (f ->> 'file_id')::uuid, v_order.id, v_order.store_id,
         f ->> 'original_filename', f ->> 'ext', f ->> 'mime_type',
         (f ->> 'size_bytes')::bigint, f ->> 'storage_path', (f ->> 'sort_index')::smallint,
         v_order.submitted_at + make_interval(hours => p_active_file_ttl_hours),
         nullif(f ->> 'print_mode', ''),
         nullif(f ->> 'sides', ''),
         case
           when nullif(f ->> 'copies', '') is not null then (f ->> 'copies')::smallint
           else null
         end,
         nullif(f ->> 'instructions', '')
    from jsonb_array_elements(v_sub.file_manifest) as f;

  insert into public.order_events (order_id, store_id, event_type, new_status, actor_type)
  values (v_order.id, v_order.store_id, 'submitted', 'NEW', 'customer');

  update public.submissions s
     set status = 'finalized',
         finalized_at = now(),
         client_fill_ms = p_client_fill_ms,
         failure_code = null,
         customer_name = null,
         customer_phone = null,
         instructions = null,
         file_manifest = coalesce(
           (select jsonb_agg(item - 'instructions') from jsonb_array_elements(s.file_manifest) as item),
           '[]'::jsonb
         )
   where s.id = v_sub.id;

  return query select v_order.id, v_order.order_number, v_order.submitted_at,
                      v_order.file_count::integer, false;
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
  scrubbed_files as (
    update public.order_files f
       set instructions = null
      from scrubbed_orders so
     where f.order_id = so.id
       and f.instructions is not null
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
