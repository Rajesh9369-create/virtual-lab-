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
   6. `supabase/migrations/0006_audited_admin_helpers.sql`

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

9. **Create the first administrator (developer step, SQL Editor, database owner).** New accounts are always `STUDENT` (`handle_new_auth_user`, migration 0003). The app has **no screen** that changes roles. `set_profile_role` (migration 0003) needs a signed-in administrator session, which the SQL Editor does not have. Use the audited helper from migration 0006 instead:
    1. Find the account's user id: *Authentication → Users*, copy the id of the account that belongs to the person.
    2. In the SQL Editor (*New query*), run, with the id filled in:
       ```sql
       select admin_set_profile_role('<the account id>', 'ADMIN');
       ```
    3. Check: `select user_id, role from profiles where user_id = '<the account id>';` must show `ADMIN`. Check the audit row: `select action, details from audit_logs where entity_id = '<the account id>' order by created_at desc limit 1;` must show `"actor": "sql-editor"`.

   `admin_set_profile_role` is `SECURITY DEFINER`, is owned by the database owner, and writes an `audit_logs` row (`profile_role_changed`) with the old and new role. It is **not** callable by `anon`, `authenticated` or `service_role`. **Tested in PGlite only** (in-memory, stub auth; `npm run verify:sql`, checks H1–H4, H14). **UNVERIFIED** on a live project. Defect D-1 below.

10. **Assign faculty to students (developer step, SQL Editor, database owner).** Faculty access is limited to rows in `faculty_assignments` (migration 0004). A faculty member reads a student's records only through such a row. Do these in order:
    1. Make the faculty account `FACULTY` (same method as step 9):
       ```sql
       select admin_set_profile_role('<faculty account id>', 'FACULTY');
       ```
    2. Assign one student. `admin_assign_faculty` writes the row and an audit row (`faculty_assignment_created`). The guard `faculty_assignments_guard` (0004) still refuses an assignee who is not already `FACULTY`, and the table refuses a user assigned to themselves:
       ```sql
       select admin_assign_faculty('<faculty account id>', '<student account id>');
       ```
    3. Check: `select * from faculty_assignments;` shows the row.
    4. Revoke. This deletes the row and writes an audit row (`faculty_assignment_removed`). Access ends at once (test F16 in `rls_regression.sql`):
       ```sql
       select admin_remove_faculty_assignment('<faculty account id>', '<student account id>');
       ```

   **Tested in PGlite only** (`npm run verify:sql`, checks H5–H14). Not run on a live project. **UNVERIFIED.** Defect D-1 below.

   **Defects found while writing steps 9 and 10:**
   - **D-1, no administrator screen (open).** Role changes and faculty assignments have no screen in the app. `set_profile_role` has no caller in `src` or `tests`. Proposed fix: a separate prompt adds an administrator-only screen that calls `set_profile_role` and an assignment function from an administrator session, with tests. Until then, these steps are owner-only SQL.
   - **D-2, owner statements write no audit row (resolved in PGlite).** Migration 0006 adds the helpers above, and each writes an audit row with `actor: sql-editor`. The live project still has to confirm this. Direct `update` or `insert` statements still bypass the audit, so do not use them.

11. **Confirm that the app has left fail-closed mode.** Open the deployed site at `/#/signin`. The status panel must read **"Connected to Supabase"**. It must not read "Backend not configured" or "Development mode". The administrator page at `/#/admin` shows "Connected to Supabase PostgreSQL" in the same way. The labels come from `src/backend/index.ts` and `src/pages/SignIn.tsx`.

---

## Post-setup test list

Run these on the live project, in order. Record the date and the result of each. Use test accounts only, never a real student's details.

1. **Create a student.** On `/#/signin`, sign up with a test email and password. Check the profile row appears in the `profiles` table with role `STUDENT`. Expected: role `STUDENT`.
2. **Create a faculty account.** Sign up a second test account, then make it `FACULTY` (step 10, part 1, `admin_set_profile_role`). Expected: role `FACULTY`. Confirm that no student-facing page changes for this account.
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
- Steps 9 and 10 (first administrator, faculty role and assignments, through the migration 0006 helpers): tested in PGlite only (in-memory, stub auth; `npm run verify:sql`). Not run on any live database. Whether the SQL Editor runs as the owner with no session user is **UNVERIFIED**.
- The SQL suite (`npm run verify:sql`, `tests/sql/run-sql-tests.mjs`) runs the stub, migrations 0001–0006 and `rls_regression.sql` on an **in-memory PGlite database with a stub auth schema**: 79/79 assertions, including V1–V13 (migration 0005) and H1–H15 (migration 0006), on 2026-12-27. This is not a live Supabase project. Stub gaps found and fixed are listed in `supabase/tests/README.md`.
- The repository has no server-side functions (`supabase/functions/` does not exist). Migration 0005 mentions "server-side scoring" for the service role. No such code exists in this repository.
