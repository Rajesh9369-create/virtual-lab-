# Supabase SQL tests

## What runs where

- **`npm run verify:sql`** (also inside `npm run verify`): `tests/sql/run-sql-tests.mjs` starts an **in-memory PGlite** database (a PostgreSQL build in WebAssembly, pinned devDependency `@electric-sql/pglite` 0.6.4, tests only). It runs, in order:
  1. `stub_auth.sql` — a **stub**, not real Supabase;
  2. `supabase/migrations/0001`–`0006`, one statement at a time;
  3. `rls_regression.sql` — one assertion per `pg_temp.expect` call, each reported PASS or FAIL.
- Each file runs in one transaction, with a savepoint per statement. One failing assertion does not hide the others.
- The database is in memory and is discarded at exit. Nothing connects to a remote database.

## What a pass means (and does not mean)

- A pass shows that the migration SQL loads and the access rules behave as written **on PGlite with a stub auth schema**.
- It does **not** show that the rules work on a live Supabase project. Supabase's own auth schema, roles, default grants and dashboard settings are not part of the stub. Test on the live project, or on a disposable local Supabase stack, before relying on any rule.

## Stub (`stub_auth.sql`)

Provides the parts of Supabase's auth layer the migrations use: the `auth` schema, `auth.users` (only `id`, `email`, `raw_user_meta_data`), `auth.uid()` (reads the JWT subject set by the test), the `anon`, `authenticated` and `service_role` roles, and the default privileges on `public` that Supabase normally sets. Migration 0005 states its assumption about those defaults; the stub follows it. That is an assumption, not a checked fact about the live project.

Stub gaps found and fixed while the suite was being built (none was a migration defect):
- `auth.users` lacked `raw_user_meta_data`, which migration 0003's sign-up trigger reads.
- No default privileges, so `authenticated` could not read any table.
- The harness first released a savepoint that the regression file still needed, which broke its `rollback to savepoint` steps. Fixed in the harness.

## Assertions

- **V1–V13** (migration 0005): column-level answer-key protection, `viva_answer_key` (owner-or-faculty only), `content_versions` narrowed to ADMIN, audit and progress visibility.
- **H1–H15** (migration 0006): the audited admin helpers. Owner calls succeed; `anon`, `authenticated` and `service_role` are refused; the audit rows are written with `actor: sql-editor`; a student cannot escalate their own role.
- Earlier sections (students, faculty, sign-up trigger, faculty privacy) are the regression set from migrations 0001–0004.

## Status

- Latest run on 2026-12-27: 79/79 assertions passed; V1–V13 13/13; H1–H15 15/15 (the first run of the 0005 checks, before the stub and harness fixes, failed for harness reasons only).
- Not run on any live Supabase project. `supabase/tests/rls_regression.sql` must not be run against a live or shared database.
- `tests/security/answer-key.test.mjs` and `faculty-policy.test.mjs` check migration text only. They do not execute SQL.

## Running it by hand (optional)

`node tests/sql/run-sql-tests.mjs` (no arguments; needs `npm ci` first).
