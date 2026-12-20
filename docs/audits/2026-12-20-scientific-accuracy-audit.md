> **Document status (2026-12-20): HISTORICAL SNAPSHOT, partly superseded.**
> Written before the titration, dilution and dose-response corrections. Current status of each finding:
> - Titration indicator colour not tied to pH, and fixed equivalence assumption: **addressed** in `fd5e732` (pH-based indicator state; transition 8.3–10.0 from cited sources; equivalence at pH 7.00 at 25 °C remains a stated assumption).
> - Titration student vs simulator readings: **addressed** in `fd5e732` (typed answer validated against the learner's own readings, separate from measurement).
> - Dilution target not reachable with the 50 mL pipette: **addressed** in `efc1487` (infeasible combinations are excluded and clamped; 30 of 138 grid pairs excluded, all at 250 mL).
> - Dose–response concentration wired to the EC50 observation: **addressed** in `e42dc4e` (commit: synchronise dose–response observations and calculations). Not re-audited here.
> - `ref-ip-2026` registered as IP_OFFICIAL while the IPC page did not load: **OPEN**. Classification should be IP_RELATED / VERIFICATION_REQUIRED.
> - One-compartment and oral PK wording and simplifications (`timeBelowReference` label; F = 1 stated as simplification): **OPEN**, not addressed.
> - Parameters marked SOURCE VERIFICATION REQUIRED (1% tolerance, aliquot range, endpoint window, 25 °C assumption): **OPEN**. See `docs/validation/2026-12-20-practical-assessment-validation.md`.
> The original text below is preserved unchanged for the record. Its "Audit status" line and its statements about the current code describe the code at that time.

# Scientific Accuracy Audit — Virtual Lab (branch arena/37bc2660-virtual-lab)

Scope: academic audit only. No formula, parameter, experiment, or visual changes were made.
Audited: five simulations (acid–base titration, one-compartment PK, solution preparation by dilution, dose–response, PK over time).
Audit status: four simulations reviewed in code; the clinical medication review is out of scope and left unchanged (no viva bank, PLANNED).

## Comparison table

| Experiment | Existing model | Scientific issue | Source evidence | Severity | Recommended correction |
|---|---|---|---|---|---|
| Acid–base titration (`exp-acid-base-titration`, `src/engine/titration.ts`, `src/data/experiments.ts`) | Strong acid/strong base mole balance, 0.1 mol/L each, 10 mL aliquot, phenolphthalein. Indicator colour set by volume window (`endpoint` if delivered ≤ equivalence + 0.1 mL; `slight-excess` if fraction ≤ 1.08; else `overshot`). | (a) Colour is not tied to calculated pH: at 10.05 mL pH ≈ 10.4 is shown as endpoint, at 10.00 mL pH = 7.0 is also shown as endpoint, and pH rises ~3.3 → 10.7 across 9.9–10.1 mL. (b) Equivalence (pH 7) is hard-coded and assumes 25 °C; temperature not stated. (c) Endpoint is volume-defined, not an indicator transition; endpoint vs equivalence not separated. (d) Analyte is labelled "acid", no weak-acid/buffer term, so curve is invalid for a weak-acid analyte. (e) `deriveTitration` returns null pH when excess ≤ 0; `pHAtVolume` returns 7 in the same case. (f) Window 0.1 mL and 1.08 band are unsourced simulation constants. | Recomputed from the code's own model (Python check): 9.00 mL pH 2.28; 9.90 pH 3.30; 10.00 pH 7.00; 10.05 pH 10.40; 10.10 pH 10.70; 10.50 pH 11.39. Code: `titration.ts` ~78–170, ~360–380. Indicator note in `experiments.ts` (line ~58) says "pending verification". | High (indicator/pH mismatch is a teaching error) | Document as strong–strong model only; drive indicator colour from the computed pH against a stated indicator transition range (range must come from a verified source, not invented); separate equivalence (pH 7 at 25 °C, stated) from endpoint; state temperature assumption; make the two pH paths consistent. Do not change formulas without approval. |
| Titration — student vs simulator readings | Student enters final/initial burette reading; calculation uses delivered volume and 1:1 stoichiometry `M(acid) = M(base)×V(base)÷V(acid)`. | Stoichiometry is correct for a 1:1 strong acid/strong base. The simulator's endpoint colour is set by the simulator's volume window, not by the learner's observed colour, so a learner's own endpoint reading is not validated against the model. Student readings are not compared to the simulator's reading. | `experiments.ts` calc `calc-acid-molarity` (source NON_IP_EDUCATIONAL, "standard stoichiometric equivalence relation for a 1:1 acid–base reaction"). | Medium | Keep the 1:1 relation (correct for the stated model). Show the simulator's reading next to the student's reading with an explicit tolerance that is labelled educational, not official. |
| Solution preparation by dilution (`exp-solution-preparation-dilution`, `src/engine/dilution.ts`, `src/data/experiments.ts`) | C1V1 = C2V2, stock 1 mol/L, flask 250 mL, target concentration 0.05–0.5 mol/L, final volume 50–250 mL, aliquot adjust 1–50 mL (step 0.5). Accept if deviation ≤ 1%. | (a) Specific reachable target not achievable with the aliquot range: target 0.50 mol/L × 250 mL requires 125 mL of stock, above the 50 mL maximum, so the correct answer cannot be entered. Check other corners (e.g., 0.30 × 250 = 75 mL, 0.20 × 250 = 50 mL) — the 50 mL maximum makes the upper-right of the target space unreachable. (b) The 1% acceptance tolerance is unsourced. (c) `stockRemainingPercent` (100 − transferred/4) is a visual constant, not a volume balance. (d) Flask volume is fixed at 250 mL while target volume is 50–250 mL; the made-up volume is not checked against the flask marking. | Arithmetic from the code's own formula (Python check): 0.50 × 250 ÷ 1 = 125 mL. Note: this is a specific target-combination finding; it is not a claim about the general relation between the two ranges. Source: `experiments.ts` ~675–700, `dilution.ts` ~62–100. | Medium–High (learner cannot reach valid answers in part of the range) | Restrict target-volume/target-concentration combinations to those reachable with the aliquot range, or extend the aliquot range with a stated, verified apparatus size. Label the 1% tolerance as educational. Replace the visual stock-level constant with a volume balance. |
| One-compartment PK, IV bolus (`exp-one-compartment-pk`, `src/engine/pharmacokinetics.ts`) | C(t) = (Dose/V)·e^(−kt), k = CL/V, t½ = 0.693/k, AUC = Dose/CL. Dose 50–1000 mg, V 5–100 L, CL 1–30 L/h, reference 0.5–20 mg/L, 24 h. | (a) Equations are standard for an IV bolus in one compartment. (b) `timeBelowReference` is the time for concentration to fall to the reference value, but the variable name and any UI label ("time below reference") imply time spent below it; verify the label wording. (c) Parameter ranges are educational, not clinical — stated in the source note; keep it visible. (d) Units: C in mg/L with dose in mg and V in L are consistent. | Code: `pharmacokinetics.ts` lines 5–10, 67–100. Source note: NON_IP_EDUCATIONAL (standard one-compartment PK). | Low | Keep the model. Confirm the label for `timeBelowReference` matches its meaning (time to reach reference). Keep "educational, no clinical meaning" visible at the parameter panel. |
| PK over time, oral Bateman model (`sim-pk-dynamics`, `src/engine/pkDynamics.ts`) | Oral: C(t) = Dose·ka/(V(ka−ke))·(e^(−ke t) − e^(−ka t)), with F = 1; Tmax = ln(ka/ke)/(ka−ke); IV: C = (Dose/V)e^(−ke t). Dose 50–1000 mg, ka 0.1–3 1/h, V and ke ranges educational. | (a) Equations are standard. (b) F = 1 (100% bioavailability) is an unstated simplification for oral route. (c) Divide-by-zero handled for ka = ke via limit form; correct. (d) Single dose only; no multiple-dose accumulation is modelled — state this. | Code: `pkDynamics.ts` lines 1–60, 90–115. | Low–Medium (omitted F may mislead learners about oral exposure) | State F = 1 and single-dose scope on the simulation. Do not add bioavailability without a sourced value. |
| Dose–response (`sim-dose-response`, `src/engine/pharmacology.ts`, `src/data/simulations.ts`) | E = Emax·C^h/(EC50^h + C^h); competitive antagonist shifts EC50' = EC50(1 + [B]/Kb). Emax in %, Hill coefficient. | (a) **Calculation wiring defect**: the calculation `calc-dr-response` takes its "Concentration" input from `obs-dr-ec50` (the EC50 observation), not from a concentration observation. The calculated response is therefore always 50% of Emax for any EC50 value, regardless of the concentration the learner intends. (b) Model equation is correct. (c) Concentration is in arbitrary units; EC50 units labelled "units" — acceptable for an educational model but should be stated. (d) Hill coefficient and Kb are educational values, not sourced. | Code: `simulations.ts` lines ~74–96 (calc inputs: `in-dr-concentration` from `obs-dr-ec50`); `pharmacology.ts` ~38–50 (equation). Source: NON_IP_EDUCATIONAL. | High (calculation answer does not reflect the simulated concentration) | Wire `in-dr-concentration` to the concentration observation (`obs-dr-concentration`, which is logged as log10 — convert consistently). This is a wiring change, not a formula change; needs approval before editing. Add a test that the calculated response equals `effect()` for a chosen concentration. |
| `ref-ip-2026` (`src/data/references.ts`) | Registry: IP_OFFICIAL, verified: true, URL ipc.gov.in IP 2026 page; relationship RELATED_TO_PRINCIPLES; linked to titration and dilution. | (a) The IPC URL failed to load in this environment, so the "verified" flag is not supported by evidence I could examine. (b) The PIB press release confirms edition and legal status of IP 2026 but contains no titration or dilution monograph text, so it cannot support any experimental parameter. (c) Classification as IP_OFFICIAL overstates the link. | See Section 2 below. | High (reference status overstated) | Reclassify as IP_RELATED / VERIFICATION_REQUIRED until the IP 2026 text is examined. Mark `verified` false. |

## Mobile and visual learning opportunities (not implemented)

- Titration: a colour strip showing indicator colour against computed pH across 9–11 mL, so the learner sees the pH jump. Requires a verified indicator transition range.
- Dilution: a volume-balance diagram showing stock aliquot vs final volume for each target; highlights unreachable combinations.
- PK (IV): a log-scale concentration chart with a horizontal reference line and a marked time-to-reference point.
- PK over time: stacked gut/central compartment bars across time (`gutAmount`, `centralAmount` are already computed).
- Dose–response: a receptor occupancy bar next to the curve that updates with antagonist concentration.

## 1. Previous assessment commit ID

`a3c3905` — "security: update dependencies and restrict faculty access to assigned students" (previous HEAD before the assessment commit).
Assessment commit: `a92a13a` — "fix: correct assessment coverage, completion and mastery tracking" (local, not pushed).

## 2. Independently verified references

| Reference | Publisher / source | Edition / year | Section / page | URL | Exact claim | Status |
|---|---|---|---|---|---|---|
| Indian Pharmacopoeia 2026 (10th edition) — PIB press release | Press Information Bureau, Ministry of Health and Family Welfare | 10th edition, released 2 January 2026 | Press release PRID 2210754 | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2210754&reg=48&lang=2 | IP 2026 is the 10th edition, published by IPC on behalf of MoHFW under the Drugs and Cosmetics Act 1940; standards are authoritative and legally enforceable; 121 new monographs, total 3,340. | VERIFIED as a press release (examined). It does NOT contain titration or dilution text, so it verifies no experimental parameter. Classification: IP_RELATED for the edition identity. |
| Indian Pharmacopoeia 2026 — IPC mandates page | Indian Pharmacopoeia Commission | IP 2026 | — | https://ipc.gov.in/mandates/indian-pharmacopoeia/indian-pharmacopoeia-ip-2026.html | Referenced by `ref-ip-2026`. | SOURCE VERIFICATION REQUIRED (fetch failed in this environment). |
| Indian Pharmacopoeia 2026 — IPC news page | Indian Pharmacopoeia Commission | IP 2026 | — | https://ipc.gov.in/news-highlights/1421-...html | Search snippet only. | SOURCE VERIFICATION REQUIRED (fetch failed). |
| Indian Pharmacopoeia 2026 — launch registration notice | Indian Pharmacopoeia Commission | IP 2026 | — | https://www.ipc.gov.in/news-highlights/1416-...html | Search snippet only. | SOURCE VERIFICATION REQUIRED (not fetched). |
| Four `ref-sim-*` entries | Internal educational simulation references | — | — | — | Educational simulation model descriptions. | NON_IP_EDUCATIONAL (internal; verified: true in registry; not an external source). |

Classification summary for the registry: `ref-ip-2026` should be IP_RELATED / VERIFICATION_REQUIRED, not IP_OFFICIAL. No IP text was examined, so no titration or dilution monograph claim is supported by evidence.

## 3. Unverified academic requirements

- Nine academic entries and `ref-pci-pharmd` in `src/data/references.ts` have no publisher, edition, year, or URL: VERIFICATION_REQUIRED.
- Titration: indicator transition range for phenolphthalein; equivalence temperature assumption; endpoint window (0.1 mL) and 1.08 band — SOURCE VERIFICATION REQUIRED.
- Dilution: 1% acceptance tolerance and 1–50 mL aliquot range — SOURCE VERIFICATION REQUIRED (no pharmacopoeial or textbook basis recorded).
- PK: parameter ranges (dose, V, CL, reference concentration, ka, ke) — educational only; no clinical or sourced basis recorded.
- Dose–response: Emax, EC50, Hill coefficient and Kb ranges — educational only; no sourced basis recorded.
- Curriculum association: titration and PK subject links exist in `experiments.ts`/`simulations.ts` (`y02-pharmaceutical-analysis-i`, `y04-biopharmaceutics-and-pharmacokinetics`, `y03-pharmacology-i`, `y01-pharmaceutics`). Syllabus wording was NOT checked against an official university syllabus: SOURCE VERIFICATION REQUIRED.
- Pharmacopoeial association: none is claimed for any simulation; the IP 2026 relation is limited to identity and the general role of IP. No monograph-level association should be added without the IP text.

## 4. Documents needed from the user

1. The official IP 2026 text (or the IPC page) for any titration or dilution monograph the user wants to cite.
2. The official university syllabus for "Pharmaceutical Analysis I", "Biopharmaceutics and Pharmacokinetics", "Pharmacology I", and "Pharmaceutics" (the exact unit wording).
3. A textbook or peer-reviewed source for the phenolphthalein transition range and the 25 °C equivalence assumption.
4. A source for the 1% dilution tolerance and the aliquot range, if they are to be presented as official.
5. Confirmation of the intended audience and whether the educational parameter ranges may remain as-is.

## 5. Recommended first scientific correction

Fix the dose–response calculation wiring: `in-dr-concentration` must read the concentration observation, not the EC50 observation. This is a wiring change only (no formula change), it corrects a calculation that returns a fixed 50% of Emax, and it is testable (calculated response must equal `effect()` for the chosen concentration). It needs your approval before any edit.

Second priority: correct the titration indicator/pH mismatch (documentation first, then colour tied to a sourced transition range).

No commits, pushes, or merges were made for this audit.
