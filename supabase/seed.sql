-- Local and staging seed data ONLY. Never run against production.
-- Deterministic UUIDs allow integration & isolation tests to reference fixtures reliably.

do $$
declare
  v_store_a uuid := '11111111-1111-4111-8111-111111111111';
  v_store_b uuid := '22222222-2222-4222-8222-222222222222';
  v_store_c uuid := '33333333-3333-4333-8333-333333333333';
  v_store_d uuid := '44444444-4444-4444-8444-444444444444';
  v_order_a uuid := 'aaaa1111-1111-4111-8111-111111111111';
  v_order_b uuid := 'bbbb2222-2222-4222-8222-222222222222';
  v_file_a  uuid := 'aaaa9999-1111-4111-8111-111111111111';
  v_file_b  uuid := 'bbbb9999-2222-4222-8222-222222222222';
begin
  insert into public.stores (id, slug, name, phone, address, status, owner_clerk_user_id, paused_at, suspended_at, status_reason)
  values
    (v_store_a, 'alpha-xerox-test1', 'Alpha Xerox', '+919800000001', 'Shop 1, College Road, Pune', 'active', 'user_A_owner', null, null, null),
    (v_store_b, 'bravo-prints-test2', 'Bravo Prints', '+919800000002', 'Shop 2, Market Street, Pune', 'active', 'user_B_owner', null, null, null),
    (v_store_c, 'paused-copy-test3', 'Paused Copy', '+919800000003', 'Shop 3, Station Road, Pune', 'paused', 'user_C_owner', now(), null, null),
    (v_store_d, 'suspended-test4', 'Suspended Print', '+919800000004', 'Shop 4, Main Road, Pune', 'suspended', 'user_D_owner', null, now(), 'Seeded suspended store')
  on conflict (id) do nothing;

  insert into public.store_members (store_id, clerk_user_id, role, status, email, display_name)
  values
    (v_store_a, 'user_A_owner', 'owner', 'active', 'owner.a@example.com', 'Owner A'),
    (v_store_a, 'user_A_operator', 'operator', 'active', 'operator.a@example.com', 'Operator A'),
    (v_store_a, 'user_A_disabled', 'operator', 'disabled', 'disabled.a@example.com', 'Disabled A'),
    (v_store_b, 'user_B_owner', 'owner', 'active', 'owner.b@example.com', 'Owner B'),
    (v_store_c, 'user_C_owner', 'owner', 'active', 'owner.c@example.com', 'Owner C'),
    (v_store_d, 'user_D_owner', 'owner', 'active', 'owner.d@example.com', 'Owner D')
  on conflict (store_id, clerk_user_id) do nothing;

  insert into public.platform_admins (clerk_user_id, note, created_by)
  values ('user_admin', 'Local test admin', 'seed.sql')
  on conflict (clerk_user_id) do nothing;

  insert into public.orders (
    id, order_number, store_id, customer_name, customer_phone,
    privacy_notice_version, status, file_count, total_size_bytes
  )
  values
    (v_order_a, 'XR-AAAA01', v_store_a, 'Customer A', '+919811111111', '2027-01', 'NEW', 1, 1024),
    (v_order_b, 'XR-BBBB01', v_store_b, 'Customer B', '+919822222222', '2027-01', 'NEW', 1, 2048)
  on conflict (id) do nothing;

  insert into public.order_files (
    id, order_id, store_id, original_filename, extension, mime_type,
    file_size_bytes, storage_path, sort_index, expires_at
  )
  values
    (v_file_a, v_order_a, v_store_a, 'sample-a.pdf', 'pdf', 'application/pdf', 1024,
     v_store_a::text || '/' || v_order_a::text || '/' || v_file_a::text || '.pdf', 0, now() + interval '7 days'),
    (v_file_b, v_order_b, v_store_b, 'sample-b.pdf', 'pdf', 'application/pdf', 2048,
     v_store_b::text || '/' || v_order_b::text || '/' || v_file_b::text || '.pdf', 0, now() + interval '7 days')
  on conflict (id) do nothing;
end $$;
