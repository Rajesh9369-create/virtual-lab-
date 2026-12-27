# Experiment registry inventory — 2026-12-25

Source: `/tmp/audit/inventory-p20.json`, generated from `src/data/experiments.ts`, `src/data/clinicalActivities.ts` and `src/data/presentation.ts` on branch `arena/37bc2660-virtual-lab` (Prompt 20, Part A). Confidence: high for counts (script output); the table reflects code as of this commit.

## Registry records (one row per record)

| # | ID | Slug | Title | Kind | Availability | Visibility | Reason hidden |
|---|----|------|-------|------|--------------|------------|---------------|
| 1 | exp-acid-base-titration | acid-base-titration | Acid–Base Titration | interactive-practical | AVAILABLE | listed | — |
| 2 | exp-one-compartment-pk | one-compartment-pharmacokinetics | One-Compartment Pharmacokinetics | educational-simulation | AVAILABLE | listed | — |
| 3 | exp-solution-preparation-dilution | solution-preparation-by-dilution | Preparing a Solution by Dilution | interactive-practical | AVAILABLE | listed | — |
| 4 | exp-framework-preview | framework-preview | Experiment Framework | technology-demonstration | IN_DEVELOPMENT | development | Internal development demonstration; development builds only |
| 5 | sim-dose-response | dose-response | Dose–Response Relationship | educational-simulation | AVAILABLE | listed | — |
| 6 | sim-pk-dynamics | pharmacokinetics-over-time | Pharmacokinetics Over Time | educational-simulation | AVAILABLE | listed | — |
| 7 | sim-clinical-medication-review | clinical-medication-review | Medication Review | clinical-learning-activity | AVAILABLE | listed | — (canonical) |
| 8 | act-medication-review | medication-review-activity | Medication Review | clinical-learning-activity | AVAILABLE | duplicate | Duplicate of canonical record `clinical-medication-review`; unlisted, routable via visible link |
| 9 | act-counselling | patient-counselling | Patient Counselling | clinical-learning-activity | AVAILABLE | listed | — |
| 10 | act-drug-information | drug-information-request | Drug Information Request | clinical-learning-activity | AVAILABLE | listed | — |
| 11 | act-inventory | pharmacy-inventory-review | Inventory Review | clinical-learning-activity | AVAILABLE | listed | — |
| 12 | act-dispensing | dispensing-workflow | Dispensing Workflow | clinical-learning-activity | AVAILABLE | listed | — |
| 13 | act-medication-error | medication-error-recognition | Medication Error Recognition | clinical-learning-activity | AVAILABLE | listed | — |
| 14 | exp-beer-lambert-calibration | beer-lambert-calibration | Beer–Lambert Calibration | educational-simulation | AVAILABLE | listed | — (general educational simulation, NON_IP_EDUCATIONAL, Pharmaceutical Analysis, no programme link) |

## Count reconciliation

| Measure | Count | Check |
|---------|-------|-------|
| Registry records | 14 | 14 unique IDs |
| Listed (public) | 12 | 14 − 1 duplicate − 1 development |
| Duplicate (routable, unlisted) | 1 | row 8 |
| Development-only | 1 | row 4 |
| Public library entries | 15 | 12 available + 3 planned |
| Public available | 12 | matches Lab "12 available now" |
| Public planned | 3 | matches Lab "03 planned" |
| Library entries without a record | 3 | planned-only |

Verified by `tests/content/registry-integrity.test.ts` (16/16), which asserts these exact numbers.

Lab's counts come from `PUBLIC_LIBRARY` (`src/data/experiments.ts`) through `LabPreview` and `Lab.tsx`. Both match the table above.

## Other inventory data

- Clinical records: 3 listed (`sim-clinical-medication-review`, `act-counselling`, `act-drug-information`).
- Hospital records: 3 listed (`act-inventory`, `act-dispensing`, `act-medication-error`).
- Pharm.D subjects: 31 across 6 year groups.
- B.Pharm course rows: 75, with zero linked experiments (curriculum rows are sourced from PCI documents; see the B.Pharm data notes).

## Prompt 24 update (Beer–Lambert)

- Added the Beer–Lambert calibration record (row 14): general educational simulation, `NON_IP_EDUCATIONAL`, Lab library only, Pharmaceutical Analysis, no B.Pharm or Pharm.D link, not a prescribed practical.
- Counts above were regenerated from code, not carried forward from the Prompt 20 snapshot.

## Changes in Part A

- Medication review: the duplicate record keeps its ID and progress. The shared page shows a visible link to `medication-review-activity`, and that page links back. No clinical content was added.
- Lab programme switch: shared Lab passes no programme (`current={null}`), so neither programme is pressed.
- Tests: `tests/content/registry-integrity.test.ts` (16/16 after Prompt 24).
