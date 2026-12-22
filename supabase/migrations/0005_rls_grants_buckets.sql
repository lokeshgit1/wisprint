-- Phase 1 (P1-T05): Enable RLS everywhere, revoke API-role grants, and provision storage buckets

alter table public.stores              enable row level security;
alter table public.store_members       enable row level security;
alter table public.platform_admins     enable row level security;
alter table public.submissions         enable row level security;
alter table public.orders              enable row level security;
alter table public.order_files         enable row level security;
alter table public.order_events        enable row level security;
alter table public.audit_events        enable row level security;
alter table public.rate_limit_counters enable row level security;
alter table public.job_runs            enable row level security;

revoke all     on all tables    in schema public from anon, authenticated;
revoke all     on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant  execute on all functions in schema public to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-documents', 'customer-documents', false, 20971520,
        array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('store-logos', 'store-logos', true, 1048576,
        array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
