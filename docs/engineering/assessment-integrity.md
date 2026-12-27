# Assessment integrity: design and current state

Status: design note, updated 2026-12-27 (`date -u`). Nothing here has run on a live Supabase project. Confidence on database claims: **medium**, from SQL-text checks only (`tests/security/answer-key.test.mjs`, `tests/security/faculty-policy.test.mjs`).

## 1. Current position

Browser-side grading exposes answers. The viva banks in `src/data/viva.ts` (`VIVA_BANKS`) and the Beer–Lambert bank in `src/data/beerLambert.ts` carry `correct` flags, and these ship in `dist/index.html` (66 `correct:!0` flags in the 2026-12-27 build). A student can read the answers in the page source.

Therefore viva and mastery results are **self-check evidence only**. They are stored on the device and are not verified assessment.

## 2. Target design (server-side grading, not built)

1. **Delivery without the key.** Students read questions through `viva_questions` without `correct_answer`. Column privileges from migration 0005 already enforce this in the schema, once applied.
2. **Submission.** Students write `viva_attempts` and `viva_answers` (0001). Writes are owner-only (`viva_attempts_own`, `viva_answers_own`, 0002).
3. **Scoring on the server.** A SECURITY DEFINER function, or an edge function (none exists; there is no `supabase/functions/`), scores the answers and writes the result. It reads the key with the service role, or through `viva_answer_key()` for faculty review. The client never receives the key.
4. **Results scoped by programme and experiment.** Use the existing learning tables (`experiment_attempts`, `experiment_results`, `mastery_records`), which 0004 already scopes.
5. **Faculty read under RLS.** `can_access_student()` and `faculty_assignments` (0004) limit faculty to assigned students.

## 3. Migrations in the repository

- `0001_initial_schema.sql`: `viva_questions` (with `correct_answer`), `viva_attempts`, `viva_answers`, `experiment_attempts`, `experiment_results`, `mastery_records`, `content_versions`, `audit_logs`.
- `0002_rls_policies.sql`: RLS on all tables; owner-only writes; `content_read_published_viva` (row policy, unchanged).
- `0003_account_permissions.sql`: column-level grants on `profiles`; role escalation blocked.
- `0004_faculty_assignment_privacy.sql`: assignment-scoped faculty read; **drops `audit_read_faculty`** (section 6), so faculty no longer read audit logs.
- `0005_viva_answer_key_and_content_scope.sql` (new, not run live): column-level revoke of `correct_answer`; `viva_answer_key()` for faculty; `content_versions` read limited to administrators.
- `supabase/tests/rls_regression.sql`: disposable-database RLS tests. Not extended for 0005 because it needs a live local stack.

## 4. What 0005 changes, and what it does not

- **`viva_questions.correct_answer`.** Anonymous and authenticated users lose table-level select and receive select on the other 13 columns only. Chosen over a view: the existing row policy keeps working, and no second object has to stay in step with the table. Service role is unaffected.
- **Faculty and the answer key.** `viva_answer_key(p_experiment_id)` returns `id` and `correct_answer` for one experiment. It checks `is_faculty()` (FACULTY and ADMIN) and is executable by `authenticated` only.
- **`content_versions`.** Faculty read is removed; administrators keep access. Reason: snapshots are free-form `jsonb` and can hold a viva question's `correct_answer`. No application code reads `content_versions` (checked in `src/backend`).
- **Not changed.** No existing policy is weakened. No table, row or record is dropped.

## 5. Gaps still open

- **Options JSON.** `viva_questions.options` is `jsonb`. The migration cannot stop content authors from putting a `correct` flag inside an option. Content rule: options must not encode the key. Not testable in SQL.
- **Explanations.** `explanation` is readable by students. If an explanation names the answer, it leaks. Content rule, not enforced.
- **Supabase default grants.** Section 4 assumes anon and authenticated have table-level select by default. Not checked on a live project.
- **Admin content listing.** `src/backend/supabaseAdapter.ts` (`listContent`) selects `title` from `viva_questions`, which has no `title` column. The error is ignored, so viva questions are silently absent from the list. Existing defect; not fixed here.
- **Faculty key access.** Any faculty member can call `viva_answer_key()` for any experiment, not only assigned students. Whether that is acceptable is a product decision (section 6).

## 6. What the product owner must provide

- A Supabase project with migrations 0001–0005 applied, and a decision on who may read answer keys.
- Auth providers (email, institutional SSO if required).
- The faculty and admin role rules, and how assignments are made.
- Whether results are shown to students before or after faculty review.

## 7. Labels: self-check wording (state after commit `497ca9f`)

Accurate now:
- `src/components/experiment/ExperimentShell.tsx`: "Self-attested mastery, recorded on this device only. Not verified by a teacher or institution."
- `src/components/experiment/beerLambert/BeerLambertResult.tsx`: "Mastery still depends on the viva, and is self-attested and stored on this device."
- `src/pages/Progress.tsx`: mastery ring labelled "Self-attested, this device"; section says "Self-attested on this device; not verified."
- `src/components/viva/VivaEngine.tsx`: "Recorded on this device as a completed self-check." and "Not a completed self-check."
- `src/components/LearningLoop.tsx`: "repeated from first curiosity to self-attested mastery."
- `src/components/experiment/ExperimentShell.tsx`: "Your aliquot (typed, self-checked)".
- `src/pages/BPharm.tsx`: "its credits as stated in the source".
- `src/components/experiment/titration/TitrationOutcome.tsx`: invalid-input message now tells the student to press "Insert recorded values" or enter values.

Kept on purpose ("Validated" means a calculation check passed, and says nothing about server verification):
- `src/components/experiment/dilution/DilutionResult.tsx`: "Validated: your typed calculation and the simulated preparation both meet the educational tolerance."
- `src/data/beerLambert.ts`: "Validated practical evidence" (gate label).

Code comments and test names still say "completed assessment" (`src/progress/assessment.ts`, `src/progress/types.ts`, `src/progress/practical.ts`, `tests/assessment/*`). They are internal and were left as they are.

## 8. Corrections to earlier versions of this note

- Earlier text said `audit_read_faculty` still let faculty read audit logs. That was wrong: migration 0004 (section 6) had already dropped it.
- Earlier text said `content_versions_read_own` was left open for review. Migration 0005 now narrows it to administrators.

## 9. Out of scope here

Building the server-side path, and any further RLS or label change. Each is a separate piece of work.

## 10. Revision (Prompt 27 Part D)

The Progress page shows "Revision": self-study suggestions derived from the current programme's own events (`src/progress/revision.ts`). They use stored practical evidence, the latest complete viva run's first-attempt wrong question ids (`wrongQuestionIds`, added to `VivaRunRecord`; runs saved before this field have none), and the experiment status. They are labelled as self-study, not an assessment, and they change no mastery, credit or completion.
