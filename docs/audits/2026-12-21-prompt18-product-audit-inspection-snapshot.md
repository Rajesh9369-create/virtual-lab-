# PHARMA LAB — Prompt 18 Product Audit: Dated Inspection Snapshot

> **Status: dated inspection snapshot, 2026-12-21. This is not a certification.**
> It records what was observed on the date above, on the commit named below, with the limits stated.
> It makes no claim of WCAG conformance, legal compliance, PCI approval, institutional recognition or complete curriculum coverage.
> Findings marked as resolved were re-checked in Prompt 19 (see the status section at the end). Everything else remains open.

Commit inspected: `ce55598` (branch `arena/37bc2660-virtual-lab`).


Branch: `arena/37bc2660-virtual-lab` · Local HEAD `ce55598` · Remote `a39a872` · Unpushed: `371a5ec`, `26ba3e6`, `ce55598`
Mode: the audit itself was inspection-only (no source, data or deployment changes). Browser checks used synthetic/local data only.
Served build for browser probes: local preview of `dist/index.html`.

## Evidence base and limits

- Static inspection of `src/`, `supabase/migrations/`, `vite.config.ts`, `.github/`, `package.json`.
- Data bundle inventory ((local probe output, not included)), 70-page crawl at 390×844 (no page errors), progress/storage probe, sign-in probe, dilution and titration interaction probes, responsive survey at 390×844 (49 page/stage records).
- Browser probes this session: B.Pharm subject page (BP102T) at 390×844; homepage at 390×844.
- `npm audit --omit=dev`: 0 vulnerabilities reported at audit time.
- NOT done: full 588-state responsive survey (the full run timed out and then hit a detached-frame error; only 390×844 completed); 768×1024 and 1440×900 journeys; physical-device testing (none performed); live Supabase/RLS query tests (no backend configured); full PCI 2026 (NEP) syllabus verification (doc 1455 returned HTTP 500 previously; not retried); external scientific-reference re-verification.

## Part 1 — Investigation of the listed issues

| # | Issue | Verdict | Evidence | Confidence |
|---|---|---|---|---|
| 1 | Pharm.D-only homepage messaging | Genuine defect | Homepage text (390×844) has 10 "Pharm.D" mentions and 0 "B.Pharm" mentions. Hero, Journey, FinalCTA, Footer say Pharm.D. The B.Pharm route `/bpharm` exists and is live. | High |
| 2 | B.Pharm progress appearing in Pharm.D history | Genuine defect (design gap) | One localStorage key `pvl.student-progress.v1` with no programme field; `derive.ts` aggregates `subjectViewed` across both programmes. Earlier probe: Progress page under Pharm.D showed "Opened BP102T…". | High |
| 3 | Global device-level progress | Genuine defect (design limitation) | Only the device-level key above; the programme preference key `pharma-lab.programme-preference` is separate and does not scope progress. | High |
| 4 | Missing programme-specific assessment isolation | Genuine design gap. Collision NOT demonstrated. | Mastery records are keyed by concept with no programme attribute. I did not construct a collision. | Medium |
| 5 | Unconfigured authentication backend | Incomplete implementation (intentional fail-closed) | `/signin` shows "BACKEND NOT CONFIGURED" and says public content remains available. `mode.ts` correctly refuses production demo fallback unless `VITE_DEMO_MODE=true`. No Supabase project is configured in this build. | High |
| 6 | 1,116 Pharm.D placeholder modules | Incomplete implementation (declared) | `curriculum.ts` header: "STRUCTURAL SCAFFOLDING", modules "pending source verification". Credibility risk: visible counts look like content. | High |
| 7 | Zero registered Pharm.D practicals | Incomplete implementation (declared) | Inventory: 0 recorded practicals. Subject page: "No verified practical records are published for this subject yet." Homepage says practicals are "in active development". | High |
| 8 | Missing B.Pharm experiment mappings | Incomplete implementation (declared, honest) | Inventory: 75 B.Pharm rows, 0 linked experiments. BP102T page states no experiment is linked and that Pharm.D demonstrations are not reused. | High |
| 9 | Duplicate Medication Review records | Genuine data defect | `clinical-medication-review` is the slug for both `sim-clinical-medication-review` (simulations.ts) and `act-medication-review` (clinicalActivities.ts:1054). `findExperiment` returns the first match. `references.ts:244` links both IDs. | High |
| 10 | Incorrect dilution demonstration classification | Genuine defect (verified in code) | `ExperimentShell.tsx:836–848`: badge is "Interactive experiment" only for titration, otherwise "Engine demonstration", and the notice reads "Not a scientific experiment". The dilution experiment is a full procedure with AVAILABLE steps; the label contradicts this. | High |
| 11 | Publicly accessible framework placeholders | Intentional, but a credibility risk | `exp-framework-preview` (`framework-preview`) has `ENGINE_DEMO_STATUS`, a note "Not a scientific experiment and not verified content", and PLANNED calculations/results. Route and entry are publicly reachable. | High (exposure), Medium (impact) |
| 12 | Two failing B.Pharm navigation checks | Test-driver / timing (probable). Not reproduced in one probe. | The two checks in (local probe output, not included) expect "Pharmaceutical Analysis I – Theory", "BP108P", "credits" and "analytical laboratory". A single probe at 390×844 with 1.5 s wait shows all four present: the subject name, BP108P as paired practical, the CREDITS field, and "ANALYTICAL LABORATORY". The driver likely reads before render or uses the wrong text match. Full re-run not done. | Medium |

## Part 2 — Complete domain review

### 1. Curriculum verification (B.Pharm and Pharm.D)
- Pharm.D: 31 subjects in Years 1–5 (Y1 7, Y2 6, Y3 5, Y4 7, Y5 6). Year 6 has 0 subjects and is marked `isInternshipYear` ("Internship and residency"). 124 topics, 1,116 modules, 0 practicals.
- B.Pharm: 75 rows (theory 38, practical 25, practice-school 1, elective 10, project 1). Source: PCI 2016-17 scheme (doc 1277). Applicability to the current session is marked "Current session not confirmed".
- Source inconsistencies carried forward and unresolved: doc 1277 Table III sums to 24 vs Table IX 26; Table VI sums to 30 vs Table IX 26; BP812ET has blank hours/credits; 208 vs 209/211/212 minimum-credit figures not reconciled.
- Pharm.D content was NOT checked against the PCI Pharm.D syllabus in this audit. Status: unverified.
- Verdict: B.Pharm data is honestly sourced but may be out of date for the current NEP-era scheme (doc 1455 unavailable). Pharm.D structure is a scaffold. Academic credibility P1.

### 2. Practical and clinical academic coverage
- Practical experiments: 13 entries total. 3 AVAILABLE academic-style (titration, dilution, one-compartment PK per inventory), 2 simulations (PK, dose-response), 3 clinical activities, 3 hospital workflows, 1 framework, 4 PLANNED items (microscopy, crude drug powders, study design, hospital dispensing).
- Pharm.D practical coverage: 0 registered practicals across 31 subjects.
- Clinical: 3 activities (medication review duplicated under two IDs). Hospital: 3 workflows, assessment items PLANNED.
- Verdict: practical academic coverage is narrow and mostly demonstrative. Coverage is not sufficient for a practical curriculum claim. P1.

### 3. Scientific accuracy and references
- Earlier: 36/36 science tests pass (equations for titration, dilution, PK). These are regression checks, not an independent scientific validation.
- References: status counts across the data files: 28 VERIFICATION_REQUIRED, 13 NON_IP_EDUCATIONAL, 1 REVIEW_REQUIRED, 1 IP_OFFICIAL. Earlier source conflicts (volumetric tolerances, pKw temperature dependence, oral Bateman secondary sources) remain unresolved.
- Verdict: the product is honest about verification status, but most references are unverified. A professor would question this. P1 for academic credibility.

### 4. Complete student journeys
- Verified: crawl of 70 pages at 390×844 with no page errors; `/no-such-page` shows a not-found state; titration and dilution flows run; progress records opened subjects.
- Journey gaps: a B.Pharm student has no B.Pharm entry point on the homepage (F-01); no B.Pharm experiment; no account persistence (F-05).
- Verdict: a student can navigate; they cannot complete a full academic learning cycle with saved progress across devices. P1.

### 5. Educational effectiveness
- The seven-step learning loop (Discover → Predict → Interact → Observe → Explain → Apply → Assess) is described on the homepage. Only the lab experiments implement interaction; most modules are scaffolding.
- Effectiveness has NOT been measured (no learner study). Do not claim learning outcomes.

### 6. Independent practical learning
- Titration: pipette taps are ignored until the proper step; the indicator step enables after 3 s (gating works as designed).
- Dilution: duplicate taps during transfer dispatch once; restart during make-up returns to the start and clears the aliquot.
- Transfer animation: one frame observed (pipette above stock bottle; flask level changing). Animation sequence not confirmed.

### 7. Assessment and mastery integrity
- Mastery and competency data are stored in the student's browser (localStorage). A student can edit or clear their own records. There is no server-side validation (no backend configured).
- Viva: handled by a separate engine (no experiments set `hasViva`).
- Verdict: any mastery or credit claim is self-attested. Not acceptable for grading. P0 if any grade, credit or certification claim is made; P1 for pilot.

### 8. Clinical learning and virtual hospital readiness
- Three clinical activities, three hospital workflows, most assessment items PLANNED. Not ready for clinical teaching use. P1 (scope).

### 9. Learning continuity and personalised revision
- Progress is local to one browser, programme-blind (F-02). No spaced revision, no reminders, no resume across devices. Not implemented.

### 10. Teach Back feasibility
- No Teach Back feature was found in `src/` (search for "teach back"/"teachback" returned nothing). It is an opportunity, not an existing capability. Feasibility depends on a rubric and reviewed content; not assessed in depth.

### 11. Faculty and institutional requirements
- Faculty appears only in auth and backend type definitions and migration `0004_faculty_assignment_privacy.sql` (52 policies across 0002/0004). No faculty dashboard UI was found. Admin page (403 lines) enforces a role check that depends on a backend not configured in this build.
- Verdict: no faculty workflow is usable yet. P1 for institutional pilot.

### 12. Mobile usability and accessibility
- 390×844: no document-level horizontal overflow across 49 page/stage records (PASS).
- Touch-target heuristic: "smallTargets" counts were non-zero for every record (e.g. 27 on Lab entry, 12 on Resources, 8 on sign-in). I have NOT verified what these elements are. Treat as unverified.
- Physical-device testing: not performed. No WCAG certification or legal compliance is claimed.

### 13. Visual consistency and scientific immersion
- The titration/dilution benches are the most immersive parts (bench, equipment labels, animations). Equipment is drawn schematically and labelled as not to scale.
- Inconsistency: the Lab preview copy says "none are live yet" (LabPreview.tsx:111), while the Lab page lists available experiments. P2.

### 14. Accounts, backend and database readiness
- `/signin` fails closed by design ("BACKEND NOT CONFIGURED"). No account, no sync.
- Migrations: 0001 (schema), 0002 (RLS, 28 tables enabled), 0003 (account permissions), 0004 (faculty assignment privacy). RLS policy behaviour NOT tested against a live database.

### 15. Defensive security, privacy, CSP and RLS review
- Secrets: no key-like strings in tracked files (`git grep` for JWT/service-role/private-key patterns: none). `.env.example` is the only tracked env file. `tests/browser/viva-key-entry.ts` is tracked; the name suggests key entry; no secret was found in it, but it should be reviewed (P3).
- CSP (`vite.config.ts` `buildCsp`, injected into built HTML): `script-src 'self'` plus one sha256 hash (no unsafe-inline for scripts); `style-src 'self' 'unsafe-inline'` plus Google Fonts; `connect-src 'self' https://*.supabase.co`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`.
- Gap: CSP is delivered as a meta tag, which cannot set `frame-ancestors`. There is no clickjacking protection from the page itself (header-based control needed at the host). P2.
- Dependencies: `npm audit --omit=dev` reported 0 vulnerabilities (at audit time).
- Privacy: the progress store is local; third-party network calls were not systematically traced in this audit (only the CSP allowlist was inspected). Not formally reviewed for data-protection law.
- Offensive testing: not performed (out of scope).

### 16. Performance and architecture scalability
- The production build is a single inline HTML file: `dist/index.html` = 4,252.90 kB. All JavaScript loads on first visit. P2 for mobile students on slow networks.
- Load time was NOT measured on a throttled network. Treat the size as a fact, not a measured delay.
- Data is compiled into the bundle (5,210 lines of data across `src/data/*.ts`). Scaling to hundreds of practicals will grow this bundle unless content is loaded on demand.

### 17. Reusable simulation engine opportunities
- Titration, dilution, PK and dose-response share an engine framework (`framework-preview` demonstrates the shell). A declarative experiment schema could support many practicals without per-experiment code. Opportunity, not current capability.

### 18. Commercial and institutional readiness
- Not ready for a paid institutional pilot: no accounts, no faculty workflow, no verified Pharm.D practicals, unverified references, unconfirmed B.Pharm applicability.
- Ready for a controlled internal demonstration of the titration and dilution benches, with the labels corrected (F-10) and the homepage corrected (F-01).

### 19. Competitive differentiation
- Differentiators present in code: source-status labelling on every record, honest "not yet" messaging, fail-closed backend, and immersive bench animations driven by engine state. These are real in this build.
- No competitor claims are made here because no competitor evidence was gathered in this audit.

### 20. Original product opportunities (not previously requested)
- A "verification ledger" view that shows students and faculty each record's source, status and last-checked date (the data already exists in the status fields).
- Programme-aware revision: resume where a student left off in each programme.
- Instructor-authored practical templates on the existing engine.

### 21. Content governance and academic verification
- Status vocabulary is well defined (AVAILABLE, VERIFICATION_REQUIRED, PLANNED, etc.). Governance process (who approves a status change, and how) is not documented in this audit's scope.
- Verdict: a reviewer sign-off workflow is needed before any status can be promoted. P1.

### 22. GitHub backup and development workflow
- Remote `origin` is the correct GitHub repository. Remote branch `a39a872` is behind local `ce55598` by three commits (`371a5ec`, `26ba3e6`, `ce55598`) which are not backed up.
- CI: the only workflow is `extract-recovery.yml.disabled`. No automated check runs on push. Regression suites run manually. P2.

## Part 3 — Product-owner questions

- **First-time student disappointment:** the homepage appears Pharm.D-only, and the Lab preview says experiences are "not live yet". Many modules and practicals are placeholders.
- **Abandonment risk:** progress disappears on a new browser or after clearing storage; no account; few practicals to return to.
- **Professor's immediate questions:** where is the source for each practical; why are 28 references unverified; is the B.Pharm scheme current (2016-17 applicability); why are there 0 Pharm.D practicals; why does a dilution page say "not a scientific experiment".
- **Threats to academic credibility:** placeholder counts (1,116 modules, 31 subjects) that look like content; the "Not a scientific experiment" label on a real procedure; progress that students can edit.
- **Illusion of completeness:** the subject and module counts; the Pharm.D "journey" framing; the "AVAILABLE" status count (80 across records, mostly steps inside three experiments).
- **Impressive but limited learning value:** immersive animation without an assessment linkage; the framework demo; the equipment illustrations.
- **Blocking adoption by a college:** no accounts, no faculty workflow, no verified practical list, no verified B.Pharm applicability, no reviewer sign-off.
- **Distinguishing features:** source-status transparency, fail-closed backend, engine-driven benches. Must be made visible to users.
- **Stop spending time on:** new animated experiences before the data model, progress scoping and labels are fixed; more placeholder modules.
- **Prioritise instead:** programme-scoped progress; source-verified practical records; correct labels; a reviewer workflow; configured backend with server-side progress.
- **Scaling hundreds of practicals:** a declarative experiment schema (steps, observations, calculations, references) on one engine, with content loaded on demand and gated by verification status.
- **Largest launch risks:** academic misstatement; self-attested mastery; no accounts; wrong programme messaging; unverified references.
- **Returning students:** cross-device progress, a clear next step per programme, verified practicals, and revision prompts tied to real assessment.

## Part 4 — Execution notes

- Full responsive survey: not completed. Partial results at 390×844 saved at (local probe output, not included) (outside repo, not for commit).
- Probe drivers and screenshots: in (local probe output, not included).
- Driver issues: the 588-state run timed out at 170 s; a detached-frame error stopped the full run. Smaller batches are recommended.


---

## Prompt 19 status update (2026-12-21)

| ID | Finding | Status after Prompt 19 | Evidence |
|---|---|---|---|
| F-01 | Pharm.D-only homepage messaging | Corrected: homepage, hero, footer, metadata and CTA describe both programmes | Live homepage text check: both programmes named; tagline present |
| F-09 | Duplicate Medication Review records | Corrected: one public listing and one canonical slug; the second record keeps its ID and is unlisted | `tests/content/registry-integrity.test.ts` 11/11 |
| F-10 | Dilution mislabelled "Not a scientific experiment" | Corrected: labels come from data (kind, availability, verification) | Live dilution page: "Interactive practical · Educational model · not an official procedure" |
| F-11 | Framework placeholder publicly reachable | Corrected: hidden from listings and public routes; available only in development builds | Live route returns "not found"; registry test |
| F-13 | Lab preview says no lab is live | Corrected: counts come from the registry | Live homepage: available-now count shown |
| F-18 | CSP cannot enforce frame-ancestors | Re-assessed: `vercel.json` already sends `X-Frame-Options: DENY` and `frame-ancestors 'none'`. The meta CSP does not carry this directive. Deployed headers were not observed. | `tests/security/frame-headers.test.mjs` (repository configuration only) |
| F-06/F-07/F-08 presentation | Placeholder counts inflating totals | Presentation corrected: placeholder module types are labelled "in development", planned items are not counted as available, and no B.Pharm mapping was invented. Curriculum data is unchanged. | Subject, Lab and Progress pages |
| F-12 | Two B.Pharm navigation checks | Passed on re-run at 390, 768 and 1440 widths (26/26 each). Previous failure treated as a driver/timing issue. | Programme navigation driver |

Still open after Prompt 19 (not changed in this task): authentication backend not configured (F-05); mastery is browser-stored and self-attested (F-04); progress not scoped by programme (F-02); 28 references unverified (F-14); B.Pharm applicability to the 2026 scheme unconfirmed (F-15); no Pharm.D practicals recorded (F-07); no B.Pharm experiment links (F-08); CI workflow disabled (F-17); single large bundle (F-19).

Known residual: the Lab page still marks Pharm.D as the current programme in its programme switch, although the Lab is shared. Recorded for a later decision.
