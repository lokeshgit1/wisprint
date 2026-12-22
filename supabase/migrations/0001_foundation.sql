-- Phase 1 (P1-T01): Foundation schema, helper triggers, and default privilege lockdown

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function private.reject_slug_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = 'SLUG_IMMUTABLE';
end $$;

-- New objects created by the migration role start closed to API roles.
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

-- Helpers in "private" are used by public functions that run as service_role.
grant usage on schema private to service_role;
alter default privileges for role postgres in schema private
  grant execute on functions to service_role;
