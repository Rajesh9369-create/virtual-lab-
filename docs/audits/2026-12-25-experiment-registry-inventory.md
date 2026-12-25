# Experiment registry inventory — 2026-12-25

Dated snapshot generated from `src/data/experiments.ts` and `src/data/presentation.ts` on branch `arena/37bc2660-virtual-lab` (Prompt 20, Part A). Regenerate from those files rather than editing counts by hand. Confidence: high for counts (derived from code); not a completeness claim.

## Reconciliation

| Measure | Count | Derivation |
|---|---|---|
| Registry records (one row each) | 13 | `EXPERIMENTS` |
| Listed (public, shown in Lab, Subject and progress) | 11 | visibility `listed` |
| Duplicate (unlisted, routable via visible link) | 1 | visibility `duplicate` |
| Development-only (hidden from student surfaces) | 1 | visibility `development` |
| Check: listed + duplicate + development | 13 | equals registry records |
| Routable by slug | 12 | listed + duplicate |
| Lab public library entries | 14 | 11 available + 3 planned |
| Lab library: available now | 11 | matches listed records |
| Lab library: planned (never counted as available) | 3 | planned-only declarations |
| Clinical page records | 3 | medication review, counselling, drug information |
| Hospital page records | 3 | inventory, dispensing, medication error |

The Lab page computes its counts from `PUBLIC_LIBRARY`; this inventory uses the same source.

## Registry table (one row per record)

| ID | Slug | Title | Kind | Availability | Visibility | Reason hidden / note |
|---|---|---|---|---|---|---|
| `exp-acid-base-titration` | `acid-base-titration` | Acid–Base Titration | interactive-practical | AVAILABLE | listed | — |
| `exp-one-compartment-pk` | `one-compartment-pharmacokinetics` | One-Compartment Pharmacokinetics | educational-simulation | AVAILABLE | listed | — |
| `exp-solution-preparation-dilution` | `solution-preparation-by-dilution` | Preparing a Solution by Dilution | interactive-practical | AVAILABLE | listed | — |
| `exp-framework-preview` | `framework-preview` | Experiment Framework | technology-demonstration | IN_DEVELOPMENT | development | Internal development demonstration; development builds only |
| `sim-dose-response` | `dose-response` | Dose–Response Relationship | educational-simulation | AVAILABLE | listed | — |
| `sim-pk-dynamics` | `pharmacokinetics-over-time` | Pharmacokinetics Over Time | educational-simulation | AVAILABLE | listed | — |
| `sim-clinical-medication-review` | `clinical-medication-review` | Medication Review | clinical-learning-activity | AVAILABLE | listed | — |
| `act-medication-review` | `medication-review-activity` | Medication Review | clinical-learning-activity | AVAILABLE | duplicate | Duplicate of canonical record clinical-medication-review; unlisted, routable via visible link |
| `act-counselling` | `patient-counselling` | Patient Counselling | clinical-learning-activity | AVAILABLE | listed | — |
| `act-drug-information` | `drug-information-request` | Drug Information Request | clinical-learning-activity | AVAILABLE | listed | — |
| `act-inventory` | `pharmacy-inventory-review` | Inventory Review | clinical-learning-activity | AVAILABLE | listed | — |
| `act-dispensing` | `dispensing-workflow` | Dispensing Workflow | clinical-learning-activity | AVAILABLE | listed | — |
| `act-medication-error` | `medication-error-recognition` | Medication Error Recognition | clinical-learning-activity | AVAILABLE | listed | — |

## Notes

- The three planned-only library entries have no registry record; they appear in the Lab as planned and are not counted as available.
- B.Pharm course rows (75, from the 2016-17 scheme table) have zero linked experiments. Pharm.D has 31 subjects in six year groups; Year 6 is the internship year and has no subjects.
- `exp-framework-preview` is internal and returns "Experiment not found" on student routes.
