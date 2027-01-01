-- =====================================================================
-- PHARMA VIRTUAL LAB — account permissions and profile reliability
-- Migration 0003. Runs after 0002.
--
-- Safe for fresh installs and for existing installs:
--  * Non-destructive. No table, column, row or student record is dropped,
--    truncated or rewritten.
--  * Every statement is idempotent (drop ... if exists, create or replace,
--    insert ... where not exists, grants and revokes).
--
-- Problems corrected here
--  1. profiles_update_own had no column restriction, so any signed-in user
--     could set their own role to ADMIN. The policy profiles_no_role_escalation
--     was permissive; PostgreSQL ORs permissive policies, so it blocked nothing.
--  2. profiles_insert_own let a user insert their own profile with any role.
--  3. The browser created the profile after sign-up with an unchecked upsert.
--     Under email confirmation there is no session, so that write was denied
--     and the failure was silent. A database trigger now creates the profile
--     inside the sign-up transaction, so either both succeed or both fail.
--  4. credit_balances is a plain view. It ran with its owner's rights and
--     returned every student's balance. It now runs with the caller's rights.
--  5. Administrators need a supported way to change roles. set_profile_role()
--     checks is_admin() and writes an audit record.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Profiles: least-privilege column grants
--
-- Students may read their own profile (row policy) and change only their
-- personal fields. They may not insert, delete, or change role or identity.
-- ---------------------------------------------------------------------

drop policy if exists profiles_no_role_escalation on profiles;
drop policy if exists profiles_insert_own on profiles;

-- profiles_select_own and profiles_update_own are kept as defined in 0002.
-- Their row-level scope is correct; the column grants below close the gap.

revoke all on profiles from anon, authenticated;
grant select on profiles to authenticated;
grant update (display_name, pharmd_year, avatar_url) on profiles to authenticated;

-- ---------------------------------------------------------------------
-- 2. Profiles: defence in depth against role or identity changes
--
-- Even if a future grant or policy widens access, these rules still hold.
-- Changing role is allowed only from the database owner context, which is
-- where set_profile_role() runs after its own administrator check.
-- ---------------------------------------------------------------------

create or replace function profiles_guard_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id then
    raise exception 'Profile identity cannot be changed'
      using errcode = '42501';
  end if;

  if new.role is distinct from old.role
     and current_user in ('anon', 'authenticated') then
    raise exception 'Role changes must be made by an administrator'
      using errcode = '42501';
  end if;

  return new;
end $$;

revoke all on function profiles_guard_update() from public, anon, authenticated;

drop trigger if exists profiles_guard_update on profiles;
create trigger profiles_guard_update
  before update on profiles
  for each row execute function profiles_guard_update();

-- ---------------------------------------------------------------------
-- 3. Profile creation during sign-up
--
-- Runs inside the auth.users insert. The role is always STUDENT. Metadata
-- supplied at sign-up cannot choose a role. If the profile cannot be
-- created, the error aborts the sign-up, so no half-created account remains.
-- ---------------------------------------------------------------------

create or replace function handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text;
begin
  v_name := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80);
  if char_length(v_name) = 0 then
    v_name := 'Learner';
  end if;

  insert into profiles (user_id, display_name, role)
  values (new.id, v_name, 'STUDENT');

  return new;
end $$;

revoke all on function handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_auth_user();

-- Existing installs: create profiles for accounts that predate this trigger.
-- Existing profiles, and their roles, are left untouched.
insert into profiles (user_id, display_name, role)
select
  u.id,
  coalesce(
    nullif(left(btrim(coalesce(u.raw_user_meta_data ->> 'display_name', '')), 80), ''),
    'Learner'
  ),
  'STUDENT'
from auth.users u
where not exists (select 1 from profiles p where p.user_id = u.id);

-- ---------------------------------------------------------------------
-- 4. Role changes: the supported administrator path
-- ---------------------------------------------------------------------

create or replace function set_profile_role(p_user_id uuid, p_role user_role)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_old   user_role;
begin
  if v_actor is null then
    raise exception 'Unauthenticated request' using errcode = '42501';
  end if;

  if not is_admin() then
    raise exception 'Only administrators can change roles' using errcode = '42501';
  end if;

  -- Prevents an administrator from locking the platform out by demoting themselves.
  if p_user_id = v_actor then
    raise exception 'Administrators cannot change their own role' using errcode = '42501';
  end if;

  select role into v_old from profiles where user_id = p_user_id for update;
  if not found then
    raise exception 'No profile exists for that user' using errcode = 'P0002';
  end if;

  update profiles set role = p_role where user_id = p_user_id;

  insert into audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_actor,
    'profile_role_changed',
    'profile',
    p_user_id::text,
    jsonb_build_object('from', v_old::text, 'to', p_role::text)
  );
end $$;

revoke all on function set_profile_role(uuid, user_role) from public, anon;
grant execute on function set_profile_role(uuid, user_role) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Credit balance view: respect the caller's row-level security
--
-- security_invoker = true (PostgreSQL 15+) means the view is evaluated with
-- the caller's rights, so credits_read_own applies. Students see only their
-- own balance; faculty and admins see what their policies allow.
-- ---------------------------------------------------------------------

alter view credit_balances set (security_invoker = true);
