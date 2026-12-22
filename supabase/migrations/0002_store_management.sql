-- Phase 1 (P1-T02): Store management tables

create table public.stores (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique
                        check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 6 and 60),
  name                  text not null check (char_length(btrim(name)) between 2 and 80),
  phone                 text not null check (phone ~ '^\+91[1-9][0-9]{9}$'),
  public_phone_visible  boolean not null default true,
  address               text not null check (char_length(btrim(address)) between 5 and 300),
  description           text null check (description is null or char_length(description) <= 280),
  logo_storage_path     text null,
  status                text not null default 'active'
                        check (status in ('active', 'paused', 'suspended')),
  status_reason         text null check (status_reason is null or char_length(status_reason) <= 300),
  paused_at             timestamptz null,
  suspended_at          timestamptz null,
  owner_clerk_user_id   text not null,
  timezone              text not null default 'Asia/Kolkata',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create unique index stores_one_per_owner_uidx on public.stores (owner_clerk_user_id);

create trigger stores_set_updated_at before update on public.stores
  for each row execute function private.set_updated_at();
create trigger stores_slug_immutable before update of slug on public.stores
  for each row when (old.slug is distinct from new.slug) execute function private.reject_slug_change();

create table public.store_members (
  id              uuid primary key default gen_random_uuid(),
  store_id        uuid not null references public.stores (id) on delete cascade,
  clerk_user_id   text not null,
  role            text not null check (role in ('owner', 'operator')),
  status          text not null default 'active' check (status in ('active', 'invited', 'disabled')),
  email           text null,
  display_name    text null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (store_id, clerk_user_id)
);

create unique index store_members_one_owner_uidx on public.store_members (store_id) where role = 'owner';
create index store_members_active_user_idx on public.store_members (clerk_user_id) where status = 'active';

create trigger store_members_set_updated_at before update on public.store_members
  for each row execute function private.set_updated_at();

create table public.platform_admins (
  clerk_user_id  text primary key,
  note           text null,
  created_by     text not null,
  created_at     timestamptz not null default now()
);
