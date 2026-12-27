/**
 * BEER–LAMBERT CALIBRATION — pure engine
 * --------------------------------------
 * Governing relation (LibreTexts, Instrumental Analysis 13.2): A = ε·b·C, a
 * straight Beer's-law plot through the origin with slope ε·b, valid only at low
 * concentration. Calibration by least squares (LibreTexts, Harvey 5.4):
 *   b1 = (n Σxy − Σx Σy) / (n Σx² − (Σx)²),  b0 = (Σy − b1 Σx) / n,
 *   s_r = √( Σ(y − ŷ)² / (n − 2) ).
 * Unknown concentration from the calibration line: C = (A − b0) / b1.
 *
 * EVERY numeric value in BL_SIM is a SIMULATION PARAMETER chosen for the
 * educational model. None is an instrument specification, an acceptance limit
 * or a pharmacopoeial value. Nothing here reads or writes storage.
 */

/* ----------------------------------------------------- Simulation parameters */

export const BL_SIM = {
  /** SIMULATION PARAMETER. Cell path length used by the model, cm. */
  pathLengthCm: 1.0,
  /** SIMULATION PARAMETER. Molar-style absorptivity used by the model, L·mg⁻¹·cm⁻¹. */
  absorptivityLPerMgCm: 0.05,
  /** SIMULATION PARAMETER. Standard concentrations, mg/L. */
  standardsMgPerL: [0, 2, 4, 6, 8, 10] as readonly number[],
  /** SIMULATION PARAMETER. Hidden unknown concentration, mg/L (never shown to the learner). */
  unknownMgPerL: 5.5,
  /** SIMULATION PARAMETER. Background absorbance added to every reading when the instrument was not blanked. */
  unblankedOffsetAbs: 0.03,
  /** SIMULATION PARAMETER. Deterministic reading noise amplitude, absorbance units. */
  noiseAbs: 0.003,
  /** SIMULATION PARAMETER. Seed for the deterministic noise sequence. */
  noiseSeed: 2401,
  /**
   * SIMULATION PARAMETER (illustrative model choice, not taken from any source).
   * Reduces absorbance more at higher ε·b·C to show a departure from linearity.
   * A = εbC − κ(εbC)². No source gives this value. The source attributes high-
   * concentration departures to particle interaction and to stray radiation; this
   * term does not represent either mechanism separately.
   */
  curvatureKappa: 0.15,
  /**
   * SIMULATION PARAMETER. Relative tolerance for the arithmetic check of the
   * learner's own calculation. This is an educational check, not an acceptance limit.
   */
  arithmeticRelTolerance: 0.01,
  /** Decimal places shown on the instrument readout. Display precision, not a specification. */
  readoutDecimals: 3,
} as const;

/** Stable experiment id (saved progress keys on this). */
export const BEER_LAMBERT_EXPERIMENT_ID = "exp-beer-lambert-calibration";

/** Conceptual-check option ids. */
export const BL_CONCEPT_OPTIONS = {
  interaction: "c-interaction",
  alwaysLinear: "c-always-linear",
  pathChange: "c-path-change",
  unitsBlock: "c-units-block",
} as const;

export const BL_CONCEPT_CORRECT = BL_CONCEPT_OPTIONS.interaction;

/* ------------------------------------------------------------- Deterministic noise */

/** mulberry32: small deterministic PRNG, so every run with the same seed reads the same values. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------- Forward model */

/** Ideal Beer-Lambert absorbance with the illustrative high-concentration curvature. */
export function modelAbsorbance(concentrationMgPerL: number): number {
  const x = BL_SIM.absorptivityLPerMgCm * BL_SIM.pathLengthCm * concentrationMgPerL;
  return x - BL_SIM.curvatureKappa * x * x;
}

const round = (v: number, dp: number): number => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};

export interface StandardReading {
  mgPerL: number;
  absorbance: number;
}

export interface ReadingSet {
  standards: StandardReading[];
  unknownAbsorbance: number;
  blanked: boolean;
}

/**
 * Simulated readout for a run. `blanked` = the instrument was zeroed on the blank
 * before reading. When not blanked, the constant background offset is included.
 * Noise is deterministic for the seed.
 */
export function simulateReadings(blanked: boolean): ReadingSet {
  const rand = seededRandom(BL_SIM.noiseSeed);
  const noise = () => (rand() * 2 - 1) * BL_SIM.noiseAbs;
  const offset = blanked ? 0 : BL_SIM.unblankedOffsetAbs;
  const read = (c: number) => round(modelAbsorbance(c) + offset + noise(), BL_SIM.readoutDecimals);
  return {
    standards: BL_SIM.standardsMgPerL.map((c) => ({ mgPerL: c, absorbance: read(c) })),
    unknownAbsorbance: read(BL_SIM.unknownMgPerL),
    blanked,
  };
}

/* ----------------------------------------------------- Least-squares fit */

export interface LineFit {
  slope: number;
  intercept: number;
  /** Standard deviation about the regression line; null when n ≤ 2. */
  sr: number | null;
  n: number;
}

/** Unweighted least-squares straight line (LibreTexts, Harvey 5.4, eqs. 5.4.4–5.4.6). */
export function leastSquaresFit(points: { x: number; y: number }[]): LineFit | null {
  const n = points.length;
  if (n < 2) return null;
  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sxx = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
    sxy += p.x * p.y;
    sxx += p.x * p.x;
  }
  const denom = n * sxx - sx * sx;
  if (denom === 0) return null;
  const slope = (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;
  let ss = 0;
  for (const p of points) {
    const r = p.y - (intercept + slope * p.x);
    ss += r * r;
  }
  const sr = n > 2 ? Math.sqrt(ss / (n - 2)) : null;
  return { slope, intercept, sr, n };
}

/** Unknown concentration from a measured absorbance on the calibration line: C = (A − b0)/b1. */
export function concentrationFromAbsorbance(absorbance: number, fit: LineFit): number | null {
  if (fit.slope === 0 || !Number.isFinite(fit.slope)) return null;
  return (absorbance - fit.intercept) / fit.slope;
}

/* ------------------------------------------------------- Learner record */

/** What the learner recorded, exactly as read. */
export interface LearnerRecord {
  /** Standards as recorded: concentration (known, from the set) and the absorbance the learner read. */
  standards: StandardReading[];
  /** Absorbance the learner read for the unknown. */
  unknownAbsorbance: number | null;
  /** True only if the blank step was completed before the first reading. */
  blankBeforeReading: boolean;
  /** Typed answers, exactly as entered. */
  typedSlope: string;
  typedUnknown: string;
  /** Selected conceptual-check option id, or null. */
  conceptOption: string | null;
}

/* --------------------------------------------------------- Checks */

export type CheckCode =
  | "correct"
  | "incomplete"
  | "invalid-input"
  | "calculation-error"
  | "conceptual-error"
  | "no-blank";

/** Arithmetic: the learner's typed slope and unknown checked against the fit of THEIR OWN recorded readings. */
export function checkArithmetic(record: LearnerRecord): {
  code: CheckCode;
  validated: boolean;
  expectedSlope: number | null;
  expectedUnknown: number | null;
} {
  const fit = leastSquaresFit(record.standards.map((s) => ({ x: s.mgPerL, y: s.absorbance })));
  const expectedSlope = fit ? fit.slope : null;
  const expectedUnknown =
    fit && record.unknownAbsorbance !== null ? concentrationFromAbsorbance(record.unknownAbsorbance, fit) : null;
  const none = { validated: false, expectedSlope, expectedUnknown };

  if (record.typedSlope.trim() === "" || record.typedUnknown.trim() === "") {
    return { code: "incomplete", ...none };
  }
  const s = Number(record.typedSlope);
  const u = Number(record.typedUnknown);
  if (!Number.isFinite(s) || !Number.isFinite(u)) return { code: "invalid-input", ...none };
  if (expectedSlope === null || expectedUnknown === null) return { code: "incomplete", ...none };

  const near = (typed: number, expected: number) =>
    Math.abs(typed - expected) <= BL_SIM.arithmeticRelTolerance * Math.abs(expected);
  const ok = near(s, expectedSlope) && near(u, expectedUnknown);
  return { code: ok ? "correct" : "calculation-error", validated: ok, expectedSlope, expectedUnknown };
}

/**
 * Measurement: separate from arithmetic. A reading taken without blanking carries
 * the instrument's background offset (simulation parameter), so it fails here even
 * when the arithmetic is correct.
 */
export function checkMeasurement(record: LearnerRecord): { code: CheckCode; validated: boolean } {
  const complete = record.standards.length === BL_SIM.standardsMgPerL.length && record.unknownAbsorbance !== null;
  if (!complete) return { code: "incomplete", validated: false };
  if (!record.blankBeforeReading) return { code: "no-blank", validated: false };
  return { code: "correct", validated: true };
}

/** Conceptual: why a high-concentration standard can depart from the straight line. */
export function checkConceptual(optionId: string | null): { code: CheckCode; validated: boolean } {
  if (optionId === null) return { code: "incomplete", validated: false };
  if (optionId === BL_CONCEPT_CORRECT) return { code: "correct", validated: true };
  return { code: "conceptual-error", validated: false };
}

/** Result classification, in priority order. Credit is decided by the gate, not here. */
export type BeerLambertClassification =
  | "validated"
  | "incomplete"
  | "measurement-error"
  | "arithmetic-error"
  | "conceptual-error";

export function classifyBeerLambert(record: LearnerRecord): {
  classification: BeerLambertClassification;
  arithmetic: ReturnType<typeof checkArithmetic>;
  measurement: ReturnType<typeof checkMeasurement>;
  conceptual: ReturnType<typeof checkConceptual>;
} {
  const arithmetic = checkArithmetic(record);
  const measurement = checkMeasurement(record);
  const conceptual = checkConceptual(record.conceptOption);
  let classification: BeerLambertClassification = "validated";
  if (arithmetic.code === "incomplete" || arithmetic.code === "invalid-input" || measurement.code === "incomplete" || conceptual.code === "incomplete") {
    classification = "incomplete";
  } else if (measurement.code === "no-blank") {
    classification = "measurement-error";
  } else if (arithmetic.code === "calculation-error") {
    classification = "arithmetic-error";
  } else if (conceptual.code === "conceptual-error") {
    classification = "conceptual-error";
  }
  return { classification, arithmetic, measurement, conceptual };
}

/* ------------------------------------------------------------ Hints */

export interface BeerLambertHint {
  check: "measurement" | "arithmetic" | "conceptual" | "input";
  message: string;
  /** The formula the learner should apply, where one applies. */
  formula?: string;
}

const SLOPE_FORMULA = "b₁ = Σ(xᵢ − x̄)(yᵢ − ȳ) / Σ(xᵢ − x̄)²";
const UNKNOWN_FORMULA = "x = (A − b₀) / b₁";

function sizeBand(relError: number): string {
  const e = Math.abs(relError);
  if (e <= 0.05) return "slightly";
  if (e <= 0.2) return "noticeably";
  return "a long way";
}

/**
 * Feedback for a wrong entry: which check failed, the formula, and the direction and
 * size of the error. It NEVER prints the correct slope or unknown. Those are only
 * shown once the entries are accepted (the Result shows the learner's own values).
 */
export function beerLambertHints(record: LearnerRecord): BeerLambertHint[] {
  const hints: BeerLambertHint[] = [];
  const m = checkMeasurement(record);
  if (m.code === "no-blank") {
    hints.push({
      check: "measurement",
      message:
        "Measurement: a reading was taken before zeroing on the blank, so the background offset is in your readings. Re-run the procedure with the blank first.",
    });
  }

  const a = checkArithmetic(record);
  if (a.code === "invalid-input") {
    hints.push({ check: "input", message: "Arithmetic: type a number for the slope and the unknown." });
  } else if (a.code === "calculation-error" && a.expectedSlope !== null && a.expectedUnknown !== null) {
    const tol = BL_SIM.arithmeticRelTolerance;
    const s = Number(record.typedSlope);
    const u = Number(record.typedUnknown);
    const relS = (s - a.expectedSlope) / a.expectedSlope;
    const relU = (u - a.expectedUnknown) / a.expectedUnknown;
    const slopeOk = Math.abs(relS) <= tol;
    const unknownOk = Math.abs(relU) <= tol;
    if (!slopeOk) {
      hints.push({
        check: "arithmetic",
        message: `Arithmetic, slope: your slope is ${relS > 0 ? "higher" : "lower"} than the least-squares slope of your readings, ${sizeBand(relS)}.`,
        formula: SLOPE_FORMULA,
      });
    }
    if (!unknownOk) {
      hints.push({
        check: "arithmetic",
        message: `Arithmetic, unknown: your unknown is ${relU > 0 ? "higher" : "lower"} than the calibration line gives, ${sizeBand(relU)}${slopeOk ? "" : " (recheck after correcting the slope)"}. Subtract the intercept b₀ before dividing by the slope.`,
        formula: UNKNOWN_FORMULA,
      });
    }
  }

  const c = checkConceptual(record.conceptOption);
  if (c.code === "conceptual-error") {
    hints.push({
      check: "conceptual",
      message:
        "Conceptual: the chosen explanation does not match the source. Departures at higher concentration are attributed to particle interaction (LibreTexts 13.2); stray radiation is the cause of a negative deviation.",
    });
  }
  return hints;
}
