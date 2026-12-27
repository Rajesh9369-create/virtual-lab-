# Supabase setup guide (for the product owner)

Status: **documentation only. None of these steps has been run on a live Supabase project.** Everything below is checked against the files in this repository, not against the Supabase website. Where a step depends on the Supabase or Vercel interface, it is marked **UNVERIFIED** and may have changed.

Dated: 2026-12-27 (from `date -u`).

What this guide does: connects the deployed app to a Supabase database, so that sign-in works and the database enforces access rules. Until this is done, the app runs in **fail-closed** mode: public lab content still works, but sign-in is refused with "Backend not configured".

---

## Before you start

- You need: a Supabase account, access to the Vercel project for this app, and a developer for steps 9 and 10 (they touch database roles).
- **Never paste the service-role key or the database password into the app, the repository, Vercel's client-side variables, or this chat.** The app does not need them.
- Two values are needed from Supabase: the **project URL** and the **anon (public) key**. The anon key is public by design. Security is enforced by row-level security in the database (`supabase/migrations/0002_rls_policies.sql`).

---

## Steps

1. **Create a Supabase project.** Sign in at Supabase, choose *New project*, and give it a name and a region. Choose a database password and store it in a password manager. **UNVERIFIED:** the free plan's current limits. Check them on Supabase's pricing page before you rely on them.

2. **Wait until the project shows as ready.** The dashboard indicates when the database has finished starting.

3. **Apply the migrations in this exact order**, one file at a time, in the **SQL Editor** (*New query*, paste the whole file, *Run*). Stop and report if any file shows an error.
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_policies.sql`
   3. `supabase/migrations/0003_account_permissions.sql`
   4. `supabase/migrations/0004_faculty_assignment_privacy.sql`
   5. `supabase/migrations/0005_viva_answer_key_and_content_scope.sql`

   Do not edit the files. Do not run any file from `supabase/tests/` on this project. `rls_regression.sql` is for a disposable local database only.
   **UNVERIFIED:** that each file applies cleanly on a live project. The migrations were checked by static SQL-text tests (`tests/security/*.test.mjs`) but not run against a live database.

4. **Turn on email sign-in (email only, to start).** In the dashboard, open *Authentication → Sign In / Providers* (**UNVERIFIED** label, the menu may differ) and make sure **Email** is on. Leave other providers off. Decide whether *Confirm email* is on. The app supports both: when confirmation is needed, it tells the student to check their email (`needsEmailConfirmation` in `src/backend/supabaseAdapter.ts`).

5. **Set the site URL.** In *Authentication → URL Configuration*, set the site URL to the deployed app address (the Vercel production URL). **UNVERIFIED** that this is the only redirect setting needed.

6. **Copy the two public values.** In *Project Settings → API*, copy:
   - the **Project URL**, which becomes `VITE_SUPABASE_URL`;
   - the **anon public** key, which becomes `VITE_SUPABASE_ANON_KEY`.

   Do not copy the `service_role` key.

7. **Add the two variables to Vercel.** In the Vercel project, open *Settings → Environment Variables* and add exactly these names:
   - `VITE_SUPABASE_URL` = the Project URL (must start with `https://`)
   - `VITE_SUPABASE_ANON_KEY` = the anon public key

   Choose *Production* (add *Preview* only if you want preview deployments to connect). **Do not** add `VITE_DEMO_MODE`. The app treats it as demonstration mode, and `.env.example` says never to set it on a deployment that handles real accounts.
   These values are read at **build** time (`src/backend/index.ts`, `vite.config.ts`). The security policy in the built page is also narrowed to the Supabase origin at build time (`cspPlugin` in `vite.config.ts`).

8. **Redeploy.** Changing environment variables does not change a deployed build. Start a new production deployment after step 7.

9. **Create the first administrator (developer step, SQL Editor, database owner).** New accounts are always `STUDENT` (`handle_new_auth_user`, migration 0003). The app has **no screen** that changes roles. The function `set_profile_role` (migration 0003) can change roles, but it needs a signed-in administrator session, and the SQL Editor has none. From the function text, `auth.uid()` should be empty there, so the function would raise "Unauthenticated request" (**UNVERIFIED:** not checked on a live project)` is empty there, so the function raises "Unauthenticated request"). So the first administrator is made directly:
    1. Find the account's user id: *Authentication → Users*, copy the id of the account that belongs to the person.
    2. In the SQL Editor (*New query*), run, with the id filled in:
       ```sql
       update profiles set role = 'ADMIN' where user_id = '<the account id>';
       ```
    3. Check: `select user_id, role from profiles where user_id = '<the account id>';` must show `ADMIN`.

   The SQL Editor runs as the database owner, so the guard `profiles_guard_update` (migration 0003) allows the change. This statement writes **no** `audit_logs` row, unlike `set_profile_role`. Record who made the change and when, in your own log. **UNVERIFIED:** not run on a live project. Defect D-1 below.

10. **Assign faculty to students (developer step, SQL Editor, database owner).** Faculty access is limited to rows in `faculty_assignments` (migration 0004). A faculty member reads a student's records only through such a row. Do these in order:
    1. Make the faculty account `FACULTY` (same method as step 9):
       ```sql
       update profiles set role = 'FACULTY' where user_id = '<faculty account id>';
       ```
    2. Assign one student. The trigger `faculty_assignments_guard` rejects the row unless the faculty account is already `FACULTY`, and the table rejects a user assigned to themselves:
       ```sql
       insert into faculty_assignments (faculty_user_id, student_user_id, assigned_by)
       values ('<faculty account id>', '<student account id>', '<your administrator account id>');
       ```
    3. Check: `select * from faculty_assignments;` shows the row.
    4. Revoke: `delete from faculty_assignments where faculty_user_id = '<faculty account id>' and student_user_id = '<student account id>';`. Access ends at once (test F16 in `rls_regression.sql`).

   Record each assignment and its reason. This writes **no** `audit_logs` row either. **UNVERIFIED:** not run on a live project. Defect D-1 below.

   **Defects found while writing steps 9 and 10 (not fixed; no migration created in Prompt 30):**
   - **D-1, no administrator screen.** Role changes and faculty assignments have no screen, and `set_profile_role` has no caller in `src` or `tests`. Proposed fix: a separate prompt adds an administrator-only screen that calls `set_profile_role` and an assignment function, with tests. Until then these steps are owner-only.
   - **D-2, owner statements write no audit row.** Steps 9 and 10 bypass `set_profile_role`, so `audit_logs` (administrative actions) has no entry. Proposed fix: a future migration adds an assignment function that writes `audit_logs`, and the owner uses it instead of direct SQL.

11. **Confirm that the app has left fail-closed mode.** Open the deployed site at `/#/signin`. The status panel must read **"Connected to Supabase"**. It must not read "Backend not configured" or "Development mode". The administrator page at `/#/admin` shows "Connected to Supabase PostgreSQL" in the same way. The labels come from `src/backend/index.ts` and `src/pages/SignIn.tsx`.

---

## Post-setup test list

Run these on the live project, in order. Record the date and the result of each. Use test accounts only, never a real student's details.

1. **Create a student.** On `/#/signin`, sign up with a test email and password. Check the profile row appears in the `profiles` table with role `STUDENT`. Expected: role `STUDENT`.
2. **Create a faculty account.** Sign up a second test account, then make it `FACULTY` (step 10, part 1). Expected: role `FACULTY`. Confirm that no student-facing page changes for this account.
3. **Confirm a student cannot read viva answer keys.** Signed in as the test student, run a query against `viva_questions` through the API (or the SQL Editor with `set role authenticated` and the student's JWT). Expected: `correct_answer` is refused with a permission error, and the other columns of `viva_questions` are readable. This is the behaviour migration 0005 grants (`supabase/migrations/0005_viva_answer_key_and_content_scope.sql`, section 1). **UNVERIFIED** until run on the live project.
4. **Confirm faculty sees only assigned students.** Create one assignment (step 10, part 2) for the test faculty account and one test student. Also run `supabase/tests/rls_regression.sql` section 7 on a disposable stack, not here. As the faculty account, read the student's learning records and then an unassigned student's records. Expected: the assigned student is visible and the other is not. **UNVERIFIED.** There is no app screen for this; test it with queries only.
5. **Confirm a student sees only their own records.** As the test student, try to read another student's learning records. Expected: none returned.
6. **Confirm sign-out works** and that public lab pages still open when signed out.

If any test fails, do not share the deployment with students. Report the failing test, the migration number, and the date to the developer.

---

## What has not been verified

- Any migration applied to a live Supabase project (including the order and the absence of errors).
- The Supabase and Vercel interface labels in this guide (they change over time).
- The test list above: none of it has been run against a live project.
- Steps 9 and 10 (first administrator, faculty role and assignments): the SQL is checked against the column names and the guard functions in migrations 0003 and 0004. Not run on any database.
- Migration 0005's viva answer-key grant (test 3) is not covered by `rls_regression.sql`. See `supabase/tests/README.md`.
- The migration regression file `supabase/tests/rls_regression.sql` now has section 7 (V1–V13) for migration 0005. It is **written, not run**: no PostgreSQL was available. It needs a disposable local database (see `supabase/tests/README.md`).
- The repository has no server-side functions (`supabase/functions/` does not exist). Migration 0005 mentions "server-side scoring" for the service role. No such code exists in this repository.
