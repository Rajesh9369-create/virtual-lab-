# Prompt 25 status — 2026-12-27

Branch `arena/37bc2660-virtual-lab`. Local commits after the Part A push are not pushed (Prompt 25 permits push only in Part A). Confidence labels: **High** = reproduced by a kit run or grep on built output; **Medium** = code reading only; **Not verified** = not run.

## Status table

| ID | Item | Status | Evidence | Confidence |
|---|---|---|---|---|
| F-17 | Definition not preserved in the workspace (no F-17 text in repo docs) | Not assessed | Search of repo for "F-17" found no definition | High (that it is undefined here) |
| F-19 | Bundle top 10 (report only) | Reported, not changed | esbuild approximation of `src/main.tsx` (see below); Vite build `dist/index.html` 4,300,183 bytes raw, 2,635,381 gzip | Medium (approximation) |
| F-22 | Review of `tests/browser/viva-key-entry.ts` | Finding open: answer flags are in the shipped build | `dist/index.html` contains the viva bank text with `correct:!0` flags (e.g. "The equivalence point has been reached",correct:!0) | High |
| F-23 | Touch targets at 390 px | Mostly fixed; one exception kept | Before/after table below; kit `touch-report.mjs` | High (size measured by DOM box, not on a device) |
| Beer–Lambert viva mastery text | Not captured | Blocked: no kit scenario for it; earlier ad-hoc drivers did not capture it | Not verified | — |
| Titration answer reveal | Code changed; kit scenario blocked | See Part E | `tests/kit/answer-reveal.mjs titration` FAIL (driver could not reach Calculate) | High that the scenario is blocked; Not verified that the fix holds in the browser |
| Dilution answer reveal | Code changed; kit scenario passes | 5/5 checks | `node tests/kit/answer-reveal.mjs dilution` | High |

## F-23 touch targets (390 px, `touchScan`)

Rule: interactive element under 44 × 44 CSS px, excluding inline links in running text. Fixes are padding or minimum height only (header and footer logo, menu button 40→44 px, small RouteLink, Lab filter chips, experiment back link, restart button, evidence trigger).

| Page | Before | After |
|---|---|---|
| homepage | 5 | 1 |
| lab | 27 | 1 |
| pharmd-nav | 5 | 1 |
| bpharm-nav | 4 | 1 |
| titration | 7 | 1 |
| dilution | 7 | 1 |
| pk | 7 | 1 |
| dose-response | 7 | 1 |
| beer-lambert | 7 | 1 |

Remaining element on every page: **"Skip to content"** (1×1 px). Reason: it is visually hidden until keyboard focus. Its focused size was not measured.

Visual note: the buttons are taller (36 → 44 px and similar). No layout or colour change was intended. Not checked on a device.

## F-22 viva answer key

- `tests/browser/viva-key-entry.ts` is a test-only module. It reads `VIVA_BANKS` from `src/data/viva.ts` and writes nothing to app state or storage. Test-side concern: none found.
- The app grades viva answers in the browser, so the same banks, including correct-option flags, ship in `dist/index.html`. Any student can read them in the page source. This is a product-level limit of the browser-only, self-attested design, not a driver bug. Not changed in this prompt. Confidence: High.

## F-19 bundle top 10 (report only)

Approximation: esbuild, `src/main.tsx`, minified, CSS stubbed, images as data URLs. The Vite build is the authoritative size. Total in the approximation: 4,226,766 bytes.

| # | Input module | KB |
|---|---|---|
| 1 | `src/assets/domains/pharmacognosy.jpg` | 434.5 |
| 2 | `src/assets/domains/hospital-pharmacy.jpg` | 424.5 |
| 3 | `src/assets/domains/microbiology.jpg` | 394.1 |
| 4 | `src/assets/domains/pharmacokinetics.jpg` | 337.0 |
| 5 | `src/assets/domains/clinical-pharmacy.jpg` | 330.8 |
| 6 | `src/assets/domains/clinical-research.jpg` | 306.2 |
| 7 | `src/assets/domains/pharmaceutics.jpg` | 305.0 |
| 8 | `src/assets/domains/pharmacology.jpg` | 275.1 |
| 9 | `src/assets/domains/analysis.jpg` | 217.6 |
| 10 | `node_modules/react-dom/cjs/react-dom-client.production.js` | 172.7 |

Most of the bundle is inlined domain images. Not changed (report only).

## Titration and Dilution answer reveal (Part E)

Printed correct values removed before acceptance, replaced by method hints or direction-only wording:
- Titration Calculate: automatic-working figure → "Hint: recheck the formula".
- Titration Result: computed figure → hint; "From your readings … reference …" → method hint.
- Dilution Calculate: automatic-working V₁ → "Hint: recheck V₁ = C₂ × V₂ ÷ C₁".
- Dilution Result: "Reference V₁ = …" → method hint.
- Dilution engine messages: conceptual, arithmetic (direction only: higher/lower) and measurement messages no longer print the reference. The "Correct" message still shows the formula with its value, because it appears only after the typed answer is right.

Not changed, observed: the Titration Result interpretation reads the automatic working, not the student's typed answer. It can therefore show "Correct: the arithmetic follows from your readings" before the student has typed an answer. Confidence: Medium (code reading). Out of scope for hint-only changes.

## Blockers

- Titration kit scenario does not reach Calculate. The titrant is delivered through a range input (`#stopcock`). Setting it to its maximum (25 mL) produced no "Record" action, and a detached-frame error occurred during a run. Not resolved within the one-fix rule.
- Beer–Lambert viva mastery text was not captured. No kit scenario covers it.
- The Dilution scenario was run on the fixed build only; it was not run against the pre-fix build to confirm it would fail before the change.
