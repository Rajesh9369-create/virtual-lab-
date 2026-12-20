# Practical assessment validation — titration and dilution (2026-12-20)

Status: **validated for the checks listed; limitations stated below.** NON_IP_EDUCATIONAL. Nothing here is a pharmacopoeial or official requirement.

## 1. What changed in assessment
- Practical evidence (per attempt, derived from the live bench): procedure complete, measurement validated, typed calculation validated. Credit requires all three.
- Measurement and calculation are separate. Correct arithmetic on a wrong reading earns calculation credit only; the measurement stays uncredited.
- Automatic working never counts. A blank or invalid typed answer earns no credit.
- Complete viva runs count only when the attempt's evidence was creditable (`practicalCredit` stamp). Legacy runs saved before this gate are not verified mastery.
- Restart clears the active attempt's evidence and any incomplete viva. Completed history, mastery and the procedure record are kept.
- Titration burette moves lock once the final reading is recorded; overshoot cannot be recorded.
- Defect found and fixed during validation: the dilution gate used the wrong experiment ID (`…-by-dilution`); the correct ID is `exp-solution-preparation-dilution`.
- Design decision: active bench evidence is not persisted. After a reload there is no live attempt, so it is not creditable. Completed progress persists. A student who reloads mid-practical must repeat the practical before the viva can count.

## 2. Automated results (tree at `b2343ca`)
| Suite | Result |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0 |
| Dose–response (science) | 41/41 |
| Titration (science) | 34/34 |
| Dilution (science) | 31/31 (27 previous + 4 enumeration tests) |
| Assessment integrity | 36/36 |
| Assessment practical loophole tests | 24/24 (new) |
| Security: backend-mode / safe-url / session-storage / supabase-requests / build-output / faculty-policy | 12/12, 6/6, 7/7, 13/13, 12/12, 8/8 |

## 3. Dilution: all selectable combinations (computed by the engine)
- Vessels: 50, 100, 250 mL (graduated flasks only; 150 and 200 mL are not selectable).
- Targets: 0.05–0.50 mol/L in 0.01 steps (46 values). Grid pairs: 3 × 46 = 138.
- Within the pipette range (1–50 mL): **108 selectable**. Excluded: **30**, all at 250 mL (need more than 50 mL of stock; highest selectable at 250 mL is 0.20 mol/L).
- Every selectable aliquot lies on the 0.5 mL resolution (0 off-grid).
- Parameters: stock 1 mol/L (simulation parameter); pipette 1–50 mL in 0.5 mL steps (as represented, not a verified product specification); stock bottle 500 mL (simulation parameter).

## 4. Browser checks (preview on port 4173, build sha `63a22019`)
| Lab | 1440×900 | 390×844 | 768×1024 |
|---|---|---|---|
| Dilution scenario battery (correct, conceptual diluent error, arithmetic error, 5 mL measurement error, 250 mL boundary with clamp, repeat after restart, reload) | 51/51 | 51/51 | 50/51 |
| Titration correct | 8/8 | 8/8 | 7/8 |
| Titration incorrect arithmetic | 8/8 | 8/8 | 7/8 |
| Titration overshoot (stored evidence at overshoot, Record disabled, Repeat, correct repeat) | 13/13 | 13/13 | 12/13 |

Notes:
- The 768 px failure in each lab is the same 114 px horizontal overflow from the shared header. It predates this work and was **not** fixed (reported separately).
- Titration premature stop (recording at 5 mL): not creditable (`not-recorded`, `incomplete`). The driver's Result-path checks stop at 4/8 as expected.
- Overshoot: at the moment of overshoot nothing is recorded, so the stored measurement code is `not-recorded` and not creditable. The repeated, correct attempt is creditable, and the overshot reading carries no credit into it.
- Restart: the stored evidence returns to a fresh, uncredited bench (`not_transferred`, `not_entered`) before each new attempt.
- Reload: completed progress persists. Active bench evidence does not (see decision above).
- Not driven in the browser: the viva itself (gating is covered by unit tests) and the Result-before-entry path.

## 5. Titration failure ("equivalence labelled as theory")
- Reproduced at 390, 768 and 1440 against the current build. The label "Equivalence (theory)" is present in the overshot state, and the case-insensitive check passes at all three viewports.
- Classification: **test-side defect**. The earlier failure matched the label case-sensitively against `innerText`, which uppercases CSS-transformed text. No product change was made.

## 6. Sources and parameter status
- C1V1 = C2V2: supported by secondary sources only (LibreTexts 11.4; a calculator page citing Zumdahl and Chang & Goldsby). Primary textbook and OpenStax pages were not accessible. **SOURCE VERIFICATION REQUIRED.**
- Indicator transition 8.3–10.0 (phenolphthalein): cited (UCalgary, ChemPRIME, LibreTexts). pKa 9.3 is an educational value.
- Equivalence at pH 7.00 at 25 °C: stated assumption. Temperature dependence of pKw: **SOURCE VERIFICATION REQUIRED**.
- Volumetric tolerance: vendor and standards pages conflict (ISO 1042 0.15 mL vs ASTM E288 0.12 mL, 250 mL Class A). Not used. **SOURCE VERIFICATION REQUIRED.**
- ±1 % tolerance and 0.01 mL titration control resolution (real drop about 0.05 mL): NON_IP_EDUCATIONAL simulation choices.
- `ref-ip-2026` (IP_OFFICIAL with the IPC page unverified): **OPEN**, see `docs/audits/2026-12-20-scientific-accuracy-audit.md`.

## 7. Limitations and open items
- No assessment of the real titration or dilution practical in a laboratory.
- Active bench evidence is not kept across reloads (by design, see section 1).
- Responsive header overflow at 768 px (shared component) is open and reported separately.
- PK wording items and the reference-status item in the earlier audit remain open.
