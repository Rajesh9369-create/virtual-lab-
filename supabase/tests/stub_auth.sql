-- =====================================================================
-- STUB ONLY. NOT REAL SUPABASE.
--
-- Minimal stand-in for the parts of Supabase's auth schema that migrations
-- 0001–0005 and rls_regression.sql depend on: the auth schema, auth.users,
-- auth.uid(), and the anon and authenticated roles.
--
-- Use only on a throwaway local PostgreSQL database that no one relies on.
-- Never run this on a Supabase project. A pass against this stub does NOT
-- show that the policies work on a live Supabase project; that still needs
-- testing on the live project (or a disposable local Supabase stack).
--
-- Status (2026-12-27): WRITTEN, NOT RUN. No PostgreSQL is available in the
-- sandbox that produced this file.
-- =====================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end $$;

create schema if not exists auth;

create table if not exists auth.users (
  id    uuid primary key,
  email text
);

-- Reads the JWT subject that try_as() sets. Returns NULL when unset,
-- as Supabase does for an anonymous caller.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

grant usage on schema public to anon, authenticated;
grant usage on schema auth to anon, authenticated;
