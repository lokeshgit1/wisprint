-- Phase 5: Narrow Realtime authorization on public.orders (non-PII notification columns only)

create or replace function private.is_active_store_member(p_store_id uuid)
returns boolean
language sql
stable
security definer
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

grant usage on schema private to authenticated;
revoke execute on function private.is_active_store_member(uuid) from public, anon;
grant execute on function private.is_active_store_member(uuid) to authenticated, service_role;

revoke all on table public.orders from anon, authenticated;
grant select (
  id,
  store_id,
  status,
  submitted_at,
  updated_at,
  version,
  first_viewed_at,
  files_purged_at
) on public.orders to authenticated;

drop policy if exists orders_select_active_members on public.orders;
create policy orders_select_active_members
  on public.orders
  for select
  to authenticated
  using (private.is_active_store_member(store_id));

do $$
begin
  if not exists (
    select 1
      from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;
