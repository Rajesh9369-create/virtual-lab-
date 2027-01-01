# Final experiment audit (Prompt 34)

Date (UTC): 2026-12-27. Branch `arena/37bc2660-virtual-lab`, branched from `main` `778c399`.
Scope: read-only audit of the 12 AVAILABLE labs at 390 px. No app source was changed.
Tools: `tests/kit/final-audit-inventory.mjs` (Part A), `tests/kit/final-audit-labs.mjs` (Part B).

## Part A. Inventory totals

From `tests/kit/final-audit-inventory.mjs`:

| Measure | Count |
|---|---|
| Records (all registry entries) | 17 |
| With an engine record | 14 |
| Planned, no record | 3 |
| Publicly listed | 15 |
| AVAILABLE | 13 |
| AVAILABLE and listed | 12 |
| AVAILABLE, Pharm.D programme | 11 |
| PLANNED | 3 |
| IN_DEVELOPMENT (`framework-preview`, development-only) | 1 |
| Hidden | 2 (1 duplicate AVAILABLE, 1 development-only) |
| Duplicate | 1 (`medication-review-activity`, hidden duplicate of `clinical-medication-review`) |
| B.Pharm-linked | 0 |

**Reconciliation.** The earlier claim "14 records, 12 available + 3 planned" does not match the registry. There are 17 records. 14 of them have an engine record, and 3 are planned with no record. Of the 13 AVAILABLE records, 12 are listed and 1 is a hidden duplicate. The "14" figure is the count with an engine record, not the total. This is a mismatch and should be corrected in the claim.

Full per-record table (id, slug, title, discipline, programme, status, engine category, visibility, route): run the inventory script; the output is not copied here.

## Part B. Per-lab run (390 px, real navigation from the homepage)

Two attempts per lab. Verdicts use the classification rule agreed with the user:

- **WORKS_FULL**: reached Result with at least one typed value or slider adjustment.
- **WORKS_NAVIGATIONAL**: reached Result using only choices, bench presses or options.
- **LOADS_ONLY**: loaded with a first control, but did not reach Result.
- **BROKEN**: page error or the lab did not load. None occurred.

Choices and bench presses do not count as real input (user decision, Prompt 34).

**Override.** The driver marked the first three labs WORKS_FULL. In the Result step, their Calculate fields had been filled with the placeholder "1", and the Result shows that "1" as the student's answer (for example "AUC 1" and "Predicted response 0.3333"). The sliders were real input, but the calculation answers were not. The verdict is therefore WORKS_NAVIGATIONAL. This is a judgement; it can be reversed by a run with real calculation answers.

| Lab (slug) | Classification | Evidence | Defects |
|---|---|---|---|
| acid-base-titration | LOADS_ONLY | Both attempts blocked at step 60. Stopped at "no stage tabs". 1 typed value, 55 bench presses. | Cannot reach Result. |
| one-compartment-pharmacokinetics | WORKS_NAVIGATIONAL (driver: WORKS_FULL) | Result reached in 70 steps. Sliders set (dose 530, V 53, CL 15.5). Calculate fields typed "1". | Result accepts the placeholder "1" as the answer and shows it as the student's result. |
| solution-preparation-by-dilution | LOADS_ONLY | Both attempts blocked at step 87 on "Make up to the mark →" (`app-flask`). 3 typed values, 60 choices, 22 bench presses. | Cannot reach Result. |
| beer-lambert-calibration | LOADS_ONLY | Both attempts blocked at step 22. Only "Restart" enabled, no Result. | Cannot reach Result. |
| dose-response | WORKS_NAVIGATIONAL (driver: WORKS_FULL) | Result reached in 67 steps. Sliders set. Calculate fields typed "1". | Same as one-compartment: placeholder "1" accepted and displayed as the result. |
| pharmacokinetics-over-time | WORKS_NAVIGATIONAL (driver: WORKS_FULL) | Result reached in 80 steps. Sliders set. Calculate fields typed "1". | Same as one-compartment. |
| clinical-medication-review | WORKS_NAVIGATIONAL | Result reached in 13 steps. 4 bench presses, no typed values. | Touch target fail: "OPEN THE STRUCTURED MEDICATION REVIEW ACTIVITY →" at 342×41 px (under 44 px). |
| patient-counselling | WORKS_NAVIGATIONAL | Result reached in 13 steps. 6 choices, 1 bench press. | None recorded. |
| drug-information-request | WORKS_NAVIGATIONAL | Result reached in 11 steps. 4 bench presses. | None recorded. |
| pharmacy-inventory-review | WORKS_NAVIGATIONAL | Result reached in 11 steps. 1 choice, 3 bench presses. | None recorded. |
| dispensing-workflow | WORKS_NAVIGATIONAL | Result reached in 9 steps. 3 bench presses. | None recorded. |
| medication-error-recognition | WORKS_NAVIGATIONAL | Result reached in 9 steps. 3 bench presses. | None recorded. |

Checks run for every lab: loads with the first control present and enabled; no page errors; console errors none (the driver recorded none, which is stricter than the known Google Fonts block); progress event stored only in the expected scope (`general-lab` for the activities, the `pharmd` scope had zero events); listed in the progress view; no horizontal overflow at 390 (390/390 on every lab); touch targets at least 44 px, with the skip link excluded. The only failed check was the clinical-medication-review touch target.

Tests were run in a headless browser, not on a physical 390 px device.

### Counts

| Classification | Count |
|---|---|
| WORKS_FULL | 0 |
| WORKS_NAVIGATIONAL | 8 |
| LOADS_ONLY | 3 |
| BROKEN | 0 |

**N of M available labs work end to end with real input: 0 of 12.** None of the 12 labs was verified to take real calculation answers to a sensible Result. The three simulation labs took real slider input but received placeholder calculation answers. The three LOADS_ONLY labs did not reach Result.

## Part C. Source and content metadata

Recorded only where the repo states it. Everything else is "unknown" for this pass.

| Lab | Source classification | References verified | Viva questions and source | Credit gate | Hints reveal answer before acceptance | PCI / syllabus wording |
|---|---|---|---|---|---|---|
| acid-base-titration | unknown | unknown (`src/data/references.ts` marks several acid–base references VERIFICATION_REQUIRED) | unknown | unknown | unknown | unknown |
| one-compartment-pharmacokinetics | unknown | unknown (some PK references VERIFICATION_REQUIRED in `src/data/references.ts`) | unknown | unknown | unknown | unknown |
| solution-preparation-by-dilution | unknown | unknown (`src/data/references.ts` records no official IP procedure; VERIFICATION_REQUIRED) | unknown | creditable only when maths and measurement are correct (`src/engine/dilution.ts`) | unknown | unknown |
| beer-lambert-calibration | unknown | unknown | unknown | unknown | unknown | unknown |
| dose-response | unknown | unknown (Emax references VERIFICATION_REQUIRED) | unknown | unknown | unknown | unknown |
| pharmacokinetics-over-time | unknown | unknown | unknown | unknown | unknown | unknown |
| clinical-medication-review | unknown | unknown (interaction references VERIFICATION_REQUIRED) | unknown | unknown | unknown | unknown |
| patient-counselling | unknown | unknown | unknown | unknown | unknown | unknown |
| drug-information-request | unknown | unknown | unknown | unknown | unknown | unknown |
| pharmacy-inventory-review | unknown | unknown | unknown | unknown | unknown | unknown |
| dispensing-workflow | unknown | unknown | unknown | unknown | unknown | unknown |
| medication-error-recognition | unknown | unknown | unknown | unknown | unknown | unknown |

The viva bank in `src/data/viva.ts` carries a general `NON_IP_EDUCATIONAL` source status. It is not mapped per lab in this pass. Every lab's text carries "Educational simulation parameters — scientific procedure verification required."

## What a student can and cannot do today

A student can open each of the 12 labs from the homepage at 390 px, see the first control, and move through the stages. In the simulation labs they can set sliders and see the simulation respond. In the activities they can choose answers and reach a Result page. The Result pages show the student's entries and an interpretation note.

A student cannot yet be shown to complete a lab with real calculated answers. The calculation fields accept any number, including a placeholder "1", and display it as the result. Three labs (acid–base titration, solution preparation by dilution, Beer–Lambert calibration) stop before Result. The clinical medication review has one touch target below 44 px. Pharm.D practicals and verified IP content are not confirmed by this audit.

## Still unverified

- Per-lab source classification, references, viva source, credit gate, hint behaviour and PCI/syllabus wording (Part C is "unknown" except where noted).
- A run of the three simulation labs with real calculated answers.
- Ways past the three blocked labs (the driver stops; this is not a proven defect in the app).
- The 390 px check was headless, not on a device.
