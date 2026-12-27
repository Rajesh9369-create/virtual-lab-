# Assessment integrity: design only (no code)

Status: design note, dated 2026-12-27 (`date -u`). Nothing here is built or deployed.

## 1. The current position

Browser-side grading exposes answers. The viva banks are in `src/data/viva.ts` (`VIVA_BANKS`, with `correct: true` flags) and the Beer–Lambert bank is in `src/data/beerLambert.ts`. The app grades in the browser, so the flags ship in `dist/index.html`. We verified this by grep on the built file (2026-12-27). A student can read the answers in the page source.

Therefore the current viva and mastery results are **self-check evidence only**. They are stored on the device, and they are not verified assessment.

## 2. Target design (server-side grading)

Use the existing Supabase setup. Nothing here is built.

1. **Delivery without answer flags.** Serve a view or RPC that returns question text and options, never `correct_answer`. Source: `viva_questions` in `supabase/migrations/0001_initial_schema.sql`.
2. **Submission.** Students write `viva_attempts` and `viva_answers` (0001). Writes stay owner-only (`viva_attempts_own`, `viva_answers_own` in `0002_rls_policies.sql`).
3. **Server-side scoring.** A SECURITY DEFINER function, or an edge function (none exists: there is no `supabase/functions/`), reads `correct_answer`, scores, and writes the result. The client never sees the key.
4. **Per-programme scoped results.** Results are keyed by programme and experiment. Use the existing learning tables (`experiment_attempts`, `experiment_results`, `mastery_records`), which 0004 already scopes.
5. **Faculty read under RLS.** Use `can_access_student()` (`0004_faculty_assignment_privacy.sql`) and `faculty_assignments`. Faculty see only assigned students.

## 3. What is already in the repo

- `0001_initial_schema.sql`: `viva_questions` (with `correct_answer`), `viva_attempts`, `viva_answers`, `experiment_attempts`, `experiment_results`, `mastery_records`.
- `0002_rls_policies.sql`: RLS on all tables; owner-only writes.
- `0003_account_permissions.sql`: least-privilege column grants on `profiles`; role escalation blocked.
- `0004_faculty_assignment_privacy.sql`: assignment-scoped faculty read via `can_access_student`.
- `supabase/tests/rls_regression.sql`: disposable-database RLS tests (does not yet test `viva_questions` answer columns).
- `src/backend/mode.ts`, `supabaseAdapter.ts`, `devAdapter.ts`: backend selection. Production fails closed without a valid Supabase configuration.

## 4. Gaps found while reading the migrations

- **`viva_questions.correct_answer` is readable by select.** `content_read_published_viva` (0002) allows any published row, with no column restriction. No migration revokes select on `viva_questions` from `anon` or `authenticated`. Under Supabase's default grants this is probably readable with the public anon key. Not tested on a live project. Confidence: medium.
- **Two faculty policies are not assignment-scoped.** `content_versions_read_own` and `audit_read_faculty` (0002, lines 221 and 227) let any faculty member read all rows.

## 5. What the product owner must provide

- A Supabase project (URL and anon key), with migrations 0001–0004 applied.
- Auth providers (email, institutional SSO if required).
- Decision on who is faculty and who is admin, and how assignments are made.
- Decision on whether results are shown to students before or after faculty review.

## 6. Labels that must say "self-check" until this exists

Already correct:
- `src/components/experiment/ExperimentShell.tsx:940`: "Self-attested mastery, recorded on this device only. Not verified by a teacher or institution."
- `src/components/experiment/beerLambert/BeerLambertResult.tsx:98`: "Mastery still depends on the viva, and is self-attested and stored on this device."
- `src/pages/Progress.tsx:511–512`: "Self-attested on this device; not verified."

Imply verified assessment (not changed in this prompt):
- `src/components/viva/VivaEngine.tsx:349`: "Recorded on this device as a completed assessment." Says "assessment" without the self-check qualifier.
- `src/components/viva/VivaEngine.tsx:201`: status "Complete" with no self-check qualifier.
- `src/pages/Progress.tsx:353`: ring labelled "Mastery" with no qualifier at that point (the qualifier is in the section below).
- `src/components/LearningLoop.tsx:28`: "defended mastery".
- `src/components/experiment/ExperimentShell.tsx:1448`: "Your aliquot (typed, assessed)".
- `src/components/experiment/dilution/DilutionResult.tsx:62`: "Validated: …" (credit wording on a self-check result).
- `src/pages/BPharm.tsx:93`: "its verified credits" (credit verification not established for every row).

## 7. Out of scope here

Building the server-side path, changing any label, and changing any RLS policy. Each is a separate prompt.
