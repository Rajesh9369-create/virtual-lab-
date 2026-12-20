/**
 * PHARMACOKINETICS — one-compartment models with time
 * ---------------------------------------------------
 * Pure, UI-free pharmacokinetics. Standard textbook relations:
 *
 *   IV bolus:        C(t) = (Dose / V) · e^(−ke·t)
 *   Oral (F = 1):    C(t) = (Dose·ka) / (V·(ka − ke)) · (e^(−ke·t) − e^(−ka·t))
 *   t½  = ln 2 / ke
 *   AUC = Dose / (V·ke)                     (0 to infinity, IV and oral)
 *   Tmax (oral) = ln(ka / ke) / (ka − ke)   (limit 1/ke when ka = ke)
 *
 * Assumptions, stated for the learner: a single dose; first-order absorption
 * from a gut compartment into the central compartment (oral); first-order
 * elimination from the central compartment; bioavailability F = 1, i.e. all
 * the dose reaches the circulation. Real drugs may differ, and multiple doses,
 * nonlinear kinetics and other compartments are not modelled. All parameter
 * ranges are educational simulation ranges, not clinical guidance.
 */
import type { NumericRange } from "./types";

export type PkRoute = "IV_BOLUS" | "ORAL";

export interface PKDynamicsParams {
  route: PkRoute;
  dose: number;
  volume: number;
  /** Absorption rate constant — oral only. */
  ka: number;
  /** Elimination rate constant. */
  ke: number;
}

export const PKD_KEYS = {
  dose: "pkd-dose",
  volume: "pkd-volume",
  ka: "pkd-ka",
  ke: "pkd-ke",
} as const;

/** ln 2 / k: the time for a concentration (or amount) to halve. */
export function halfLifeFrom(rate: number): number {
  return rate > 0 ? Math.LN2 / rate : Infinity;
}

/**
 * φ(x) = (e^x − 1) / x, with φ(0) = 1. Evaluated with expm1 so that the
 * oral profile stays accurate when ka and ke are equal or nearly equal.
 */
function phi(x: number): number {
  if (Math.abs(x) < 1e-6) return 1 + x / 2 + (x * x) / 6;
  return Math.expm1(x) / x;
}

/**
 * Concentration at a given time for the selected route.
 *
 * Oral: (e^(−ke·t) − e^(−ka·t)) / (ka − ke) = t · e^(−ka·t) · φ((ka − ke)·t),
 * which is exact for every ka and ke, including ka = ke (limit t·e^(−ka·t)).
 */
export function concentrationAt(p: PKDynamicsParams, t: number): number {
  if (t < 0) return 0;
  if (p.route === "IV_BOLUS") {
    return (p.dose / p.volume) * Math.exp(-p.ke * t);
  }
  const { dose, volume, ka, ke } = p;
  if (ka <= 0 || ke <= 0 || volume <= 0) return 0;
  return (dose / volume) * ka * t * Math.exp(-ka * t) * phi((ka - ke) * t);
}

export interface PKTimePoint {
  t: number;
  c: number;
}

/** The concentration–time profile over a range. */
export function curvePoints(
  p: PKDynamicsParams,
  tMax: number,
  samples = 200
): PKTimePoint[] {
  const points: PKTimePoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = (tMax * i) / samples;
    points.push({ t, c: concentrationAt(p, t) });
  }
  return points;
}

export interface PKDerived {
  cmax: number;
  tmax: number;
  halfLife: number;
  auc: number;
  /** Concentration at the current time. */
  current: number;
  /** Amount remaining at the absorption site, oral only. */
  gutAmount: number;
  /** Amount in the central compartment. */
  centralAmount: number;
  /** Cumulative amount eliminated. */
  eliminatedAmount: number;
}

/** Every derived quantity the interface shows, from first principles. */
export function derivePKDynamics(
  p: PKDynamicsParams,
  t: number
): PKDerived {
  const { dose, volume, ka, ke, route } = p;

  /* Tmax: ln(ka/ke)/(ka−ke) = log1p(d/ke)/d with d = ka − ke. When ka and ke are
     (nearly) equal the limit is 1/ke. Oral only; IV peaks at dosing (t = 0). */
  let tmax = 0;
  if (route === "ORAL" && ka > 0 && ke > 0) {
    const d = ka - ke;
    tmax = Math.abs(d) < 1e-9 * ke ? 1 / ke : Math.log1p(d / ke) / d;
  }
  tmax = Math.max(0, tmax);

  const cmax = concentrationAt(p, tmax);
  const halfLife = halfLifeFrom(ke);
  const auc = volume > 0 && ke > 0 ? dose / (volume * ke) : Infinity;

  const current = concentrationAt(p, t);
  const centralAmount = current * volume;
  const gutAmount =
    route === "ORAL" && ka > 0 ? dose * Math.exp(-ka * t) : 0;
  const eliminatedAmount = Math.max(0, dose - gutAmount - centralAmount);

  return {
    cmax,
    tmax,
    halfLife,
    auc,
    current,
    gutAmount,
    centralAmount,
    eliminatedAmount,
  };
}

export const PKD_RANGES = {
  dose: { min: 50, max: 1000, step: 10, initial: 500, unit: "mg", label: "Dose" },
  volume: { min: 5, max: 100, step: 1, initial: 25, unit: "L", label: "Volume of distribution" },
  ka: { min: 0.1, max: 3, step: 0.05, initial: 1, unit: "1/h", label: "Absorption rate (ka)" },
  ke: { min: 0.02, max: 0.6, step: 0.01, initial: 0.15, unit: "1/h", label: "Elimination rate (ke)" },
} satisfies Record<string, NumericRange>;

/** Total simulated hours. */
export const PKD_TIME_MAX = 48;
