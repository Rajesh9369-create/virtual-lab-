-- =====================================================================
-- PHARMA VIRTUAL LAB — 0006: audited admin helpers for the SQL Editor
--
-- Written 2026-12-27. Tested only in PGlite (in-memory, stub auth; see
-- tests/sql/run-sql-tests.mjs). NOT run against any live Supabase project.
--
-- Non-destructive: adds three functions. Migrations 0001–0005 are not edited.
--
-- Why: set_profile_role() (0003) needs a signed-in administrator session, and
-- the SQL Editor has none. These helpers are for the database owner, who runs
-- them in the SQL Editor. Each one writes an audit_logs row.
--
-- Access: EXECUTE is revoked from public, anon, authenticated and
-- service_role. Only the owner (who created the functions) can run them.
--
-- Audit rows: audit_logs.actor_id is a uuid foreign key to profiles, so the
-- SQL Editor cannot be recorded there. actor_id is NULL and details.actor is
-- 'sql-editor'. Old and new values are in details.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Set a profile role (owner only)
-- ---------------------------------------------------------------------

create or replace function admin_set_profile_role(p_user_id uuid, p_role user_role)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old user_role;
begin
  select role into v_old from profiles where user_id = p_user_id for update;
  if not found then
    raise exception 'No profile exists for that user' using errcode = 'P0002';
  end if;

  update profiles set role = p_role where user_id = p_user_id;

  insert into audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    null,
    'profile_role_changed',
    'profile',
    p_user_id::text,
    jsonb_build_object('actor', 'sql-editor', 'from', v_old::text, 'to', p_role::text)
  );
end;
$$;

revoke all on function admin_set_profile_role(uuid, user_role)
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 2. Create a faculty assignment (owner only)
--    faculty_assignments_guard (0004) still refuses a non-FACULTY assignee.
-- ---------------------------------------------------------------------

create or replace function admin_assign_faculty(p_faculty_user_id uuid, p_student_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into faculty_assignments (faculty_user_id, student_user_id, assigned_by)
  values (p_faculty_user_id, p_student_user_id, null);

  insert into audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    null,
    'faculty_assignment_created',
    'faculty_assignment',
    p_faculty_user_id::text || ':' || p_student_user_id::text,
    jsonb_build_object(
      'actor', 'sql-editor',
      'faculty_user_id', p_faculty_user_id,
      'student_user_id', p_student_user_id,
      'from', null,
      'to', 'assigned'
    )
  );
end;
$$;

revoke all on function admin_assign_faculty(uuid, uuid)
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. Remove a faculty assignment (owner only)
-- ---------------------------------------------------------------------

create or replace function admin_remove_faculty_assignment(p_faculty_user_id uuid, p_student_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from faculty_assignments
  where faculty_user_id = p_faculty_user_id and student_user_id = p_student_user_id;
  if not found then
    raise exception 'No such faculty assignment' using errcode = 'P0002';
  end if;

  insert into audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    null,
    'faculty_assignment_removed',
    'faculty_assignment',
    p_faculty_user_id::text || ':' || p_student_user_id::text,
    jsonb_build_object(
      'actor', 'sql-editor',
      'faculty_user_id', p_faculty_user_id,
      'student_user_id', p_student_user_id,
      'from', 'assigned',
      'to', 'removed'
    )
  );
end;
$$;

revoke all on function admin_remove_faculty_assignment(uuid, uuid)
  from public, anon, authenticated, service_role;
