-- Phase 1 RLS & Privilege Verification (RLS-T1, T2, T4, T6, T7, T9, T10)
-- Run via: pnpm exec supabase test db

begin;
select plan(17);

-- RLS-T10: Every table in schema public has row level security enabled
select is(
  (select count(*)::int from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity = false),
  0,
  'RLS-T10: every table in public has RLS enabled'
);

-- RLS-T1: anon cannot SELECT from any Phase 1 table
set local role anon;
select throws_ok('select * from public.stores', '42501', null, 'RLS-T1: anon denied on stores');
select throws_ok('select * from public.store_members', '42501', null, 'RLS-T1: anon denied on store_members');
select throws_ok('select * from public.platform_admins', '42501', null, 'RLS-T1: anon denied on platform_admins');
select throws_ok('select * from public.submissions', '42501', null, 'RLS-T1: anon denied on submissions');
select throws_ok('select * from public.orders', '42501', null, 'RLS-T1: anon denied on orders');
select throws_ok('select * from public.order_files', '42501', null, 'RLS-T1: anon denied on order_files');
select throws_ok('select * from public.order_events', '42501', null, 'RLS-T1: anon denied on order_events');
select throws_ok('select * from public.audit_events', '42501', null, 'RLS-T1: anon denied on audit_events');
select throws_ok('select * from public.rate_limit_counters', '42501', null, 'RLS-T1: anon denied on rate_limit_counters');
select throws_ok('select * from public.job_runs', '42501', null, 'RLS-T1: anon denied on job_runs');

-- RLS-T4 / T6: authenticated cannot read sensitive tables or mutate orders in Phase 1
set local role authenticated;
select throws_ok('select * from public.stores', '42501', null, 'RLS-T4: authenticated denied on stores');
select throws_ok('select * from public.store_members', '42501', null, 'RLS-T4: authenticated denied on store_members');
select throws_ok('select * from public.submissions', '42501', null, 'RLS-T4: authenticated denied on submissions');
select throws_ok('select * from public.order_files', '42501', null, 'RLS-T4: authenticated denied on order_files');
select throws_ok('select * from public.audit_events', '42501', null, 'RLS-T4: authenticated denied on audit_events');
select throws_ok($$ delete from public.orders $$, '42501', null, 'RLS-T6: authenticated cannot delete orders');

select * from finish();
rollback;
