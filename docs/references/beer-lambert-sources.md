# Beer–Lambert calibration: sources

Only the two pages below were opened. Source 1 was read in full (2 of 2 chunks). Each row says what the opened page supports. Anything not listed is **VERIFICATION_REQUIRED**. No instrument specifications, acceptance limits or pharmacopoeial claims are made.

| # | Source | URL | Opened | Supports | Does not support |
|---|---|---|---|---|---|
| 1 | LibreTexts, Instrumental Analysis, 13.2 Beer's Law | https://chem.libretexts.org/Bookshelves/Analytical_Chemistry/Instrumental_Analysis_(LibreTexts)/13:_Introduction_to_Ultraviolet_Visible_Absorption_Spectrometry/13.02:_Beer's_Law | Yes (chunks 1–2 of 2, read in full) | A = εbC; straight plot through the origin with slope εb; Beer's law is a limiting law valid at low concentration; at higher concentration, particle interaction can change the absorptivity, and refractive index can change. | Any numeric linearity threshold (none stated). Any bandwidth rule (the page cites other works for "one-tenth of natural bandwidth"; not used). The pH/weak-acid chemical deviation (not used). |
| 2 | LibreTexts, Harvey, 5.4 Linear Regression and Calibration Curves | https://chem.libretexts.org/Bookshelves/Analytical_Chemistry/Analytical_Chemistry_2.1_by_David_Harvey/Analytical_Chemistry_2.1_(Harvey)/05:_Standardizing_Analytical_Methods/5.04:_Linear_Regression_and_Calibration_Curves | Yes (chunks 1–2 of 6) | Calibration form ŷ = b0 + b1x (eq. 5.4.2); slope b1 (eq. 5.4.4) and intercept b0 (eq. 5.4.5); standard deviation about the regression s_r = √(Σ(yᵢ−ŷᵢ)²/(n−2)) (eq. 5.4.6); an uncorrected constant error biases the apparent calibration value (Table 5.4.2 discussion). | Any acceptance limit on residuals or r. |

## Used in the engine

- Forward model and simulation parameters: `BL_SIM` in `src/engine/beerLambert.ts`. The path length, standards, unknown, offset, noise and curvature are **simulation parameters**, not instrument specifications. The curvature term is an illustrative model choice that no source gives a value for.
- Fit: source 2, eqs. 5.4.4 and 5.4.5; s_r: eq. 5.4.6.
- Unknown from the line: C = (A − b0)/b1, from the calibration form in source 2.
- Conceptual check: source 1 (particle interaction and refractive index at high concentration; stray radiation gives a negative deviation at higher concentration).
- Viva "viv-bl-unknown": algebra on eq. 5.4.2; the source does not state x = (y − b0)/b1 directly.

## VERIFICATION_REQUIRED

- Any value of molar absorptivity for a real analyte or wavelength.
- Any instrument specification (stray light, bandwidth, photometric accuracy).
- Any acceptance limit for linearity, residuals or recovery.
- Any pharmacopoeial method or monograph.
- The direction of deviation caused by particle interaction at high concentration (source 1 names the cause but does not state a direction). The negative direction is stated only for stray radiation.
- The simulated curvature is an illustrative model. It is not attributed to either mechanism in the source.
