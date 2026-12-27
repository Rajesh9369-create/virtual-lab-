# Supabase SQL tests

`rls_regression.sql` checks row-level security for migrations 0001 to 0004 (student, faculty and administrator access, and faculty privacy). It runs inside a transaction and ends with `rollback;`. All identifiers are synthetic.

## Status (2026-12-27, Prompt 30 Part C)

- **Not run.** The sandbox has no PostgreSQL binary (`psql`, `postgres`, `initdb` and `pg_ctl` are absent). The script needs a Postgres with the Supabase `auth` schema, the `authenticated` and `anon` roles, and `set_config` JWT claims. A plain Postgres does not provide these.
- **Migration 0005 is not covered.** The script has no assertions for the viva answer-key tables or policies added in 0005.
- Results recorded here are therefore **unverified**. The `tests/security/answer-key.test.mjs` file (14/14 on 2026-12-27) checks migration text only; it does not execute SQL.

## How to run (disposable local stack only)

1. Start a disposable local Supabase stack (for example `supabase start`) with migrations 0001 to 0005 applied.
2. Run `psql "<local connection string>" -f supabase/tests/rls_regression.sql`.
3. Each check prints `PASS:` or fails with `FAILED:`.

Do not run it against a live project. The script inserts synthetic users and rows, and the rollback only applies to its transaction.
