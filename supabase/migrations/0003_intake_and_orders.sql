-- Phase 1 (P1-T03): Submissions, orders, order_files, and order_events

create table public.submissions (
  id                     uuid primary key default gen_random_uuid(),
  store_id               uuid not null references public.stores (id) on delete cascade,
  idempotency_key        uuid not null,
  manifest_hash          text not null,
  status                 text not null default 'pending'
                         check (status in ('pending', 'finalized', 'failed', 'abandoned')),
  order_id               uuid not null unique,
  customer_name          text null,
  customer_phone         text null,
  instructions           text null check (instructions is null or char_length(instructions) <= 500),
  print_mode             text not null default 'unspecified' check (print_mode in ('bw', 'colour', 'unspecified')),
  copies                 smallint not null default 1 check (copies between 1 and 99),
  sides                  text not null default 'unspecified' check (sides in ('single', 'double', 'unspecified')),
  file_manifest          jsonb not null,
  file_count             smallint not null check (file_count between 1 and 10),
  total_size_bytes       bigint not null check (total_size_bytes between 1 and 52428800),
  failure_code           text null,
  client_ip_hash         text null,
  client_fill_ms         integer null check (client_fill_ms is null or client_fill_ms between 0 and 3600000),
  privacy_notice_version text not null,
  expires_at             timestamptz not null,
  finalized_at           timestamptz null,
  objects_cleaned_at     timestamptz null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (store_id, idempotency_key)
);

create index submissions_pending_created_idx on public.submissions (created_at) where status = 'pending';
create index submissions_cleanup_idx on public.submissions (created_at)
  where status = 'abandoned' and objects_cleaned_at is null;

create trigger submissions_set_updated_at before update on public.submissions
  for each row execute function private.set_updated_at();

create table public.orders (
  id                     uuid primary key,
  order_number           text not null unique check (order_number ~ '^XR-[0-9A-HJKMNP-TV-Z]{6}$'),
  store_id               uuid not null references public.stores (id) on delete restrict,
  submission_id          uuid null unique references public.submissions (id) on delete set null,
  customer_name          text not null check (char_length(customer_name) between 2 and 60),
  customer_phone         text not null,
  instructions           text null check (instructions is null or char_length(instructions) <= 500),
  print_mode             text not null default 'unspecified' check (print_mode in ('bw', 'colour', 'unspecified')),
  copies                 smallint not null default 1 check (copies between 1 and 99),
  sides                  text not null default 'unspecified' check (sides in ('single', 'double', 'unspecified')),
  privacy_notice_version text not null,
  status                 text not null default 'NEW' check (status in ('NEW', 'PRINTING', 'COMPLETED', 'CANCELLED')),
  cancel_reason          text null check (cancel_reason is null or char_length(cancel_reason) <= 200),
  file_count             smallint not null check (file_count between 1 and 10),
  total_size_bytes       bigint not null check (total_size_bytes between 1 and 52428800),
  submitted_at           timestamptz not null default now(),
  first_listed_at        timestamptz null,
  first_viewed_at        timestamptz null,
  printing_at            timestamptz null,
  completed_at           timestamptz null,
  cancelled_at           timestamptz null,
  files_purged_at        timestamptz null,
  pii_scrubbed_at        timestamptz null,
  version                integer not null default 1,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (id, store_id),
  check (pii_scrubbed_at is not null or customer_phone ~ '^\+91[6-9][0-9]{9}$'),
  check (status <> 'COMPLETED' or completed_at is not null),
  check (status <> 'CANCELLED' or cancelled_at is not null)
);

create index orders_store_submitted_idx        on public.orders (store_id, submitted_at desc, id desc);
create index orders_store_status_submitted_idx on public.orders (store_id, status, submitted_at desc, id desc);
create index orders_store_phone_idx            on public.orders (store_id, customer_phone);
create index orders_pii_scrub_idx              on public.orders (submitted_at) where pii_scrubbed_at is null;

create trigger orders_set_updated_at before update on public.orders
  for each row execute function private.set_updated_at();

create table public.order_files (
  id                 uuid primary key,
  order_id           uuid not null,
  store_id           uuid not null,
  original_filename  text not null check (char_length(original_filename) between 1 and 180),
  extension          text not null check (extension in ('pdf', 'jpg', 'png')),
  mime_type          text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  file_size_bytes    bigint not null check (file_size_bytes between 1 and 20971520),
  storage_path       text not null unique,
  sort_index         smallint not null check (sort_index between 0 and 9),
  page_count         integer null,
  expires_at         timestamptz not null,
  claimed_until      timestamptz null,
  deleted_at         timestamptz null,
  delete_attempts    smallint not null default 0,
  last_delete_error  text null,
  created_at         timestamptz not null default now(),
  foreign key (order_id, store_id) references public.orders (id, store_id) on delete cascade,
  unique (order_id, sort_index)
);

create index order_files_order_idx  on public.order_files (order_id);
create index order_files_expiry_idx on public.order_files (expires_at) where deleted_at is null;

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
