# Prompt 25 and 26 status — 2026-12-27

Date source: `date -u` → `Sun Dec 27 06:55:15 UTC 2026`.
Branch `arena/37bc2660-virtual-lab`. Confidence: **High** = reproduced by a committed kit run or a grep on built output; **Medium** = code reading only; **Not verified** = not run.

## Definitions and status

| ID | Definition (as set in the Prompt 26 brief) | Status | Evidence | Closed? |
|---|---|---|---|---|
| F-17 | No automated checks on push | `.github/workflows/ci.yml` added (push and pull_request, `contents: read`, `npm ci`, `npm run verify`). Not yet observed running on GitHub. | File exists and parses (PyYAML). No GitHub run observed. | **No** (not verified on GitHub) |
| F-19 | 4.25 MB single inline bundle | Top 10 measured. Mostly inlined images. No change made. | `dist/index.html` = 4,300,183 bytes raw, 2,635,381 gzip. The brief's 4.25 MB figure does not match the measured size. | Report only |
| F-22 | Viva answer flags readable in shipped page source | Open. Cannot be fixed client-side. | `dist/index.html` contains viva bank text with `correct:!0` flags (e.g. "The equivalence point has been reached",correct:!0). | **No** |
| F-23 | Touch targets | 76 → 9 at 390 px. The remaining 9 are hidden "Skip to content" links (one per page). | Table below; `tests/kit/touch-report.mjs`. | Partly: remaining 9 are skip links, not fixed |

Note: the earlier claim in this file that the Titration Result could show "Correct" from the automatic working was **wrong**. The Result reads the student's typed answer (`titrationResult` in `ExperimentShell.tsx`).

## F-23 touch targets (390 px, `touchScan`)

Rule: interactive element under 44 × 44 CSS px, excluding inline links in running text. Fixes: padding or minimum height only.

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

Remaining element on every page: "Skip to content" (1×1 px), visually hidden until keyboard focus. Focused size not measured.

## F-22 viva answer key

- `tests/browser/viva-key-entry.ts` is test-only. It writes nothing to app state or storage.
- Review result (2026-12-27): no file under `src/` imports `tests/` (grep). The key is bundled only by `tests/browser/viva-mastery.cjs`. It covers the Titration and Dilution banks only. It adds no new exposure: it reads the same `correct` flags that `src/data/viva.ts` already ships. `dist/index.html` contains 66 `correct:!0` flags.
- The app grades viva answers in the browser, so the banks with correct-option flags ship in `dist/index.html`. Any student can read them in the page source. This is a limit of the browser-only, self-attested design. Not changed.

## F-19 bundle top 10 (measured by esbuild approximation)

Approximation: esbuild, `src/main.tsx`, minified, CSS stubbed, images as data URLs. The Vite build is authoritative for size. Approximation total: 4,226,766 bytes.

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

Nine of the ten are inlined domain images; the tenth is `react-dom`.

## Part B: Titration answer reveal (Prompt 26)

Scenario `node tests/kit/answer-reveal.mjs titration`: **8/8 PASS**.
- Endpoint from the engine: 10.01 mL (`indicatorEndpointVolume`, default setup).
- Stopcock: jumped to 9.51 mL, then 0.01 mL steps; Record enabled at 10.01 mL. No overshoot.
- Calculate: automatic working prints no value before and after "Insert recorded values" (shows the hint).
- Result before submission: no reference concentration.
- Wrong entry 0.2: Result shows a hint with no correct number.
- Correct entry (0.1001 from the recorded 10.01 mL): "Reference concentration: 0.1000 mol/L" shown; attempt credited (`practicalEvidence.creditable === true`).

Reference is now shown only after acceptance (Titration: code `correct`; Dilution: `creditable`). Engine test added in `tests/science/dilution.test.ts`.

Blocker found and fixed in the scenario (not in the app): the working inputs must be filled with "Insert recorded values". Without that, Result reports "invalid input" and the attempt cannot be credited. A real student needs that step. Not changed in this prompt.

## Part B: Dilution answer reveal

`node tests/kit/answer-reveal.mjs dilution`: **8/8 PASS**. Wrong aliquot 5 mL gives an arithmetic hint with no reference; correct 10.00 mL shows "Reference V₁ = 10.00 mL" and is credited.

## Part C: Beer–Lambert viva (kit scenario `tests/kit/beer-lambert-viva.mjs`)

Both runs completed all 7 viva questions and captured the completion text.

Credited run:
- Practical credit: `credited`
- Completion statement: "Recorded on this device as a completed assessment. A retake is saved as a separate attempt and does not change your first-attempt answers."
- Mastery label: "Self-attested mastery, recorded on this device only. Not verified by a teacher or institution."

Uncredited run (blank taken late, after the readings):
- Practical credit: `not-credited`
- Completion statement: "Not counted toward completion: this attempt's measurement and calculation are not both validated yet. Repeat the practical and take the viva again. Nothing has been recorded as a completed assessment."
- Mastery label: same self-attested, local label.

## Blockers and unverified

- Titration Calc gate: scenario reaches Calculate and Result, but a student who does not press "Insert recorded values" gets "The entered values are not valid for this check. Use positive numbers." (`TitrationOutcome.tsx:191`), which is misleading when the inputs are empty. Not changed.
- Dilution and Titration scenarios were not run against the pre-change build.
- The new CI workflow has not been observed on GitHub.
- No visual check on a physical device was made.
