-- Phase 2 (P2-T01, P2-T09): Core helper and store management SQL functions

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

create or replace function public.create_store_with_owner(
  p_owner_clerk_user_id  text,
  p_owner_email          text,
  p_owner_display_name   text,
  p_name                 text,
  p_phone                text,
  p_address              text,
  p_slug_base            text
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
    return v_current;
  end if;

  update public.stores s
     set status = p_status,
         paused_at = case when p_status = 'paused' then now() else null end
   where s.id = p_store_id;

  insert into public.audit_events (actor_type, actor_clerk_user_id, action, store_id, metadata)
  values ('staff', p_actor_clerk_user_id, 'store.availability_changed', p_store_id,
          jsonb_build_object('from', v_current, 'to', p_status));

  return p_status;
end $$;

revoke execute on function public.create_store_with_owner(text, text, text, text, text, text, text) from public, anon, authenticated;
grant  execute on function public.create_store_with_owner(text, text, text, text, text, text, text) to service_role;

revoke execute on function public.set_store_availability(uuid, text, text) from public, anon, authenticated;
grant  execute on function public.set_store_availability(uuid, text, text) to service_role;
