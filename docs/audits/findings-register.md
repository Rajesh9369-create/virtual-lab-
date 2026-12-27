# Findings register, F-01 to F-24

Dated per row (`date -u` at time of writing: 2026-12-27 08:45 UTC). Rows dated 2026-12-21 keep the date of the Prompt 19 check that established them.
Status key: **closed** = verified by a recorded live check, committed test, or push; **partly** = partly done or not observed on the target; **open** = not done.
Wording: repo wording where it exists (`docs/audits/2026-12-25-prompt18-product-audit-inspection-snapshot.md`, `docs/audits/2026-12-27-prompt25-status.md` for F-17, F-19, F-22, F-23). Where the repo has no definition, the user-set definition for this register is used and labelled.

**Known gap:** the repo does not record how F-02 and F-03 were split. The Prompt 18 snapshot lists "B.Pharm progress in Pharm.D history" (issue 2) and "global device-level progress" (issue 3), and does not map them to F-02 or F-03. Both rows therefore cite the same scoping commit.

| ID | Finding | Status | Evidence (file or commit) | Date |
|---|---|---|---|---|
| F-01 | Pharm.D-only homepage messaging | closed | Live homepage text check, Prompt 19 (snapshot, Prompt 19 table) | 2026-12-21 |
| F-02 | Progress not scoped by programme | closed (programme scoping). Cross-device progress not built | `src/progress/store.ts` (`pvl.student-progress.v2`); commit `bcebb7a`; `tests/progress/scoped-progress.test.ts` 12/12 | 2026-12-27 |
| F-03 | Programme-scoped progress (user definition for this register). Split from F-02 not recorded in repo | closed on the same evidence as F-02 | Commit `bcebb7a`; `tests/progress/scoped-progress.test.ts` 12/12; smoke scope checks (`tests/kit/smoke-five-labs.mjs`, 84/84) | 2026-12-27 |
| F-04 | Mastery browser-stored and self-attested | open (labelled as self-attested) | `src/pages/Progress.tsx`: "Self-attested on this device; not verified." | 2026-12-27 |
| F-05 | Authentication backend not configured | open | `/signin` shows "Backend not configured" in this build; migrations `0001`–`0005` not applied to any live project (`docs/engineering/supabase-setup.md`) | 2026-12-27 |
| F-06 | Placeholder counts inflating totals (presentation) | partly. Presentation corrected; placeholder modules remain in data | Prompt 19 row (snapshot); `src/data/curriculum.ts` header "STRUCTURAL SCAFFOLDING" | 2026-12-21 |
| F-07 | No Pharm.D practicals recorded | open | Subject page text: "No verified practical records are published for this subject yet." (`src/pages/Subject.tsx`) | 2026-12-27 |
| F-08 | No B.Pharm experiment links | open | `src/pages/BPharm.tsx`: "No experiment is linked to this B.Pharm course" | 2026-12-27 |
| F-09 | Duplicate Medication Review records | closed | `tests/content/run.mjs` 16/16 (run inside `npm run verify`, 2026-12-27) | 2026-12-27 |
| F-10 | Dilution mislabelled "Not a scientific experiment" | closed | Live dilution page check, Prompt 19 (snapshot) | 2026-12-21 |
| F-11 | Framework placeholder publicly reachable | closed | Live route "not found", Prompt 19 (snapshot); registry test | 2026-12-21 |
| F-12 | Two B.Pharm navigation checks failing | closed | Re-run 26/26 at 390, 768 and 1440 px, Prompt 19 (snapshot) | 2026-12-21 |
| F-13 | Lab preview says no lab is live | closed | Live homepage count check, Prompt 19 (snapshot) | 2026-12-21 |
| F-14 | References unverified | open | `src/data/references.ts`: 11 of 19 entries `verified: false` (grep) | 2026-12-27 |
| F-15 | B.Pharm applicability to the 2026 scheme unconfirmed | open | `src/pages/BPharm.tsx`: the 2026 NEP 2020 syllabus "could not be" reached; edition line on B.Pharm pages | 2026-12-27 |
| F-16 | Year 6 (Pharm.D) has no content | open | `src/data/curriculum.ts`, `year-06`: `subjects: []`, `experiences: []` | 2026-12-27 |
| F-17 | No automated checks on push | partly | `.github/workflows/ci.yml` present; not observed running on GitHub (`docs/audits/2026-12-27-prompt25-status.md`) | 2026-12-27 |
| F-18 | CSP cannot enforce frame-ancestors | partly | `vercel.json` sends `X-Frame-Options: DENY` and `frame-ancestors 'none'`; `tests/security/frame-headers.test.mjs`. Deployed headers not observed | 2026-12-21 |
| F-19 | 4.25 MB single inline bundle | open (report only) | `dist/index.html` 4,300,183 bytes raw, 2,635,381 gzip (`docs/audits/2026-12-27-prompt25-status.md`) | 2026-12-27 |
| F-20 | Commits not backed up on GitHub | closed for this branch | Pushed: `git ls-remote origin arena/37bc2660-virtual-lab` = `1b4e008` (Prompt 30 Part A, 2026-12-27). Later commits need a push | 2026-12-27 |
| F-21 | No faculty sign-off before content is marked verified | open | `src/backend/supabaseAdapter.ts` `setContentStatus` updates a status field only; no reviewer identity or sign-off record. Statuses DRAFT / IN_REVIEW / VERIFIED / PUBLISHED / ARCHIVED in `src/pages/Admin.tsx` | 2026-12-27 |
| F-22 | Viva answer flags readable in shipped page source | open | `dist/index.html` contains 66 `correct:!0` flags; migration `0005` limits database reads only (`supabase/migrations/0005_viva_answer_key_and_content_scope.sql`) | 2026-12-27 |
| F-23 | Touch targets | partly | 76 → 9 at 390 px; the 9 are hidden "Skip to content" links (`docs/audits/2026-12-27-prompt25-status.md`). Progress at 390: 0 non-skip targets under 44 px (`tests/kit/revision.mjs`, 2026-12-27) | 2026-12-27 |
| F-24 | Teach Back (text v1 built; voice not built) | partly | Text v1: commit `fc5f29a`, `src/data/teachBack.ts`, `src/components/teachback/TeachBackPanel.tsx`; `tests/kit/teach-back.mjs` 7/7. Voice not built | 2026-12-27 |
