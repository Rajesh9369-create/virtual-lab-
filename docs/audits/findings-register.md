# Findings register, F-01 to F-24

Dated 2026-12-27 (`date -u`) unless the row gives an earlier date for a check made then. Rows dated 2026-12-21 keep the date of the Prompt 19 check that established them.

Status key: **closed** = verified by a recorded check, committed test, or push; **partly** = partly done, or part of it is not yet pushed or observed; **open** = not done.

Wording: repo wording where it exists (`docs/audits/2026-12-25-prompt18-product-audit-inspection-snapshot.md`; `docs/audits/2026-12-27-prompt25-status.md` for F-17, F-19, F-22, F-23). Where the repo has no definition, the definition set for this register is used and labelled.

**Known gap:** the repo does not record how F-02 and F-03 were split. The Prompt 18 snapshot lists "B.Pharm progress in Pharm.D history" and "global device-level progress" as issues 2 and 3, and does not map them to F-02 or F-03. Both rows cite the same scoping commit and test.

| ID | Finding | Status | Evidence (file or commit) | Date |
|---|---|---|---|---|
| F-01 | Pharm.D-only homepage messaging | closed | Live homepage text check, Prompt 19 (prompt-18 snapshot) | 2026-12-21 |
| F-02 | Progress not scoped by programme. Cross-device progress is not built | closed for programme scoping | `src/progress/store.ts` (`pvl.student-progress.v2`); commit `bcebb7a`; `tests/progress/scoped-progress.test.ts` passed inside `npm run verify` (19/19, `/tmp/p30-verify.log`) | 2026-12-27 |
| F-03 | Programme-scoped progress (definition for this register). The repo does not record how it was split from F-02 | closed on the same evidence as F-02 | Commit `bcebb7a`; `tests/progress/scoped-progress.test.ts` (as F-02); scope checks in `tests/kit/smoke-five-labs.mjs` (84/84, `/tmp/p29-final-smoke.log`) | 2026-12-27 |
| F-04 | Mastery is browser-stored and self-attested | open (labelled as self-attested) | `src/pages/Progress.tsx`: "Self-attested on this device; not verified." | 2026-12-27 |
| F-05 | Authentication backend not configured | open | Source only: `src/backend/index.ts` fails closed without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Not observed on the deployed site. Migrations `0001`–`0005` are not known to be applied to any live project (`docs/engineering/supabase-setup.md`) | 2026-12-27 |
| F-06 | Placeholder counts inflate totals (presentation) | partly. Presentation corrected; placeholder modules remain in data | Prompt 19 row (prompt-18 snapshot); `src/data/curriculum.ts` header "STRUCTURAL SCAFFOLDING" | 2026-12-21 |
| F-07 | No Pharm.D practicals recorded | open | Subject page text: "No verified practical records are published for this subject yet." (`src/pages/Subject.tsx`) | 2026-12-27 |
| F-08 | No B.Pharm experiment links | open | `src/pages/BPharm.tsx`: "No experiment is linked to this B.Pharm course" | 2026-12-27 |
| F-09 | Duplicate Medication Review records | closed | `tests/content/run.mjs` 16/16, inside `npm run verify` (2026-12-27) | 2026-12-27 |
| F-10 | Dilution mislabelled "Not a scientific experiment" | closed | Live dilution page check, Prompt 19 (prompt-18 snapshot) | 2026-12-21 |
| F-11 | Framework placeholder publicly reachable | closed | Live route "not found", Prompt 19 (prompt-18 snapshot); registry test | 2026-12-21 |
| F-12 | Two B.Pharm navigation checks failing | closed | Re-run 26/26 at 390, 768 and 1440 px, Prompt 19 (prompt-18 snapshot) | 2026-12-21 |
| F-13 | Lab preview says no lab is live | closed | Live homepage count check, Prompt 19 (prompt-18 snapshot) | 2026-12-21 |
| F-14 | References unverified | open | `src/data/references.ts`: 11 of 19 entries `verified: false`, 8 `verified: true` (grep, 2026-12-27) | 2026-12-27 |
| F-15 | B.Pharm applicability to the 2026 scheme unconfirmed | open | `src/pages/BPharm.tsx` edition note; the 2026 NEP 2020 syllabus could not be opened (`docs/curriculum/source-inventory.md`) | 2026-12-27 |
| F-16 | Year 6 (Pharm.D) has no content | open | `src/data/curriculum.ts`, `year-06`: `subjects: []`, `experiences: []` | 2026-12-27 |
| F-17 | No automated checks on push | partly | `.github/workflows/ci.yml` runs on push. Product owner observed GitHub Actions "CI / verify (push)" #6 succeed on `35fa016` in 24s (steps `npm ci` and `npm run verify` green), on 2026-12-27 UTC. `gh run list` (2026-12-27) also shows recent CI runs on this branch concluded success; run logs not viewed (sign-in required). CI runs only `npm run verify`, not `verify:browser` or `verify:smoke`. Remaining gap: browser and smoke checks run only locally (`docs/audits/2026-12-27-prompt25-status.md`) | 2026-12-27 |
| F-18 | CSP cannot enforce frame-ancestors | partly | `vercel.json` sends `X-Frame-Options: DENY` and `frame-ancestors 'none'`; `tests/security/frame-headers.test.mjs`. Deployed headers not observed | 2026-12-21 |
| F-19 | Single large inline bundle (4.25 MB figure in the brief does not match) | open (report only) | `dist/index.html`: 4,300,183 bytes raw and 2,635,381 gzip in the prompt-25 measurement; 4,311,623 bytes raw and 2,650,126 gzip on the dist present on 2026-12-27 before the final build. Gzip is `gzip -c` | 2026-12-27 |
| F-20 | Commits not backed up on GitHub | partly | Pushed to `origin/arena/37bc2660-virtual-lab` at `1b4e008` (Prompt 30 Part A, 2026-12-27; `git ls-remote` matched). Commits after `1b4e008` (`b28fc05`, `32c0464`, `6dfb06c`) are local only and are not pushed | 2026-12-27 |
| F-21 | No faculty sign-off workflow before content is marked verified | open | `src/backend/supabaseAdapter.ts` `setContentStatus` writes a status field only (no reviewer or sign-off record). Status values in `src/pages/Admin.tsx`. Migration 0003 defines `set_profile_role`, which has no caller in `src` or `tests` | 2026-12-27 |
| F-22 | Viva answer flags readable in the shipped page source | open | `dist/index.html` contains 66 `correct:!0` occurrences (grep, 2026-12-27). Migration `0005` limits database reads only (`supabase/migrations/0005_viva_answer_key_and_content_scope.sql`) | 2026-12-27 |
| F-23 | Touch targets | partly | 76 → 9 at 390 px, where the 9 are hidden "Skip to content" links (`docs/audits/2026-12-27-prompt25-status.md`). Progress at 390: kit touch scan, "nothing under 44px except the skip link" (`tests/kit/revision.mjs` line 142; revision kit run in Prompt 29 final validation, `/tmp/p29-final-rev.log`, not re-run in Prompt 30) | 2026-12-27 |
| F-24 | Teach Back (text v1 built; voice not built) | partly | Text v1: commit `fc5f29a`, `src/data/teachBack.ts`, `src/components/teachback/TeachBackPanel.tsx`; `tests/kit/teach-back.mjs` 7/7 (Prompt 28). Voice not built | 2026-12-27 |

## Defects and test status (Prompt 31, 2026-12-27)

These are not F-numbered findings. They come from `docs/engineering/supabase-setup.md` and the Prompt 30 review, and are tracked here so their status is in one place.

| ID | Item | Status | Evidence (file or commit) | Date |
|---|---|---|---|---|
| D-1 | No administrator screen for role changes or faculty assignments. `set_profile_role` has no caller in `src` or `tests` | open | `grep set_profile_role src tests` (no callers, 2026-12-27). Until a screen exists, steps 9–10 are owner SQL using the 0006 helpers | 2026-12-27 |
| D-2 | Owner SQL for roles and assignments wrote no audit row | partly: resolved in PGlite, not on a live project | Migration `0006_audited_admin_helpers.sql`; PGlite checks H2, H9, H12 pass (`npm run verify:sql`, 2026-12-27). Live project not tested | 2026-12-27 |
| E-1 | PK and Dose-response Interpret stage said "the calculated result follows" when Calculate was skipped | closed (verified by kit, 390 px) | Commit `0af630f`: `LabInterpret` takes `hasEnteredValues`; neutral wording without entered values. `tests/kit/interpret-wording.mjs` 6/6 (PASS, 2026-12-27), chained in `npm run verify:smoke` (exit 0) | 2026-12-27 |
| SQL-1 | SQL suite (PGlite, in-memory, stub auth): stub, migrations 0001–0006, regression file | passing on PGlite; not run on a live Supabase project | `npm run verify:sql`: 79/79 assertions (2026-12-27). Commit `79d50a6` (harness) and the 0006 commit. Stub is not Supabase | 2026-12-27 |
| SQL-2 | Migration 0005 checks V1–V13 (column-level answer key, faculty and audit access, progress scope) | passing on PGlite; live unverified | 13/13 in the SQL-1 run (2026-12-27). Failures seen during the build were stub or harness gaps only, listed in `supabase/tests/README.md` | 2026-12-27 |
| SQL-3 | Migration 0006 helpers (owner only; audit rows; student cannot escalate) | passing on PGlite; live unverified | H1–H15 in the SQL-1 run (2026-12-27) | 2026-12-27 |
