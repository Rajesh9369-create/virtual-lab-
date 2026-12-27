# Supabase SQL tests

`rls_regression.sql` checks row-level security for migrations 0001 to 0004 (student, faculty and administrator access, and faculty privacy). It runs inside a transaction and ends with `rollback;`. All identifiers are synthetic.

## Status (2026-12-27, Prompt 30 Part C)

- **Not run.** The sandbox has no PostgreSQL binary (`psql`, `postgres`, `initdb` and `pg_ctl` are absent). The script needs a Postgres with the Supabase `auth` schema, the `authenticated` and `anon` roles, and `set_config` JWT claims. A plain Postgres does not provide these.
- **Migration 0005 checks were added (section 7, V1–V13) and are WRITTEN, NOT RUN.** They have not been executed against any database.
- Results recorded here are therefore **unverified**. The `tests/security/answer-key.test.mjs` file (14/14 on 2026-12-27) checks migration text only; it does not execute SQL.

`stub_auth.sql` is a **stub, not real Supabase**. It provides the auth schema, `auth.users`, `auth.uid()` and the `anon` and `authenticated` roles so the migrations can load on a plain PostgreSQL throwaway database. Passing against the stub does not show the policies work on a live Supabase project.

## How to run (disposable local stack only)

Option A, plain PostgreSQL (throwaway database only):
1. Create an empty throwaway database.
2. Run `supabase/tests/stub_auth.sql`.
3. Apply `supabase/migrations/0001` to `0005` in order.
4. Run `supabase/tests/rls_regression.sql`.

Option B, a disposable local Supabase stack (for example `supabase start`):
1. Start the stack with migrations 0001 to 0005 applied.
2. Run `psql "<local connection string>" -f supabase/tests/rls_regression.sql`.
3. Each check prints `PASS:` or fails with `FAILED:`. Record the output per check.

Do not run it against a live project. The script inserts synthetic users and rows, and the rollback only applies to its transaction.
