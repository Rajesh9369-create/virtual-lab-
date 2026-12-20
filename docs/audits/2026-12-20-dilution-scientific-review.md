> **Document status (2026-12-20): PARTLY SUPERSEDED.**
> The model described below was changed in `efc1487` and tested in `b2343ca`. Current model: final volume 50, 100 or 250 mL (graduated flasks only); target 0.05–0.50 mol/L in 0.01 steps, capped by the 50 mL pipette; stock 1 mol/L; pipette 1–50 mL in 0.5 mL steps (as represented). Enumeration in TypeScript: 138 grid pairs, 108 selectable, 30 excluded (all at 250 mL), 0 off the 0.5 mL grid.
> Sources: the relation C1V1 = C2V2 is supported by secondary sources only (LibreTexts 11.4; a calculator page citing Zumdahl and Chang & Goldsby). A primary textbook and an OpenStax page were not accessible in this session. **SOURCE VERIFICATION REQUIRED** for a primary citation. Volumetric tolerances conflict between vendor and standards pages (ISO 1042 0.15 mL vs ASTM E288 0.12 mL for 250 mL Class A) and are not used. **SOURCE VERIFICATION REQUIRED.**
> Stock bottle 500 mL and the ±1 % educational tolerance are simulation parameters (NON_IP_EDUCATIONAL), not pharmacopoeial requirements.

# Dilution simulator — scientific review (NON_IP_EDUCATIONAL)

## Sources examined
- LibreTexts Chemistry, "11.4: Solution Dilution (M1V1 = M2V2)", Introductory Chemistry (Petersen), Diablo Valley College. https://chem.libretexts.org/Courses/Diablo_Valley_College/Introductory_Chemistry_(Petersen)/11:_Solutions/11.04:_Solution_Dilution_(M1V1__M2V2). Used for: conservation of moles of solute; V2 is the total final volume, not the diluent added. Section 11.4 as listed by the search result (page text not fetched in full).
- calculate.co.nz, "Dilution Calculator (C1V1 = C2V2)". https://www.calculate.co.nz/dilution-calculator-c1v1-c2v2.php. Secondary. Its sources line cites Zumdahl and Chang & Goldsby; those textbooks were not examined directly. Used only to corroborate the relation and the diluent-volume convention.
- Search results only (not fetched): engicalchub, passpharma and open-exam-prep dilution guides. Secondary; not relied on for parameters.
- Vendor and calibration pages (Eisco, CPLabSafety, CASRAI) quote Class A tolerances (e.g. 250 mL, ±0.12 mL, ASTM E288). Not used: the tolerance has not been checked against the standard. SOURCE VERIFICATION REQUIRED.

## Parameters and their status
| Parameter | Value | Status |
|---|---|---|
| Dilution relation C1V1 = C2V2 | — | Standard; LibreTexts (above) |
| Stock concentration | 1 mol/L | SIMULATION PARAMETER |
| Vessels | 50, 100, 250 mL | SIMULATION CHOICE; standard-series claim SOURCE VERIFICATION REQUIRED |
| Pipette | 1–50 mL, 0.5 mL steps | As represented; not a verified product specification |
| Stock bottle | 500 mL | SIMULATION PARAMETER, not from a source |
| Tolerance on concentration and transfer | ±1 % | NON_IP_EDUCATIONAL (not pharmacopoeial) |
| Maths tolerance | 1e-3 relative | NON_IP_EDUCATIONAL |
| Precision of typed aliquot | ≤ 2 dp | NON_IP_EDUCATIONAL convention |

## Uncertainties
- Volumes are assumed additive and mixing ideal; no contraction is modelled (secondary sources note contraction is negligible for dilute aqueous solutions).
- No official acceptance criteria are asserted. Nothing here is a pharmacopoeial requirement.
