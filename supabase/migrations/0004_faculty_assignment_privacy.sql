-- =====================================================================
-- PHARMA VIRTUAL LAB — faculty privacy and assignment-scoped access
-- Migration 0004. Runs after 0003.
--
-- Approved policy:
--   * Students access their own private learning records.
--   * Faculty access only students explicitly assigned to them.
--   * Administrators keep their authorised administrative access.
--
-- Before this migration, every student-record policy used
-- "user_id = auth.uid() or is_faculty()". is_faculty() is true for FACULTY
-- and ADMIN, so any faculty account could read every student's profile,
-- attempts, events, mastery, and credit ledger.
--
-- Safe for existing installs:
--  * Additive and non-destructive. No table, column, row, or student record
--    is dropped, truncated, or rewritten. No assignment is invented: the
--    faculty_assignments table starts empty and is populated only by an
--    administrator.
--  * Idempotent (create ... if not exists, drop policy if exists, create or
--    replace).
--  * Student write access is unchanged. Faculty lose all write access to
--    student records, including the delete access they previously held.
--
-- Not changed: content_versions_read_own (faculty may read content history;
-- it contains no student records). Recorded for review in docs/SECURITY.md.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Faculty-student assignment table.
--
-- This is the only source of faculty access to student data. Rows are
-- written by administrators (SQL or a future admin interface). Faculty may
-- read only their own assignments. Students cannot see assignments at all.
-- ---------------------------------------------------------------------

create table if not exists faculty_assignments (
  faculty_user_id uuid not null references auth.users (id) on delete cascade,
  student_user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by     uuid references auth.users (id) on delete set null,
  assigned_at     timestamptz not null default now(),
  primary key (faculty_user_id, student_user_id),
  constraint faculty_assignments_not_self check (faculty_user_id <> student_user_id)
);

create index if not exists faculty_assignments_student_idx
  on faculty_assignments (student_user_id);

alter table faculty_assignments enable row level security;

revoke all on faculty_assignments from anon, authenticated;
grant select, insert, delete on faculty_assignments to authenticated;

drop policy if exists faculty_assignments_admin_all on faculty_assignments;
drop policy if exists faculty_assignments_admin_all on faculty_assignments;
create policy faculty_assignments_admin_all on faculty_assignments
  for all using (is_admin()) with check (is_admin());

drop policy if exists faculty_assignments_read_own on faculty_assignments;
drop policy if exists faculty_assignments_read_own on faculty_assignments;
create policy faculty_assignments_read_own on faculty_assignments
  for select using (faculty_user_id = auth.uid());

-- Only a profile whose role is FACULTY may be the assigned faculty member.
-- The database enforces this, so a student cannot be given faculty reach
-- by a row alone, and a typo cannot silently create an unusable row.
create or replace function faculty_assignments_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from profiles p
    where p.user_id = new.faculty_user_id and p.role = 'FACULTY'
  ) then
    raise exception 'Assigned faculty member must have the FACULTY role'
      using errcode = '42501';
  end if;
  return new;
end $$;

revoke all on function faculty_assignments_guard() from public, anon, authenticated;

drop trigger if exists faculty_assignments_guard on faculty_assignments;
create trigger faculty_assignments_guard
  before insert or update on faculty_assignments
  for each row execute function faculty_assignments_guard();

-- ---------------------------------------------------------------------
-- 2. The single access rule for student data.
--
-- True when the caller:
--   * is the student, or
--   * is an administrator (authorised administrative access), or
--   * is a FACULTY member with an explicit assignment to that student.
-- Anything else, including a missing or unknown student, is denied.
--
-- SECURITY DEFINER lets the check read faculty_assignments and profiles
-- without recursion through their own policies. It uses auth.uid(), never
-- a caller-supplied identity.
-- ---------------------------------------------------------------------

create or replace function can_access_student(p_student uuid)
returns boolean
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select p_student is not null and (
    p_student = auth.uid()
    or is_admin()
    or exists (
      select 1
      from faculty_assignments fa
      join profiles fp on fp.user_id = fa.faculty_user_id
      where fa.faculty_user_id = auth.uid()
        and fa.student_user_id = p_student
        and fp.role = 'FACULTY'
    )
  );
$$;

revoke all on function can_access_student(uuid) from public, anon;
grant execute on function can_access_student(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Profiles: read by the access rule; update remains own-row only.
-- ---------------------------------------------------------------------

drop policy if exists profiles_select_own on profiles;
drop policy if exists profiles_select_scoped on profiles;
create policy profiles_select_scoped on profiles
  for select using (can_access_student(user_id));

-- profiles_update_own (0002) is unchanged: a user updates only their own row.

-- ---------------------------------------------------------------------
-- 4. Learning records: read by the access rule; writes remain owner-only.
-- ---------------------------------------------------------------------
drop policy if exists attempts_own on experiment_attempts;
drop policy if exists attempts_read_scoped on experiment_attempts;
create policy attempts_read_scoped on experiment_attempts
  for select using (can_access_student(user_id));
drop policy if exists attempts_insert_own on experiment_attempts;
create policy attempts_insert_own on experiment_attempts
  for insert with check (user_id = auth.uid());
drop policy if exists attempts_update_own on experiment_attempts;
create policy attempts_update_own on experiment_attempts
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists attempts_delete_own on experiment_attempts;
create policy attempts_delete_own on experiment_attempts
  for delete using (user_id = auth.uid());

drop policy if exists events_own on experiment_events;
drop policy if exists events_read_scoped on experiment_events;
create policy events_read_scoped on experiment_events
  for select using (can_access_student(user_id));
drop policy if exists events_insert_own on experiment_events;
create policy events_insert_own on experiment_events
  for insert with check (user_id = auth.uid());
drop policy if exists events_update_own on experiment_events;
create policy events_update_own on experiment_events
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists events_delete_own on experiment_events;
create policy events_delete_own on experiment_events
  for delete using (user_id = auth.uid());

drop policy if exists observations_own on experiment_observations;
drop policy if exists observations_read_scoped on experiment_observations;
create policy observations_read_scoped on experiment_observations
  for select using (can_access_student(user_id));
drop policy if exists observations_insert_own on experiment_observations;
create policy observations_insert_own on experiment_observations
  for insert with check (user_id = auth.uid());
drop policy if exists observations_update_own on experiment_observations;
create policy observations_update_own on experiment_observations
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists observations_delete_own on experiment_observations;
create policy observations_delete_own on experiment_observations
  for delete using (user_id = auth.uid());

drop policy if exists calculations_own on calculation_results;
drop policy if exists calculations_read_scoped on calculation_results;
create policy calculations_read_scoped on calculation_results
  for select using (can_access_student(user_id));
drop policy if exists calculations_insert_own on calculation_results;
create policy calculations_insert_own on calculation_results
  for insert with check (user_id = auth.uid());
drop policy if exists calculations_update_own on calculation_results;
create policy calculations_update_own on calculation_results
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists calculations_delete_own on calculation_results;
create policy calculations_delete_own on calculation_results
  for delete using (user_id = auth.uid());

drop policy if exists results_own on experiment_results;
drop policy if exists results_read_scoped on experiment_results;
create policy results_read_scoped on experiment_results
  for select using (can_access_student(user_id));
drop policy if exists results_insert_own on experiment_results;
create policy results_insert_own on experiment_results
  for insert with check (user_id = auth.uid());
drop policy if exists results_update_own on experiment_results;
create policy results_update_own on experiment_results
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists results_delete_own on experiment_results;
create policy results_delete_own on experiment_results
  for delete using (user_id = auth.uid());

drop policy if exists viva_attempts_own on viva_attempts;
drop policy if exists viva_attempts_read_scoped on viva_attempts;
create policy viva_attempts_read_scoped on viva_attempts
  for select using (can_access_student(user_id));
drop policy if exists viva_attempts_insert_own on viva_attempts;
create policy viva_attempts_insert_own on viva_attempts
  for insert with check (user_id = auth.uid());
drop policy if exists viva_attempts_update_own on viva_attempts;
create policy viva_attempts_update_own on viva_attempts
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists viva_attempts_delete_own on viva_attempts;
create policy viva_attempts_delete_own on viva_attempts
  for delete using (user_id = auth.uid());

drop policy if exists viva_answers_own on viva_answers;
drop policy if exists viva_answers_read_scoped on viva_answers;
create policy viva_answers_read_scoped on viva_answers
  for select using (can_access_student(user_id));
drop policy if exists viva_answers_insert_own on viva_answers;
create policy viva_answers_insert_own on viva_answers
  for insert with check (user_id = auth.uid());
drop policy if exists viva_answers_update_own on viva_answers;
create policy viva_answers_update_own on viva_answers
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists viva_answers_delete_own on viva_answers;
create policy viva_answers_delete_own on viva_answers
  for delete using (user_id = auth.uid());

drop policy if exists sim_attempts_own on simulation_attempts;
drop policy if exists sim_attempts_read_scoped on simulation_attempts;
create policy sim_attempts_read_scoped on simulation_attempts
  for select using (can_access_student(user_id));
drop policy if exists sim_attempts_insert_own on simulation_attempts;
create policy sim_attempts_insert_own on simulation_attempts
  for insert with check (user_id = auth.uid());
drop policy if exists sim_attempts_update_own on simulation_attempts;
create policy sim_attempts_update_own on simulation_attempts
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists sim_attempts_delete_own on simulation_attempts;
create policy sim_attempts_delete_own on simulation_attempts
  for delete using (user_id = auth.uid());

drop policy if exists case_attempts_own on clinical_case_attempts;
drop policy if exists case_attempts_read_scoped on clinical_case_attempts;
create policy case_attempts_read_scoped on clinical_case_attempts
  for select using (can_access_student(user_id));
drop policy if exists case_attempts_insert_own on clinical_case_attempts;
create policy case_attempts_insert_own on clinical_case_attempts
  for insert with check (user_id = auth.uid());
drop policy if exists case_attempts_update_own on clinical_case_attempts;
create policy case_attempts_update_own on clinical_case_attempts
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists case_attempts_delete_own on clinical_case_attempts;
create policy case_attempts_delete_own on clinical_case_attempts
  for delete using (user_id = auth.uid());

drop policy if exists mastery_own on mastery_records;
drop policy if exists mastery_read_scoped on mastery_records;
create policy mastery_read_scoped on mastery_records
  for select using (can_access_student(user_id));
drop policy if exists mastery_insert_own on mastery_records;
create policy mastery_insert_own on mastery_records
  for insert with check (user_id = auth.uid());
drop policy if exists mastery_update_own on mastery_records;
create policy mastery_update_own on mastery_records
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists mastery_delete_own on mastery_records;
create policy mastery_delete_own on mastery_records
  for delete using (user_id = auth.uid());

drop policy if exists competency_own on competency_evidence;
drop policy if exists competency_read_scoped on competency_evidence;
create policy competency_read_scoped on competency_evidence
  for select using (can_access_student(user_id));
drop policy if exists competency_insert_own on competency_evidence;
create policy competency_insert_own on competency_evidence
  for insert with check (user_id = auth.uid());
drop policy if exists competency_update_own on competency_evidence;
create policy competency_update_own on competency_evidence
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists competency_delete_own on competency_evidence;
create policy competency_delete_own on competency_evidence
  for delete using (user_id = auth.uid());

drop policy if exists learning_events_own on learning_events;
drop policy if exists learning_events_read_scoped on learning_events;
create policy learning_events_read_scoped on learning_events
  for select using (can_access_student(user_id));
drop policy if exists learning_events_insert_own on learning_events;
create policy learning_events_insert_own on learning_events
  for insert with check (user_id = auth.uid());
drop policy if exists learning_events_update_own on learning_events;
create policy learning_events_update_own on learning_events
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists learning_events_delete_own on learning_events;
create policy learning_events_delete_own on learning_events
  for delete using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 5. Credits: read by the access rule; writes remain admin-only (0002).
-- ---------------------------------------------------------------------

drop policy if exists credits_read_own on credits_ledger;
drop policy if exists credits_read_scoped on credits_ledger;
create policy credits_read_scoped on credits_ledger
  for select using (can_access_student(user_id));

-- ---------------------------------------------------------------------
-- 6. Audit logs: faculty no longer read them. The audit trail can name
--    actors and student records and has no assignment link to check
--    against, so default is deny. Administrators keep audit_admin_all.
-- ---------------------------------------------------------------------

drop policy if exists audit_read_faculty on audit_logs;
