# Institutional demo pack — Pharma Virtual Lab

Dated: 2026-12-27 (from `date -u`). Branch `arena/37bc2660-virtual-lab`.
Scope: what the app does today. Nothing here is a completeness, PCI, institutional or accreditation claim.

---

## 1. Ten-minute demo script

**Before you start:** use a fresh browser profile. Progress is stored on the device, so a used profile shows old runs. Open the app at 390 px wide (phone size) if you want to show mobile use; the steps below work at any width.

| Time | Route (hash) | What to click | What to say |
|---|---|---|---|
| 0:00 | `#/` | Read the hero. Open the menu, then **Curriculum**. | Both programmes are named: B.Pharm and Pharm.D, shown as equals. |
| 0:45 | `#/curriculum` | Under **Choose your programme**, see the two buttons: **Bachelor of Pharmacy** and **Doctor of Pharmacy**. | The student picks a programme. Each programme's records and progress stay separate. |
| 1:30 | `#/bpharm` | Open **Year 01** (`#/bpharm/year/1`). Open **BP102T** (`#/bpharm/subject/bp102t`). | B.Pharm course records come from the PCI 2016-17 document. Read the edition line: "Edition: 2016-17 scheme. Applicability to current admission batches not confirmed." |
| 2:30 | `#/bpharm/subject/bp102t` | Read the "No experiment is linked to this B.Pharm course" note. | No B.Pharm practical is mapped. This is deliberate: no mapping is invented. |
| 3:00 | `#/curriculum` | Select year tab **02**, open **Pharmaceutical Analysis I** (`#/curriculum/02/pharmaceutical-analysis-i`). | The Pharm.D structure: years, subjects, labs linked by subject. |
| 3:30 | `#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd` | **Begin Experiment**, work through the bench steps to **Calculate**. Enter a deliberately wrong aliquot (the kit uses 5 mL). Continue to **Result**. | The Dilution lab: an educational model, not an official procedure. The wrong run is recorded and is **not credited**. |
| 5:00 | `#/progress?ctx=pharmd` | Find the **Revision** section. | A self-study suggestion appears: "Last run not credited: calculation error." It is labelled as a suggestion, not an assessment. |
| 5:45 | `#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd` | Go back to **Calculate**. Enter the aliquot that meets the target shown on screen, using M1V1 = M2V2. Continue to **Result**. | A correct run is credited within this device's record. Credit is self-check evidence. |
| 6:30 | Same page, **Result** stage | Scroll below the result to **Teach it back**. Type an explanation of dilution, press **Compare with source points**, tick the points you covered, then **Next question** and **Save self-review**. | Teach Back is self-review only: "Not graded." It does not change credit, mastery or the viva. The text says "Saved on this device. Nothing was marked." |
| 7:45 | `#/lab/experiment/acid-base-titration?ctx=pharmd` | **Begin Experiment**. Work through the bench steps to the **Calc** stage tab with the working inputs empty, then open the **Result** tab. (The bench takes several steps; rehearse this one before the demo.) | The message names the next action: "press \"Insert recorded values\" on the Calculate step, or enter your values there, then check again." Results come from the student's own readings. |
| 8:30 | `#/lab/experiment/beer-lambert-calibration` (library route, from `#/lab`) | Open **Calculate**. Note the typed-slope fields. | Beer–Lambert is an educational calibration model in general practice. It is not linked to any course. The correct slope is not shown before the student's own result is accepted. |
| 9:15 | `#/progress?ctx=pharmd` | Show the Pharm.D view with the Titration and Dilution runs; then `#/progress?ctx=general-lab`. | Each programme sees only its own events. General practice never counts toward curriculum. |
| 9:50 | `docs/demo/institutional-demo.md` | Close on sections 2 and 4 below. | Say what it is not, and the readiness rating. |

Notes for the presenter:
- Use the lab's own language. Do not describe any run as "verified", "assessed" or "approved".
- If a step does not match, say so and move on. Do not fix it live.

---

## 2. What this is / what it is not

| Topic | What it is | What it is not |
|---|---|---|
| Evidence | Self-check evidence, stored on the device | Assessment, grading or a teacher-verified record |
| Accounts | Not built. Progress is per browser | Student accounts. Backend is not configured in this build (`/signin` says so) |
| Faculty | Not built | A faculty view or a dashboard. Faculty cannot see student progress |
| PCI | Records from PCI documents, labelled with their edition | PCI endorsement, approval or certification |
| B.Pharm practicals | Lists pending. No B.Pharm experiment is linked | A B.Pharm practical list |
| Pharm.D practicals | No verified Pharm.D practical records. Labs are educational benches linked to subjects | A verified Pharm.D practical list |
| Voice | Not built. Teach Back is typed text | A voice tutor |
| Mastery | Self-attested, labelled as such | Verified mastery |
| Coverage | The subjects and labs listed | A complete syllabus or full coverage |

---

## 3. Audit status, F-01 to F-24 (dated 2026-12-27)

Definitions use the repo's own wording. The full register, with evidence and dates for every row, is in [`docs/audits/findings-register.md`](../audits/findings-register.md). The 2026-12-27 experiment audit (how many of the 12 available labs work end to end with real input) is in [`docs/audits/final-experiment-audit.md`](../audits/final-experiment-audit.md). The rows below match it. Status key: **Closed** = verified by a committed test or a recorded live check; **Partly** = partly done or not observed on the target; **Open** = not done.

| ID | Definition (repo wording) | Status (2026-12-27) | Evidence |
|---|---|---|---|
| F-01 | Pharm.D-only homepage messaging | Closed | Live homepage text check, Prompt 19 (2026-12-21), `docs/audits/2026-12-25-prompt18-product-audit-inspection-snapshot.md` |
| F-02 | Progress not scoped by programme | Closed for programme scoping. Cross-device progress is still not built | `src/progress/store.ts` (`pvl.student-progress.v2`); `tests/progress/scoped-progress.test.ts` 12/12; smoke check 2026-12-27 |
| F-03 | Programme-scoped progress (see register; split from F-02 not recorded) | Closed | Commit `bcebb7a`; `tests/progress/scoped-progress.test.ts` 12/12 |
| F-04 | Mastery browser-stored and self-attested | Open (labelled) | Label "Self-attested on this device; not verified" in `src/pages/Progress.tsx` |
| F-05 | Authentication backend not configured | Open | `/signin` shows "BACKEND NOT CONFIGURED"; migrations `0001`–`0005` not applied to any live project (`996c876`, `docs/engineering/assessment-integrity.md`) |
| F-06 | Placeholder counts inflating totals (presentation) | Partly. Presentation corrected; placeholder modules still exist in data | Prompt 19 row (snapshot); `src/data/curriculum.ts` header "STRUCTURAL SCAFFOLDING" |
| F-07 | No Pharm.D practicals recorded | Open | Subject page text: "No verified practical records are published for this subject yet." |
| F-08 | No B.Pharm experiment links | Open | `src/pages/BPharm.tsx`: "No experiment is linked to this B.Pharm course" |
| F-09 | Duplicate Medication Review records | Closed | `tests/content` registry 16/16 (verify run 2026-12-27) |
| F-10 | Dilution mislabelled "Not a scientific experiment" | Closed | Live dilution page check, Prompt 19 (snapshot) |
| F-11 | Framework placeholder publicly reachable | Closed | Live route "not found", Prompt 19 (snapshot); `tests/content` registry |
| F-12 | Two B.Pharm navigation checks failing | Closed | Re-run 26/26 at each of 390, 768, 1440 px, Prompt 19 (snapshot) |
| F-13 | Lab preview says no lab is live | Closed | Live homepage count check, Prompt 19 (snapshot) |
| F-14 | References unverified | Open | `src/data/references.ts`: 11 of 19 entries have `verified: false` (grep, 2026-12-27) |
| F-15 | B.Pharm applicability to the 2026 scheme unconfirmed | Open | `src/pages/BPharm.tsx` (2026 NEP 2020 syllabus "could not be" reached, and the edition line on B.Pharm pages) |
| F-16 | Year 6 (Pharm.D) has no content | Open | `src/data/curriculum.ts` `year-06`: `subjects: []`, `experiences: []` |
| F-17 | No automated checks on push | Partly | `.github/workflows/ci.yml` present; not observed running on GitHub |
| F-18 | CSP cannot enforce frame-ancestors | Partly | `vercel.json` sends `X-Frame-Options: DENY` and `frame-ancestors 'none'`; `tests/security/frame-headers.test.mjs`. Deployed headers not observed |
| F-19 | Single large inline bundle | Open (report only) | `dist/index.html`: 4,300,183 bytes raw and 2,635,381 gzip in the prompt-25 measurement (`docs/audits/2026-12-27-prompt25-status.md`); 4,311,623 raw and 2,650,126 gzip on the 2026-12-27 dist before the final build |
| F-20 | Commits not backed up on GitHub | Partly | Pushed to remote at `1b4e008` (2026-12-27). Later local commits (`b28fc05`, `32c0464`, `6dfb06c`) are not pushed |
| F-21 | No faculty sign-off workflow before content is marked verified | Open | `src/backend/supabaseAdapter.ts` `setContentStatus` (status field only, no sign-off record) |
| F-22 | Viva answer flags readable in shipped page source | Open | `dist/index.html` contains `correct:!0` flags (66). Migration `0005` limits database reads only, not the client bundle (`996c876`) |
| F-23 | Touch targets | Partly | 76 → 9 at 390 px; the 9 are hidden "Skip to content" links. Progress at 390: nothing under 44 px except the skip link (`tests/kit/revision.mjs`, 2026-12-27) |
| F-24 | Teach Back (text v1 built; voice not built) | Partly | Commit `fc5f29a`; `tests/kit/teach-back.mjs` 7/7 |

---

## 4. Readiness rating

Confidence: **High** = a committed check or a recorded live check; **Medium** = code reading only.

| Use | Rating | Reasons |
|---|---|---|
| Internal demo (this team, by the presenter) | **Ready with conditions** (High) | Five labs load and record scoped events at 390 px (`npm run verify:smoke`). Dilution, Titration and Beer–Lambert result paths are covered by committed kits. Conditions: fresh browser profile; no claims beyond section 2; B.Pharm edition line stays visible. |
| Student pilot | **Not ready** (High) | Viva answer flags ship in the page (F-22). Mastery is self-attested (F-04). Progress is per browser, with no accounts (F-05). No verified Pharm.D or B.Pharm practical lists (F-07, F-08). 11 of 19 references unverified (F-14). |
| Institutional pilot | **Not ready** (High) | No accounts, no faculty view, backend not configured, migrations not run on a live project (F-05). No reviewer sign-off. B.Pharm applicability to the 2026 scheme unconfirmed (F-15). |
| Commercial launch | **Not ready** (High) | All of the above, plus unverified deployed headers (F-18), CI not observed on GitHub (F-17), and a 4.3 MB single-file page (F-19). No accreditation or regulatory position exists to claim. |

Basis: `npm run verify` 19/19 suites (2026-12-27); `tests/kit/smoke-five-labs.mjs` 84/84; `tests/kit/revision.mjs` 12/12; `tests/kit/teach-back.mjs` 7/7 (earlier run, Prompt 28).

---

## 5. Not rehearsed

- The demo script has not been run end to end by a presenter. Routes are taken from the source (`src/App.tsx`, `src/data/programmes.ts`, `src/data/bpharm.ts`, `src/components/programme/ProgrammeSwitch.tsx`) and the kit runs. Confidence: **Medium** for the timings.
