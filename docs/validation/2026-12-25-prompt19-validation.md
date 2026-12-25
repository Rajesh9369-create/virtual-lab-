# Prompt 19 validation record — 2026-12-21

Dated record of the checks run for the product-credibility corrections. It records results, not certification.
Build: `npm run build` on the working tree that includes these changes; served locally and checked in a browser.

## Regression suites

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | exit 0 |
| Production build | `npm run build` | exit 0; single-file bundle |
| Scientific tests | `node tests/science/run.mjs` | 36/36 |
| Assessment integrity | `node tests/assessment/run.mjs` | 24/24 |
| Faculty policy (security) | `node tests/security/faculty-policy.test.mjs` | 8/8 |
| Build output (security) | `node tests/security/build-output.test.mjs dist/index.html` | 12/12 |
| Backend mode, safe URL, session storage, Supabase requests | `npx tsx@4 tests/security/*.test.ts` | 12/12, 6/6, 7/7, 13/13 |
| Registry integrity (new) | `node tests/content/run.mjs` | 11/11 |
| Frame-embedding configuration (new) | `node tests/security/frame-headers.test.mjs` | pass (repository configuration only) |

## Browser checks (synthetic data, isolated sessions)

| Check | Viewport | Result |
|---|---|---|
| B.Pharm / Pharm.D navigation journey | 390×844 | 26/26 |
| B.Pharm / Pharm.D navigation journey | 768×1024 | 26/26 |
| B.Pharm / Pharm.D navigation journey | 1440×900 | 26/26 |
| Responsive overflow survey (49 page/stage records) | 390×844 | no document-level overflow |
| Responsive overflow survey (49 page/stage records) | 768×1024 | no document-level overflow |
| Responsive overflow survey (49 page/stage records) | 1440×900 | no document-level overflow |
| Viva and mastery integrity, titration and dilution (existing driver) | 390×844 | 100 passed, 0 failed, through dilution scenario 4. The run stalled at dilution scenario 5 and was stopped. Scenario 5 is **not** verified. |
| Homepage and tagline (live text check) | 390×844 | both programmes named; tagline present |
| Lab availability wording (live) | 390×844 | "11 available now · 3 planned" |
| Dilution classification label (live) | 390×844 | "Interactive practical · Educational model · not an official procedure" |
| Framework demonstration route (live) | 390×844 | "Experiment not found" in production build |

## Dilution calculation and correction

| Scenario | Verified by | Result |
|---|---|---|
| Arithmetic error is reported and not creditable | `tests/science/dilution.test.ts`, `tests/assessment/practical.test.ts` | pass |
| Conceptual error (diluent volume V₂ − V₁) is reported separately | `tests/science/dilution.test.ts` | pass |
| Correct formula value is accepted | `tests/science/dilution.test.ts` | pass |
| Correct arithmetic with incorrect physical aliquot | `tests/science/dilution.test.ts` (measurement separate from maths) | pass |
| Duplicate taps dispatch once; restart clears state | earlier browser probe | pass |
| Full UI journey: wrong calculation, then correction, in the browser | attempted; the driver could not reach the calculation step reliably | **not completed** |

## Titration calculation correction

Covered at engine level by the titration science and assessment tests. A full browser journey for wrong-then-correct titration calculation was **not run** in this task.

## Known gaps in this validation

- Deployed response headers were not observed; header protection is verified in repository configuration only.
- Physical-device testing was not performed.
- No live backend or RLS test was run (no backend is configured).
- The viva driver stopped at dilution scenario 5; that scenario is unverified.
- Browser journeys for dilution calculation correction and titration calculation correction are not complete.
