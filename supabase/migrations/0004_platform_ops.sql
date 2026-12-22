-- Phase 1 (P1-T04): Platform operations tables (audit_events, rate_limit_counters, job_runs)

create table public.audit_events (
  id                   uuid primary key default gen_random_uuid(),
  occurred_at          timestamptz not null default now(),
  actor_type           text not null check (actor_type in ('customer', 'staff', 'admin', 'system')),
  actor_clerk_user_id  text null,
  action               text not null,
  store_id             uuid null references public.stores (id) on delete set null,
  order_id             uuid null,
  file_id              uuid null,
  ip_hash              text null,
  request_id           text null,
  metadata             jsonb not null default '{}'::jsonb
);

create index audit_events_store_time_idx  on public.audit_events (store_id, occurred_at desc);
create index audit_events_action_time_idx on public.audit_events (action, occurred_at desc);
create index audit_events_time_idx        on public.audit_events (occurred_at);

create unlogged table public.rate_limit_counters (
  key           text not null,
  window_start  timestamptz not null,
  count         integer not null default 0,
  primary key (key, window_start)
);

create index rate_limit_counters_window_idx on public.rate_limit_counters (window_start);

create table public.job_runs (
  id           uuid primary key default gen_random_uuid(),
  job_name     text not null,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz null,
  status       text not null default 'running' check (status in ('running', 'succeeded', 'partial', 'failed')),
  stats        jsonb not null default '{}'::jsonb,
  error        text null
);

create index job_runs_name_started_idx on public.job_runs (job_name, started_at desc);
