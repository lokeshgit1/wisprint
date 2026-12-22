-- Phase 5 RLS & Realtime Privilege Verification (RLS-T3, RLS-T5, RLS-T8)
-- Run via: pnpm exec supabase test db

begin;
select plan(18);

-- Seed isolated fixtures inside rolled-back test transaction (distinct from seed.sql IDs)
insert into public.stores (id, slug, name, phone, address, owner_clerk_user_id)
values
  ('55555555-5555-4555-8555-555555555555', 'store-p5-alpha', 'Store P5 Alpha', '+919876543215', '10 Alpha Street', 'user_p5_alpha_owner'),
  ('66666666-6666-4666-8666-666666666666', 'store-p5-bravo', 'Store P5 Bravo', '+919876543216', '20 Bravo Street', 'user_p5_bravo_owner');

insert into public.store_members (store_id, clerk_user_id, role, status)
values
  ('55555555-5555-4555-8555-555555555555', 'user_p5_alpha_owner', 'owner', 'active'),
  ('55555555-5555-4555-8555-555555555555', 'user_p5_alpha_disabled', 'operator', 'disabled'),
  ('66666666-6666-4666-8666-666666666666', 'user_p5_bravo_owner', 'owner', 'active');

insert into public.orders (
  id, order_number, store_id, customer_name, customer_phone, privacy_notice_version, file_count, total_size_bytes
)
values
  ('c5555555-5555-4555-8555-555555555555', 'XR-P5A002', '55555555-5555-4555-8555-555555555555', 'Alice Test', '+919876543215', 'v1', 1, 1024),
  ('d6666666-6666-4666-8666-666666666666', 'XR-P5B003', '66666666-6666-4666-8666-666666666666', 'Bob Test', '+919876543216', 'v1', 1, 2048);

-- RLS-T3: anon cannot execute Phase 5 RPCs
set local role anon;
select throws_ok($$ select * from public.rate_limit_hit('k', 60, 10) $$, '42501', null, 'RLS-T3: anon denied rate_limit_hit');
select throws_ok($$ select * from public.claim_expired_files(10, 60, 5) $$, '42501', null, 'RLS-T3: anon denied claim_expired_files');
select throws_ok($$ select public.mark_files_deleted(array[]::uuid[]) $$, '42501', null, 'RLS-T3: anon denied mark_files_deleted');
select throws_ok($$ select public.record_file_delete_failure(array[]::uuid[], 'err') $$, '42501', null, 'RLS-T3: anon denied record_file_delete_failure');
select throws_ok($$ select public.abandon_stale_submissions(30, 10) $$, '42501', null, 'RLS-T3: anon denied abandon_stale_submissions');
select throws_ok($$ select public.scrub_order_pii(90, 10) $$, '42501', null, 'RLS-T3: anon denied scrub_order_pii');
select throws_ok($$ select id, store_id, status from public.orders $$, '42501', null, 'RLS-T5: anon denied orders non-PII select');

-- RLS-T3: authenticated also cannot execute Phase 5 service_role RPCs
set local role authenticated;
select throws_ok($$ select * from public.rate_limit_hit('k', 60, 10) $$, '42501', null, 'RLS-T3: authenticated denied rate_limit_hit');
select throws_ok($$ select * from public.claim_expired_files(10, 60, 5) $$, '42501', null, 'RLS-T3: authenticated denied claim_expired_files');
select throws_ok($$ select public.mark_files_deleted(array[]::uuid[]) $$, '42501', null, 'RLS-T3: authenticated denied mark_files_deleted');
select throws_ok($$ select public.record_file_delete_failure(array[]::uuid[], 'err') $$, '42501', null, 'RLS-T3: authenticated denied record_file_delete_failure');
select throws_ok($$ select public.abandon_stale_submissions(30, 10) $$, '42501', null, 'RLS-T3: authenticated denied abandon_stale_submissions');
select throws_ok($$ select public.scrub_order_pii(90, 10) $$, '42501', null, 'RLS-T3: authenticated denied scrub_order_pii');

-- RLS-T8: column-level grant blocks PII columns & SELECT * on orders
set local "request.jwt.claims" to '{"sub":"user_p5_alpha_owner"}';
select throws_ok($$ select * from public.orders $$, '42501', null, 'RLS-T8: authenticated denied select * on orders');
select throws_ok($$ select customer_name, customer_phone from public.orders $$, '42501', null, 'RLS-T8: authenticated denied PII columns on orders');

-- RLS-T5: active store member reads only own store non-PII notification columns
select is(
  (select count(*)::int from public.orders where id = 'c5555555-5555-4555-8555-555555555555'),
  1,
  'RLS-T5: alpha active owner reads own order notification row'
);
select is(
  (select count(*)::int from public.orders where id = 'd6666666-6666-4666-8666-666666666666'),
  0,
  'RLS-T5: alpha active owner cannot see bravo order row'
);

-- Disabled member sees 0 rows
set local "request.jwt.claims" to '{"sub":"user_p5_alpha_disabled"}';
select is(
  (select count(*)::int from public.orders where id = 'c5555555-5555-4555-8555-555555555555'),
  0,
  'RLS-T5: disabled member sees zero order rows'
);

select * from finish();
rollback;
