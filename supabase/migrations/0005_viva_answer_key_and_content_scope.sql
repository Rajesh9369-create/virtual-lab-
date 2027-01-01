-- =====================================================================
-- PHARMA VIRTUAL LAB — 0005: viva answer key and content-history scope
--
-- Written 2026-12-27. NOT run against any live Supabase project.
-- Verified only by static SQL-text checks (tests/security/answer-key.test.mjs).
--
-- Non-destructive. No table, column, row, policy or record is dropped or
-- altered except the one content_versions policy named in section 2.
-- Migrations 0001–0004 are not edited.
--
-- 1. viva_questions.correct_answer
--    Approach: column-level privileges, not a view.
--    Why: the existing row policy content_read_published_viva (0002) keeps
--    working unchanged, so no policy is weakened and no second object needs
--    to stay in step with the table. A view would duplicate the column list.
--    Effect: anon and authenticated lose table-level SELECT and receive
--    SELECT on every column except correct_answer.
--    Assumption: Supabase's default public-schema grants give anon and
--    authenticated table-level SELECT. This is the usual default, not
--    checked on a live project.
--    Service role (server-side scoring) is not affected by these revokes.
--
-- 2. content_versions
--    content_versions_read_own (0002) let every FACULTY and ADMIN read
--    snapshot jsonb. A snapshot of a viva question can carry its
--    correct_answer, so faculty read of snapshots is narrowed to ADMIN.
--    No application code reads content_versions (checked: src/backend).
--
-- 3. audit_logs
--    Already admin-only: 0004 section 6 dropped audit_read_faculty, and
--    audit_admin_all (0002) is the only read policy. Nothing changed here.
--
-- 4. Named answer-key path for faculty
--    viva_answer_key(p_experiment_id) returns question id and correct_answer
--    for one experiment. It is SECURITY DEFINER, checks is_faculty() (which
--    includes ADMIN), and is executable by authenticated only. Students are
--    refused by the function. Anonymous callers have no execute right.
--    Service role may read the table directly for server-side scoring.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Column-level privileges on viva_questions
-- ---------------------------------------------------------------------

revoke all on viva_questions from anon, authenticated;

grant select (
  id, experiment_id, concept_id, question_type, question_text, options,
  explanation, difficulty, reference_id, version, verification_status,
  content_status, created_at
) on viva_questions to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Named answer-key path (faculty and administrators)
-- ---------------------------------------------------------------------

create or replace function viva_answer_key(p_experiment_id text)
returns table (id text, correct_answer text)
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if not is_faculty() then
    raise exception 'viva answer key is available to faculty and administrators only'
      using errcode = '42501';
  end if;
  return query
    select v.id, v.correct_answer
    from viva_questions v
    where v.experiment_id = p_experiment_id;
end;
$$;

revoke all on function viva_answer_key(text) from public, anon;
grant execute on function viva_answer_key(text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. content_versions: faculty read removed, administrators keep access
-- ---------------------------------------------------------------------

drop policy if exists content_versions_read_own on content_versions;

create policy content_versions_read_admin on content_versions
  for select using (is_admin());
