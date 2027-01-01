-- =====================================================================
-- PHARMA VIRTUAL LAB — row-level security and permission regression tests
--
-- !! DISPOSABLE LOCAL DATABASE ONLY !!
--   Never run this file against a production or shared database.
--   It uses synthetic accounts and rolls back every change it makes.
--
-- Prerequisites: migrations 0001 through 0004 applied, and a Supabase-
-- compatible environment that provides the auth schema, auth.users,
-- auth.uid(), and the anon / authenticated roles (a local Supabase stack).
--
-- Run:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_regression.sql "$DISPOSABLE_DB_URL"
--
-- Each check prints PASS. The first failure aborts the script.
-- =====================================================================

begin;

-- Runs p_sql as an API role with a given JWT subject. Never raises.
-- ok=false means the statement was rejected; state holds its SQLSTATE.
create or replace function pg_temp.try_as(
  p_role text, p_uid uuid, p_sql text,
  out ok boolean, out state text, out affected bigint, out msg text
)
language plpgsql as $f$
begin
  ok := true; state := ''; affected := 0; msg := '';
  begin
    execute format('set local role %I', p_role);
    perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
    execute p_sql;
    get diagnostics affected = row_count;
    reset role;
  exception when others then
    ok := false; state := sqlstate; msg := sqlerrm;
  end;
end $f$;

create or replace function pg_temp.expect(p_name text, p_pass boolean)
returns void language plpgsql as $f$
begin
  if p_pass is distinct from true then
    raise exception 'FAILED: %', p_name;
  end if;
  raise notice 'PASS: %', p_name;
end $f$;

-- ---------------------------------------------------------------------
-- Synthetic accounts (all identifiers are fixed, non-real UUIDs)
--   A = student, B = other student, F = faculty, C = administrator,
--   G = account with no profile row.
-- ---------------------------------------------------------------------

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@synthetic.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@synthetic.test'),
  ('33333333-3333-3333-3333-333333333333', 'f@synthetic.test'),
  ('44444444-4444-4444-4444-444444444444', 'c@synthetic.test'),
  ('66666666-6666-6666-6666-666666666666', 'g@synthetic.test')
on conflict (id) do nothing;

insert into profiles (user_id, display_name, role) values
  ('11111111-1111-1111-1111-111111111111', 'Synthetic A', 'STUDENT'),
  ('22222222-2222-2222-2222-222222222222', 'Synthetic B', 'STUDENT'),
  ('33333333-3333-3333-3333-333333333333', 'Synthetic F', 'FACULTY'),
  ('44444444-4444-4444-4444-444444444444', 'Synthetic C', 'ADMIN')
on conflict (user_id) do update set role = excluded.role, display_name = excluded.display_name;

-- The sign-up trigger (0003) gives G a profile. Remove it to test the insert path.
delete from profiles where user_id = '66666666-6666-6666-6666-666666666666';

insert into experiments (id, slug, title, experiment_type)
  values ('exp-rls-synthetic', 'exp-rls-synthetic', 'Synthetic', 'titration')
  on conflict do nothing;

insert into experiment_attempts (user_id, experiment_id, experiment_version, attempt_number)
  values ('11111111-1111-1111-1111-111111111111', 'exp-rls-synthetic', 1, 1),
         ('22222222-2222-2222-2222-222222222222', 'exp-rls-synthetic', 1, 1)
  on conflict do nothing;

insert into credits_ledger (user_id, event_type, amount, reference_type, reference_id)
  values ('11111111-1111-1111-1111-111111111111', 'experiment_completed', 10, 'experiment', 'exp-rls-a'),
         ('22222222-2222-2222-2222-222222222222', 'experiment_completed', 25, 'experiment', 'exp-rls-b')
  on conflict do nothing;

-- ---------------------------------------------------------------------
-- 1. Students: own profile only, personal fields only
-- ---------------------------------------------------------------------

select pg_temp.expect('S1 student reads own profile',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select 1 from profiles where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('S2 student cannot read another student profile',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select 1 from profiles where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('S3 student can change own display_name',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$update profiles set display_name = 'Renamed' where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('S4 student can change own pharmd_year',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$update profiles set pharmd_year = 3 where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('S5 student CANNOT set own role to ADMIN',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$update profiles set role = 'ADMIN' where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('S6 student CANNOT set own role to FACULTY',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$update profiles set role = 'FACULTY' where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('S7 student CANNOT change own user_id',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$update profiles set user_id = '22222222-2222-2222-2222-222222222222' where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('S8 account without a profile CANNOT insert its own ADMIN profile',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '66666666-6666-6666-6666-666666666666',
    $q$insert into profiles (user_id, display_name, role) values ('66666666-6666-6666-6666-666666666666', 'x', 'ADMIN')$q$)));

select pg_temp.expect('S9 student CANNOT delete own profile',
  (select (not ok and state = '42501') or (ok and affected = 0) from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$delete from profiles where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('S10 student update of another profile changes 0 rows',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$update profiles set display_name = 'hacked' where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('S11 student cannot call set_profile_role for self',
  (select not ok and msg ilike '%administrator%' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select set_profile_role('11111111-1111-1111-1111-111111111111', 'ADMIN')$q$)));

select pg_temp.expect('S12 student cannot call set_profile_role for others',
  (select not ok and msg ilike '%administrator%' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select set_profile_role('22222222-2222-2222-2222-222222222222', 'ADMIN')$q$)));

-- ---------------------------------------------------------------------
-- 2. Faculty and administrator role administration
-- ---------------------------------------------------------------------

select pg_temp.expect('S13 faculty cannot call set_profile_role',
  (select not ok and msg ilike '%administrator%' from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select set_profile_role('11111111-1111-1111-1111-111111111111', 'ADMIN')$q$)));

savepoint s14;
select pg_temp.expect('S14 administrator can change another user role via set_profile_role',
  (select ok from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select set_profile_role('11111111-1111-1111-1111-111111111111', 'FACULTY')$q$)));
select pg_temp.expect('S15 administrator role change writes an audit record',
  (select count(*) >= 1 from audit_logs
    where action = 'profile_role_changed' and entity_id = '11111111-1111-1111-1111-111111111111'));
rollback to savepoint s14;

select pg_temp.expect('S16 administrator cannot demote self with set_profile_role',
  (select not ok and msg ilike '%own role%' from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select set_profile_role('44444444-4444-4444-4444-444444444444', 'STUDENT')$q$)));

select pg_temp.expect('S17 administrator direct role UPDATE is denied (must use the function)',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$update profiles set role = 'FACULTY' where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

-- ---------------------------------------------------------------------
-- 3. Anonymous callers
-- ---------------------------------------------------------------------

select pg_temp.expect('S18 anonymous caller cannot read profiles',
  (select not ok and state = '42501' from pg_temp.try_as('anon', null,
    $q$select 1 from profiles$q$)));

select pg_temp.expect('S19 anonymous caller cannot call set_profile_role',
  (select not ok and state = '42501' from pg_temp.try_as('anon', null,
    $q$select set_profile_role('11111111-1111-1111-1111-111111111111', 'ADMIN')$q$)));

-- ---------------------------------------------------------------------
-- 4. Learning records and credits (object-level authorization)
-- ---------------------------------------------------------------------

select pg_temp.expect('S20a student sees own credit row',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select 1 from credit_balances where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('S20b student does NOT see another student balance through credit_balances',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select 1 from credit_balances where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('S20c student does NOT read another student credits_ledger',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select 1 from credits_ledger where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('S21 student cannot insert credits directly',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$insert into credits_ledger (user_id, event_type, amount, reference_type, reference_id)
       values ('11111111-1111-1111-1111-111111111111', 'experiment_completed', 999, 'experiment', 'forged')$q$)));

select pg_temp.expect('S22 student sees only own learning attempts',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select 1 from experiment_attempts where user_id <> '11111111-1111-1111-1111-111111111111'$q$)));

-- ---------------------------------------------------------------------
-- 5. Sign-up profile trigger (0003)
-- ---------------------------------------------------------------------

savepoint t1;
insert into auth.users (id, email, raw_user_meta_data)
  values ('55555555-5555-5555-5555-555555555555', 't1@synthetic.test',
          '{"display_name":"T1","role":"ADMIN"}');
select pg_temp.expect('T1 sign-up creates a STUDENT profile even if metadata requests ADMIN',
  (select role::text = 'STUDENT' from profiles where user_id = '55555555-5555-5555-5555-555555555555'));
rollback to savepoint t1;

savepoint t2;
insert into auth.users (id, email, raw_user_meta_data)
  values ('55555555-5555-5555-5555-555555555555', 't2@synthetic.test',
          jsonb_build_object('display_name', repeat('x', 200)));
select pg_temp.expect('T2 over-long display name is truncated to 80 characters',
  (select char_length(display_name) = 80 from profiles where user_id = '55555555-5555-5555-5555-555555555555'));
rollback to savepoint t2;

savepoint t3;
insert into auth.users (id, email, raw_user_meta_data)
  values ('55555555-5555-5555-5555-555555555555', 't3@synthetic.test', '{}');
select pg_temp.expect('T3 missing display name falls back to Learner',
  (select display_name = 'Learner' from profiles where user_id = '55555555-5555-5555-5555-555555555555'));
rollback to savepoint t3;

-- T4: a failed profile creation must abort the sign-up, leaving no account row.
savepoint t4;
create function pg_temp.fail_profile() returns trigger language plpgsql as $f$
begin raise exception 'simulated profile failure'; end $f$;
create trigger t4_fail before insert on profiles for each row execute function pg_temp.fail_profile();
savepoint t4i;
do $t4$
begin
  insert into auth.users (id, email) values ('55555555-5555-5555-5555-555555555555', 't4@synthetic.test');
  raise exception 'expected the sign-up insert to fail';
exception when others then
  if sqlerrm not like '%simulated profile failure%' then raise; end if;
end
$t4$;
rollback to savepoint t4i;
select pg_temp.expect('T4 failed profile creation aborts sign-up (no half-created account)',
  (select count(*) = 0 from auth.users where id = '55555555-5555-5555-5555-555555555555'));
rollback to savepoint t4;

-- ---------------------------------------------------------------------
-- ---------------------------------------------------------------------
-- 6. Faculty privacy (migration 0004): access only to assigned students.
--    Administrator access is preserved. All data is synthetic.
-- ---------------------------------------------------------------------

-- Explicit assignment: faculty F -> student A, recorded by administrator C.
insert into faculty_assignments (faculty_user_id, student_user_id, assigned_by)
  values ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444');

-- Synthetic audit row, so the audit-denial check (F10) is meaningful on any database.
insert into audit_logs (actor_id, action, entity_type, entity_id, details)
  values ('44444444-4444-4444-4444-444444444444', 'synthetic_privacy_test', 'profile', 'synthetic', '{}');

select pg_temp.expect('F0 precondition: audit_logs holds at least one row for the audit check',
  (select count(*) > 0 from audit_logs));

select pg_temp.expect('F1 faculty reads the profile of an ASSIGNED student',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from profiles where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('F2 faculty CANNOT read the profile of an UNASSIGNED student',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from profiles where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('F3 faculty reads learning attempts of an ASSIGNED student',
  (select ok and affected >= 1 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from experiment_attempts where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('F4 faculty CANNOT read learning attempts of an UNASSIGNED student',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from experiment_attempts where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('F5 faculty CANNOT read the credit ledger of an UNASSIGNED student',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from credits_ledger where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('F6a faculty sees the credit balance of an ASSIGNED student',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from credit_balances where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('F6b faculty CANNOT see the credit balance of an UNASSIGNED student',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from credit_balances where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('F7 faculty CANNOT change an ASSIGNED student profile (0 rows)',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$update profiles set display_name = 'Tampered' where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('F8 faculty CANNOT insert a learning attempt for an ASSIGNED student',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$insert into experiment_attempts (user_id, experiment_id, experiment_version, attempt_number)
       values ('11111111-1111-1111-1111-111111111111', 'exp-rls-synthetic', 1, 99)$q$)));

select pg_temp.expect('F9 faculty CANNOT delete an ASSIGNED student learning attempt (0 rows)',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$delete from experiment_attempts where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('F10 faculty CANNOT read audit logs',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from audit_logs$q$)));

select pg_temp.expect('F11 faculty CANNOT assign themselves to an UNASSIGNED student',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$insert into faculty_assignments (faculty_user_id, student_user_id) values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222')$q$)));

select pg_temp.expect('F12 faculty reads their OWN assignments',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from faculty_assignments where faculty_user_id = '33333333-3333-3333-3333-333333333333'$q$)));

select pg_temp.expect('F13 student cannot see any faculty assignment',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select 1 from faculty_assignments$q$)));

do $$
declare rejected boolean := false;
begin
  begin
    insert into faculty_assignments (faculty_user_id, student_user_id)
      values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
  exception when others then
    rejected := true;
  end;
  perform pg_temp.expect('F14 assignment whose assignee is not FACULTY is rejected by the database', rejected);
end $$;

do $$
declare rejected boolean := false;
begin
  begin
    insert into faculty_assignments (faculty_user_id, student_user_id)
      values ('33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333');
  exception when others then
    rejected := true;
  end;
  perform pg_temp.expect('F15 an assignment of a user to themselves is rejected', rejected);
end $$;

-- Revocation takes effect immediately.
delete from faculty_assignments where faculty_user_id = '33333333-3333-3333-3333-333333333333' and student_user_id = '11111111-1111-1111-1111-111111111111';

select pg_temp.expect('F16 after revocation, faculty loses access to the former student',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from profiles where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

-- Administrator access is preserved.
select pg_temp.expect('AD1 administrator reads an UNASSIGNED student profile',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select 1 from profiles where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('AD2 administrator reads an UNASSIGNED student learning attempt',
  (select ok and affected >= 1 from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select 1 from experiment_attempts where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('AD3 administrator reads an UNASSIGNED student credit ledger',
  (select ok and affected >= 1 from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select 1 from credits_ledger where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

select pg_temp.expect('AD4 administrator reads audit logs',
  (select ok and affected >= 1 from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select 1 from audit_logs$q$)));

select pg_temp.expect('AD5 administrator can create an assignment for a FACULTY member',
  (select ok from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$insert into faculty_assignments (faculty_user_id, student_user_id, assigned_by)
       values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444')$q$)));


-- ---------------------------------------------------------------------
-- 7. Migration 0005: viva answer key, content_versions, audit, progress.
--    Added 2026-12-27 (Prompt 30 Part C). WRITTEN, NOT RUN: no PostgreSQL
--    in the sandbox that wrote it. Run only on a disposable local stack.
--    Section 7 relies on the rows and assignments created above:
--    F -> B is assigned (AD5); F -> A was revoked (F16).
-- ---------------------------------------------------------------------

insert into viva_questions (id, experiment_id, concept_id, question_type, question_text, options, correct_answer, content_status)
  values ('viva-rls-synthetic', 'exp-rls-synthetic', 'synthetic-concept', 'short-answer',
          'Synthetic question text', '[]'::jsonb, 'SYNTHETIC-KEY-VALUE', 'PUBLISHED')
  on conflict do nothing;

insert into content_versions (entity_type, entity_id, version, changed_by, snapshot)
  values ('viva_question', 'viva-rls-synthetic', 1, '44444444-4444-4444-4444-444444444444',
          '{"correct_answer":"SYNTHETIC-KEY-VALUE"}'::jsonb)
  on conflict do nothing;

-- V1 student can read the question text (granted column)
select pg_temp.expect('V1 student reads viva question_text',
  (select ok and affected = 1 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select question_text from viva_questions where id = 'viva-rls-synthetic'$q$)));

-- V2 student cannot read the answer key column
select pg_temp.expect('V2 student CANNOT select viva_questions.correct_answer',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select correct_answer from viva_questions where id = 'viva-rls-synthetic'$q$)));

-- V3 select * is refused for students (it includes correct_answer)
select pg_temp.expect('V3 student CANNOT select * from viva_questions',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select * from viva_questions$q$)));

-- V4 anonymous callers cannot read the answer key column
select pg_temp.expect('V4 anonymous caller CANNOT select correct_answer',
  (select not ok and state = '42501' from pg_temp.try_as('anon', null,
    $q$select correct_answer from viva_questions$q$)));

-- V5 student cannot use the named answer-key function
select pg_temp.expect('V5 student CANNOT call viva_answer_key',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select * from viva_answer_key('exp-rls-synthetic')$q$)));

-- V6 assigned faculty member can use the named answer-key function
select pg_temp.expect('V6 faculty CAN call viva_answer_key',
  (select ok and affected >= 1 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select * from viva_answer_key('exp-rls-synthetic')$q$)));

-- V7 administrator can use the named answer-key function
select pg_temp.expect('V7 administrator CAN call viva_answer_key',
  (select ok and affected >= 1 from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select * from viva_answer_key('exp-rls-synthetic')$q$)));

-- V8 faculty cannot read audit logs (re-checked for 0005)
select pg_temp.expect('V8 faculty CANNOT read audit_logs',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from audit_logs$q$)));

-- V9 faculty cannot read the content_versions snapshot (narrowed to ADMIN in 0005)
select pg_temp.expect('V9 faculty CANNOT read content_versions snapshots',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from content_versions$q$)));

-- V10 administrator keeps content_versions access
select pg_temp.expect('V10 administrator reads content_versions',
  (select ok and affected >= 1 from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select 1 from content_versions$q$)));

-- V11 faculty sees the progress of an ASSIGNED student (B, via AD5) ...
select pg_temp.expect('V11 faculty reads progress of ASSIGNED student B',
  (select ok and affected >= 1 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from experiment_attempts where user_id = '22222222-2222-2222-2222-222222222222'$q$)));

-- V12 ... and not the progress of an UNASSIGNED student (A, revoked at F16)
select pg_temp.expect('V12 faculty CANNOT read progress of UNASSIGNED student A',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select 1 from experiment_attempts where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

-- V13 a student cannot read another student's rows (progress)
select pg_temp.expect('V13 student A CANNOT read student B experiment_attempts',
  (select ok and affected = 0 from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select 1 from experiment_attempts where user_id = '22222222-2222-2222-2222-222222222222'$q$)));


-- ---------------------------------------------------------------------
-- 8. Migration 0006: audited admin helpers (owner only, audit rows).
--    Added 2026-12-27 (Prompt 31 Part D). Runs after section 7, so the
--    role changes below cannot affect earlier checks.
--    Ids: A = 1111…, B = 2222…, F = 3333… (FACULTY), C = 4444… (ADMIN).
-- ---------------------------------------------------------------------

-- Clear any user session left by try_as(), so the owner calls below run with no JWT.
select set_config('request.jwt.claim.sub', '', true);

do $$
begin
  perform admin_set_profile_role('22222222-2222-2222-2222-222222222222', 'FACULTY');
  perform pg_temp.expect('H1 database owner sets a role with admin_set_profile_role (no session)',
    (select role = 'FACULTY' from profiles where user_id = '22222222-2222-2222-2222-222222222222'));
end $$;

select pg_temp.expect('H2 the role change writes an audit row (actor sql-editor, old and new values)',
  (select count(*) >= 1 from audit_logs
    where action = 'profile_role_changed' and entity_id = '22222222-2222-2222-2222-222222222222'
      and details ->> 'actor' = 'sql-editor' and details ->> 'to' = 'FACULTY'
      and details ? 'from'));

select pg_temp.expect('H3 a student CANNOT call admin_set_profile_role for self',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$select admin_set_profile_role('11111111-1111-1111-1111-111111111111', 'ADMIN')$q$)));

select pg_temp.expect('H4 an administrator session CANNOT call admin_set_profile_role (owner only)',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '44444444-4444-4444-4444-444444444444',
    $q$select admin_set_profile_role('11111111-1111-1111-1111-111111111111', 'ADMIN')$q$)));

select pg_temp.expect('H5 anonymous caller CANNOT call admin_assign_faculty',
  (select not ok and state = '42501' from pg_temp.try_as('anon', null,
    $q$select admin_assign_faculty('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111')$q$)));

select pg_temp.expect('H6 faculty CANNOT call admin_assign_faculty to assign a student to self',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '33333333-3333-3333-3333-333333333333',
    $q$select admin_assign_faculty('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111')$q$)));

select pg_temp.expect('H7 a student CANNOT escalate own role by direct update (guard, 0003)',
  (select not ok and state = '42501' from pg_temp.try_as('authenticated', '11111111-1111-1111-1111-111111111111',
    $q$update profiles set role = 'ADMIN' where user_id = '11111111-1111-1111-1111-111111111111'$q$)));

select pg_temp.expect('H15 service_role CANNOT call admin_set_profile_role (owner only)',
  (select not ok and state = '42501' from pg_temp.try_as('service_role', null,
    $q$select admin_set_profile_role('11111111-1111-1111-1111-111111111111', 'ADMIN')$q$)));

do $$
begin
  perform admin_assign_faculty('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111');
  perform pg_temp.expect('H8 database owner creates a faculty assignment with the helper',
    (select count(*) = 1 from faculty_assignments
      where faculty_user_id = '33333333-3333-3333-3333-333333333333'
        and student_user_id = '11111111-1111-1111-1111-111111111111'));
end $$;

select pg_temp.expect('H9 the assignment writes an audit row (actor sql-editor)',
  (select count(*) >= 1 from audit_logs
    where action = 'faculty_assignment_created'
      and entity_id = '33333333-3333-3333-3333-333333333333:11111111-1111-1111-1111-111111111111'
      and details ->> 'actor' = 'sql-editor'));

do $$
declare rejected boolean := false;
begin
  begin
    perform admin_assign_faculty('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
  exception when others then
    rejected := true;
  end;
  perform pg_temp.expect('H10 the helper refuses an assignee who is not FACULTY (guard, 0004)', rejected);
end $$;

do $$
begin
  perform admin_remove_faculty_assignment('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111');
  perform pg_temp.expect('H11 database owner removes a faculty assignment with the helper',
    (select count(*) = 0 from faculty_assignments
      where faculty_user_id = '33333333-3333-3333-3333-333333333333'
        and student_user_id = '11111111-1111-1111-1111-111111111111'));
end $$;

select pg_temp.expect('H12 the removal writes an audit row (actor sql-editor)',
  (select count(*) >= 1 from audit_logs
    where action = 'faculty_assignment_removed'
      and entity_id = '33333333-3333-3333-3333-333333333333:11111111-1111-1111-1111-111111111111'
      and details ->> 'actor' = 'sql-editor'));

do $$
declare rejected boolean := false;
begin
  begin
    perform admin_remove_faculty_assignment('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111');
  exception when others then
    rejected := true;
  end;
  perform pg_temp.expect('H13 removing an assignment that does not exist is refused', rejected);
end $$;

do $$
declare rejected boolean := false;
begin
  begin
    perform admin_set_profile_role('99999999-9999-9999-9999-999999999999', 'STUDENT');
  exception when others then
    rejected := true;
  end;
  perform pg_temp.expect('H14 setting the role of an unknown user is refused', rejected);
end $$;

rollback;
