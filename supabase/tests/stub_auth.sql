-- =====================================================================
-- STUB ONLY. NOT REAL SUPABASE.
--
-- Minimal stand-in for the parts of Supabase's auth schema that migrations
-- 0001–0006 and rls_regression.sql depend on: the auth schema, auth.users,
-- auth.uid(), and the anon, authenticated and service_role roles.
--
-- Use only on a throwaway local PostgreSQL database that no one relies on.
-- Never run this on a Supabase project. A pass against this stub does NOT
-- show that the policies work on a live Supabase project; that still needs
-- testing on the live project (or a disposable local Supabase stack).
--
-- Status: run only by tests/sql/run-sql-tests.mjs (PGlite, in-memory). Not
-- run against any Supabase project.
-- =====================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;

create schema if not exists auth;

-- Only the columns the migrations read: id, email, raw_user_meta_data
-- (migration 0003 sign-up trigger). Real Supabase has many more columns.
create table if not exists auth.users (
  id                 uuid primary key,
  email              text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

-- Reads the JWT subject that try_as() sets. Returns NULL when unset,
-- as Supabase does for an anonymous caller.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

-- Supabase's default privileges on the public schema (the usual default that
-- migration 0005 section 1 assumes; not checked on a live project). Without
-- them, anon and authenticated have no table access at all.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

grant usage on schema public to anon, authenticated;
grant usage on schema auth to anon, authenticated;
