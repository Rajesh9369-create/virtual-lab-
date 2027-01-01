/**
 * PHARMACOLOGY — dose–response (Emax) model
 * -----------------------------------------
 * Pure, UI-free pharmacology.
 *
 * The relationships here are standard textbook pharmacology:
 *
 *   E = Emax · C^h / (EC50^h + C^h)          (Hill / Emax equation)
 *   EC50' = EC50 · (1 + [B]/Kb)              (competitive antagonist, Gaddum)
 *
 * Parameter RANGES are educational simulation ranges and carry no clinical
 * meaning. The receptor visual is a conceptual representation of occupancy,
 * not a molecular structure.
 */
import type { NumericRange } from "./types";

export interface DoseResponseParams {
  /** Concentration, in the same arbitrary units as EC50. */
  concentration: number;
  emax: number;
  ec50: number;
  /** Hill coefficient (slope). */
  hill: number;
  /** Antagonist concentration; 0 means no antagonist present. */
  antagonist: number;
  /** Antagonist dissociation constant. */
  kb: number;
}

export const DR_KEYS = {
  concentration: "dr-concentration",
  emax: "dr-emax",
  ec50: "dr-ec50",
  hill: "dr-hill",
  antagonist: "dr-antagonist",
} as const;

/** Apparent EC50 after a competitive antagonist shift. */
export function apparentEc50(p: DoseResponseParams): number {
  return p.kb > 0 ? p.ec50 * (1 + p.antagonist / p.kb) : p.ec50;
}

/** Effect from the Emax (Hill) equation. */
export function effect(p: DoseResponseParams): number {
  const ec50 = apparentEc50(p);
  if (ec50 <= 0) return p.emax;
  const num = Math.pow(p.concentration, p.hill);
  const den = Math.pow(ec50, p.hill) + num;
  return den > 0 ? p.emax * (num / den) : 0;
}

/** Fractional receptor occupancy — conceptual, same functional form. */
export function occupancy(p: DoseResponseParams): number {
  const ec50 = apparentEc50(p);
  if (ec50 <= 0) return 1;
  const num = Math.pow(p.concentration, p.hill);
  const den = Math.pow(ec50, p.hill) + num;
  return den > 0 ? num / den : 0;
}

export interface DoseResponsePoint {
  /** Log10 of concentration, for plotting on a log axis. */
  logC: number;
  concentration: number;
  effect: number;
}

/** The full curve over a log concentration range. */
export function doseResponseCurve(
  p: DoseResponseParams,
  logMin: number,
  logMax: number,
  samples = 140
): DoseResponsePoint[] {
  const points: DoseResponsePoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const logC = logMin + ((logMax - logMin) * i) / samples;
    const concentration = Math.pow(10, logC);
    points.push({
      logC,
      concentration,
      effect: effect({ ...p, concentration }),
    });
  }
  return points;
}

/** How many of a fixed number of receptor slots are occupied. */
export function occupiedReceptors(
  p: DoseResponseParams,
  total: number
): number {
  return Math.round(occupancy(p) * total);
}

/** Educational parameter ranges exposed to the learner. */
export const DR_RANGES = {
  concentration: {
    min: -3,
    max: 3,
    step: 0.05,
    initial: 0,
    unit: "log units",
    label: "Concentration (log)",
  } as NumericRange,
  emax: {
    min: 20,
    max: 100,
    step: 1,
    initial: 100,
    unit: "%",
    label: "Maximum effect (Emax)",
  } as NumericRange,
  ec50: {
    min: 0.01,
    max: 10,
    step: 0.01,
    initial: 1,
    unit: "units",
    label: "EC50",
  } as NumericRange,
  hill: {
    min: 0.5,
    max: 3,
    step: 0.1,
    initial: 1,
    unit: "",
    label: "Hill coefficient",
  } as NumericRange,
  antagonist: {
    min: 0,
    max: 10,
    step: 0.1,
    initial: 0,
    unit: "units",
    label: "Antagonist concentration",
  } as NumericRange,
};

/* ------------------------------------------------------------------ *
 * Single source of truth for the simulated state.
 * The lab display, the Record action and the calculation all read the
 * same snapshot, so a recorded observation always describes the state
 * the learner actually saw.
 * ------------------------------------------------------------------ */

/**
 * Antagonist dissociation constant used by the simulation. It is an
 * illustrative, unsourced value (NON_IP_EDUCATIONAL) and is not learner-
 * adjustable, so the graph and the calculation always use the same value.
 */
export const DR_KB = 1;

/** Observation ids written by Record Response. */
export const DR_OBSERVATION_IDS = {
  concentration: "obs-dr-concentration",
  ec50: "obs-dr-ec50",
  hill: "obs-dr-hill",
  emax: "obs-dr-emax",
  antagonist: "obs-dr-antagonist",
  response: "obs-dr-response",
  occupancy: "obs-dr-occupancy",
} as const;

/** Parameters from the learner's slider values. Concentration is log10 on the slider. */
export function doseResponseParamsFrom(
  values: Record<string, number | undefined>
): DoseResponseParams {
  const logC = values[DR_KEYS.concentration] ?? DR_RANGES.concentration.initial;
  return {
    concentration: Math.pow(10, logC),
    emax: values[DR_KEYS.emax] ?? DR_RANGES.emax.initial,
    ec50: values[DR_KEYS.ec50] ?? DR_RANGES.ec50.initial,
    hill: values[DR_KEYS.hill] ?? DR_RANGES.hill.initial,
    antagonist: values[DR_KEYS.antagonist] ?? DR_RANGES.antagonist.initial,
    kb: DR_KB,
  };
}

/** True only when every parameter is finite and inside the model's domain. */
export function isValidDoseResponse(p: DoseResponseParams): boolean {
  const finite = [p.concentration, p.emax, p.ec50, p.hill, p.antagonist, p.kb].every(
    Number.isFinite
  );
  return (
    finite &&
    p.concentration >= 0 &&
    p.emax >= 0 &&
    p.ec50 > 0 &&
    p.hill > 0 &&
    p.antagonist >= 0 &&
    p.kb > 0
  );
}

/** Round to a number of significant figures, matching the calculation layer. */
export function toSigFigs(n: number, figures: number): number {
  return Number(n.toPrecision(figures));
}

export interface DoseResponseRecord {
  id: string;
  label: string;
  value: number;
  unit: string;
}

/**
 * The observations written by Record Response, all taken from one snapshot.
 * Returns null when the state is not a valid model state, so nothing is
 * recorded from an invalid or empty reading.
 */
export function recordDoseResponse(
  values: Record<string, number | undefined>
): DoseResponseRecord[] | null {
  const p = doseResponseParamsFrom(values);
  if (!isValidDoseResponse(p)) return null;
  const response = effect(p);
  const occ = occupancy(p);
  if (!Number.isFinite(response) || !Number.isFinite(occ)) return null;
  return [
    { id: DR_OBSERVATION_IDS.concentration, label: "Concentration", value: p.concentration, unit: "units" },
    { id: DR_OBSERVATION_IDS.ec50, label: "EC50 (base)", value: p.ec50, unit: "units" },
    { id: DR_OBSERVATION_IDS.hill, label: "Hill coefficient", value: p.hill, unit: "" },
    { id: DR_OBSERVATION_IDS.emax, label: "Emax", value: p.emax, unit: "%" },
    { id: DR_OBSERVATION_IDS.antagonist, label: "Antagonist concentration", value: p.antagonist, unit: "units" },
    { id: DR_OBSERVATION_IDS.response, label: "Response", value: toSigFigs(response, 4), unit: "%" },
    { id: DR_OBSERVATION_IDS.occupancy, label: "Receptor occupancy", value: toSigFigs(occ * 100, 4), unit: "%" },
  ];
}

/**
 * True when a recording exists and the live parameters no longer match it.
 * The recording itself is never changed by this check.
 */
export function doseResponseIsStale(
  values: Record<string, number | undefined>,
  recorded: Record<string, unknown>
): boolean {
  if (recorded[DR_OBSERVATION_IDS.response] == null) return false;
  const p = doseResponseParamsFrom(values);
  const pairs: [string, number][] = [
    [DR_OBSERVATION_IDS.concentration, p.concentration],
    [DR_OBSERVATION_IDS.ec50, p.ec50],
    [DR_OBSERVATION_IDS.hill, p.hill],
    [DR_OBSERVATION_IDS.emax, p.emax],
    [DR_OBSERVATION_IDS.antagonist, p.antagonist],
  ];
  return pairs.some(([id, live]) => recorded[id] !== live);
}
