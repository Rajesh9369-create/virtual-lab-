# Experiment registry inventory — 2026-12-21

Dated snapshot, generated from the registries at commit `ce55598` plus the Prompt 19 changes. Counts come from `src/data/experiments.ts`, `src/data/clinicalActivities.ts`, `src/data/curriculum.ts` and `src/data/bpharm.ts`. This is a snapshot, not a certification.

## Counts (non-overlapping)

| Measure | Count | Meaning |
|---|---|---|
| Registry records (experiment IDs) | 13 | Unique IDs, one record each |
| Unique registry IDs | 13 | No duplicate IDs |
| Library entries (all) | 16 | 13 registry-backed entries plus 3 planned-only declarations |
| Public library entries | 14 | What students can see in the Lab |
| Available now (public) | 11 | Interactive practicals, educational simulations and clinical learning activities |
| Planned (public) | 3 | Declared for discovery only; never counted as available |
| Public experiment records (routable) | 11 | Routable by slug |
| Clinical activity records | 3 | Clinical activity content records |
| Hospital workflow records | 3 | Hospital activity content records (Inventory, Dispensing, Medication error) |
| Pharm.D subjects | 31 in 6 year groups | Structure only; Year 6 is the internship year and has no subjects |
| B.Pharm course rows | 75 | From the 2016-17 scheme table; zero linked experiments |

## How the categories overlap

A record can belong to more than one category. Counts above are not summed.

- **Interactive practicals** (`interactive-practical`): the titration and dilution benches. They are the only records that model a bench procedure. Titration is still source-verification required.
- **Educational simulations** (`educational-simulation`): one-compartment pharmacokinetics, pharmacokinetics over time, and dose–response. Their classifications are kept as they were.
- **Clinical learning activities** (`clinical-learning-activity`): medication review, counselling, drug-information request, and the three hospital workflows. Hospital workflows are not counted twice.
- **Technology demonstration** (`technology-demonstration`): the framework preview. Internal; development builds only.
- **Duplicate record**: the second medication-review record (`act-medication-review`). It shares its title and topic with the canonical record, so it is not listed. Its ID and saved progress are kept.
- **Planned**: declared future entries with no implemented record.

## Corrections made in Prompt 19

- Two planned placeholders duplicated implemented records (dose–response; medication review as a case) and one duplicated the implemented dispensing activity. They were removed from the planned list. No curriculum data was removed.
- The two medication-review records had the same slug (`clinical-medication-review`). The activity now uses `medication-review-activity` and is unlisted. The canonical slug keeps the simulation record, which is the one students reached before.
- The framework preview is removed from listings, search-like browsing and subject lists. It is routable only in development builds.

## Registry rows

| ID | Slug | Availability | Kind | Visibility | Source status |
|---|---|---|---|---|---|
| `exp-acid-base-titration` | `acid-base-titration` | AVAILABLE | interactive-practical | listed | VERIFICATION_REQUIRED |
| `exp-one-compartment-pk` | `one-compartment-pharmacokinetics` | AVAILABLE | educational-simulation | listed | NON_IP_EDUCATIONAL |
| `exp-solution-preparation-dilution` | `solution-preparation-by-dilution` | AVAILABLE | interactive-practical | listed | NON_IP_EDUCATIONAL |
| `exp-framework-preview` | `framework-preview` | IN_DEVELOPMENT | technology-demonstration | development | VERIFICATION_REQUIRED |
| `sim-dose-response` | `dose-response` | AVAILABLE | educational-simulation | listed | NON_IP_EDUCATIONAL |
| `sim-pk-dynamics` | `pharmacokinetics-over-time` | AVAILABLE | educational-simulation | listed | NON_IP_EDUCATIONAL |
| `sim-clinical-medication-review` | `clinical-medication-review` | AVAILABLE | clinical-learning-activity | listed | NON_IP_EDUCATIONAL |
| `act-medication-review` | `medication-review-activity` | AVAILABLE | clinical-learning-activity | duplicate | NON_IP_EDUCATIONAL |
| `act-counselling` | `patient-counselling` | AVAILABLE | clinical-learning-activity | listed | VERIFICATION_REQUIRED |
| `act-drug-information` | `drug-information-request` | AVAILABLE | clinical-learning-activity | listed | VERIFICATION_REQUIRED |
| `act-inventory` | `pharmacy-inventory-review` | AVAILABLE | clinical-learning-activity | listed | EDUCATIONAL_SIMULATION |
| `act-dispensing` | `dispensing-workflow` | AVAILABLE | clinical-learning-activity | listed | EDUCATIONAL_SIMULATION |
| `act-medication-error` | `medication-error-recognition` | AVAILABLE | clinical-learning-activity | listed | EDUCATIONAL_SIMULATION |


## Regression check

`tests/content/run.mjs` (bundles `tests/content/registry-integrity.test.ts`) checks: unique IDs; unique slugs across all records; unique public slugs and titles; an explicit presentation entry for each record; the framework is hidden from public lookup; the duplicate points to a listed canonical record; the medication review is listed once; planned entries never repeat an implemented title. Result at this snapshot: 11/11.
