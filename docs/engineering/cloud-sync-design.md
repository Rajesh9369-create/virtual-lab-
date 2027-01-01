# Cloud sync design: local-first progress (design only)

Dated 2026-12-27 (`date -u`). **Design only. No code, migration or test is part of this document.** Nothing here is built or tested. Items marked **UNVERIFIED** were not checked on a live Supabase project.

## 1. Model

Progress stays in the browser first. A signed-in student's events are copied to Supabase when the connection allows. The server copy is a backup and a second device. It is not the source of truth for the lab.

- **Local store (source of truth offline):** `pvl.student-progress.v2`, scoped by programme (`src/progress/store.ts`, `src/progress/scope.ts`). The legacy key `pvl.student-progress.v1` is read once and never written.
- **Direction:** push local events, then read back only the signed-in student's own events. The server never overwrites the local bucket.
- **Today:** the lab writes only to the local store (`recordEvent`, called from `ExperimentShell.tsx` and `EvidencePanel.tsx`). No student page calls the backend adapter's learning or attempt methods, so sync is new work.

## 2. What is synced

| Local data | Synced? | Where | Notes |
|---|---|---|---|
| Scoped learning events | **Yes** | `learning_events` | Scope is not a column yet (section 8). |
| Teach Back records (cap 40 per experiment) | **Later** | No table yet | Self-review only. Must not affect credit, mastery or viva. |
| Revision (`src/progress/revision.ts`) | **No** | Not stored | Derived from events on the device. |
| Legacy bucket ("legacy, unassigned") | **No, at first** | Local only | Never counts toward any programme. |
| Credits and balances | **No** | Not used by lab progress | Keep out of this design. |
| Auth session | Stored by supabase-js (section 5) | `auth.users` | Not progress data. |

## 3. Conflict rule

- **Events are append-only.** A sync never edits or deletes a local event. Devices merge by **union**. Last-write-wins on the whole progress object is not allowed.
- **Identity:** each event gets a client-generated id, for example `metadata.client_event_id`. A unique index on `(user_id, client_event_id)` makes a retried push idempotent.
- **Teach Back cap:** the local store drops the oldest records at 40. The server copy must follow the same rule, or the two diverge (section 8).
- **Scope is fixed:** an event keeps the programme it was recorded under. A device never moves an event between programmes.

## 4. Mastery

Mastery remains **self-attested** ("Self-attested on this device; not verified", `src/pages/Progress.tsx`). Syncing does not make it verified. Do not show it as verified, graded or a credit until server-side grading exists. `mastery_records` and `competency_evidence` exist in the database, but the lab does not populate them, and this repository has no grading code (`supabase/functions/` does not exist).

## 5. Auth tokens: where they are stored

- **What:** supabase-js keeps the session (access and refresh tokens). The adapter passes a custom storage to `createClient` with `persistSession: true` and `autoRefreshToken: true` (`src/backend/supabaseAdapter.ts`, around lines 49–55).
- **Where:** that storage is `sessionAuthStorage` (`src/backend/sessionAuthStorage.ts`), which uses **`sessionStorage`, not `localStorage`**. Tokens end when the browser session ends. `purgeLegacyAuthTokens()` removes old `sb-…-auth-token` keys from `localStorage` when the adapter is created (`supabaseAdapter.ts` line 50). Test: `tests/security/session-storage.test.ts`.
- **Limitation (recorded in `docs/SECURITY.md`):** `sessionStorage` is readable by any JavaScript on the same origin. A script injection could read the tokens. It is not equivalent to HttpOnly cookies.
- **Mitigations in place:** the Content Security Policy from `cspPlugin` in `vite.config.ts` (no `unsafe-eval`, no unhashed inline script); the page's only script is the app bundle, and the only external requests are font stylesheets from Google Fonts (`index.html`); only the public anon key is in the client.
- **Not mitigated:** token lifetime and refresh rules are Supabase defaults. **UNVERIFIED** on the live project.
- **Decision:** a known limitation, not a defect. The static app has no server component to hold HttpOnly cookies. Revisit if one is added.

## 6. Existing tables and adapter methods

| Need | Table | Adapter method (`supabaseAdapter.ts`) | Gap |
|---|---|---|---|
| Push an event | `learning_events` (`user_id`, `event_type`, `subject_id`, `topic_id`, `experiment_id`, `simulation_id`, `metadata`) | `recordLearningEvent` (~line 182) | No client-id or scope column; no unique index. Needs a new migration. |
| Read own events | `learning_events` | `listLearningEvents` (~line 195) | Default limit 100; the sync must page. |
| Attempts (not used by the lab today) | `experiment_attempts`, `experiment_events` | `startAttempt`, `recordEvent`, `completeAttempt` | Not on the first slice. |
| Mastery | `mastery_records` | `listMastery` | Not populated by the lab. Do not sync into it. |

RLS (0002, 0004) already limits `learning_events` to the student and to assigned faculty. The PGlite suite checks student-to-student isolation (`S22`, `V13`) on a stub.

## 7. Smallest first slice (after a live project exists)

Only after `docs/engineering/supabase-setup.md` steps 1–11 are done.

1. **Migration 0007 (new file; 0001–0006 unchanged):** add nullable `client_event_id text` and `scope text` to `learning_events`, with a unique index on `(user_id, client_event_id)` where the id is not null. Non-destructive.
2. **Push only:** for the signed-in student, push each unsynced `pharmd` or `general-lab` event through `recordLearningEvent`, with its client id and scope. Never push `legacy`. Mark events synced locally. No read-back yet.
3. **Tests:** PGlite (`npm run verify:sql`) for the new columns, the unique index and student isolation. Kit at 390 px: Progress unchanged with sync off; with sync on, each event appears once after a retried push.
4. **Stop.** Read-back, Teach Back sync and the legacy bucket come in later slices.

## 8. Decisions needed before building

- Scope as a column (0007) or in `metadata` only.
- Legacy bucket: never sync, or sync with scope `legacy` and never counted.
- Teach Back storage: its own table, or metadata with a size limit.
- What the server does at the Teach Back cap (must match the local rule).
- Deletion: how a student removes synced progress. Not designed.

## 9. Unverified

- The live Supabase project: migrations applied, RLS on the live database, token lifetime and refresh.
- The PGlite checks cover migrations 0001–0006 on a stub auth schema only.
- Two open tabs on one device; storage quota.
- No prototype exists. The first slice is a plan, not a measured estimate.
