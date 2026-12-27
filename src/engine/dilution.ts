/**
 * SOLUTION PREPARATION BY DILUTION
 * --------------------------------
 * Pure, UI-free model. The governing relation is the conservation of solute on
 * dilution, C1V1 = C2V2: the amount transferred from the stock equals the amount
 * in the final solution. Sources: see src/data/references.ts and
 * audit-report/dilution-scientific-review.md.
 *
 * Simulation simplifications (labelled in the UI):
 *  - Only the flask capacities in `vesselVolumes` exist. A flask is made up to its
 *    own mark, so the final volume is always one of those capacities.
 *  - The pipette delivers 1–50 mL in 0.5 mL steps as represented. A target whose
 *    aliquot falls outside that range cannot be prepared and is not selectable.
 *  - Volumes are additive and mixing is ideal (no contraction).
 *  - The stock bottle capacity is a SIMULATION PARAMETER, not from a source.
 *
 * Tolerances are educational (NON_IP_EDUCATIONAL). They are not pharmacopoeial.
 */
import type { DilutionModel, Interaction } from "./types";
import type { SimulationAction } from "./simulation";

export const DILUTION_KEYS = {
  targetConcentration: "dilution-target-concentration",
  targetVolume: "dilution-target-volume",
  transferred: "dilution-transferred",
  transferredConfirmed: "dilution-transferred-confirmed",
  madeUp: "dilution-made-up",
  flaskReady: "dilution-flask-ready",
} as const;

/** Educational tolerance on concentration and on the measured transfer (NON_IP_EDUCATIONAL). */
export const DILUTION_TOLERANCE = { fraction: 0.01, status: "NON_IP_EDUCATIONAL" } as const;
/** Relative tolerance applied to the maths check, so exact arithmetic is accepted (NON_IP_EDUCATIONAL). */
export const DILUTION_MATHS_TOLERANCE = 1e-3;
/** Largest number of decimal places accepted for a typed aliquot (educational convention, NON_IP_EDUCATIONAL). */
export const DILUTION_PRECISION_DP = 2;

const EPS = 1e-9;

export interface DilutionState {
  targetConcentration: number;
  targetVolume: number;
  /** The stock volume the learner transferred (measured in the simulation), mL. */
  transferred: number | null;
  madeUpToVolume: boolean;
}

export interface DilutionDerived {
  /** mL of stock required for the target, C2V2 / C1. */
  requiredStockVolume: number;
  /** mol of solute actually transferred. */
  soluteTransferred: number | null;
  /** Concentration actually achieved in the final volume. */
  achievedConcentration: number | null;
  /** Percentage deviation from the target. */
  deviationPercent: number | null;
  isCorrect: boolean;
  /** Liquid level in the flask, 0–100 (relative to its own mark). */
  flaskFillPercent: number;
  /** Stock remaining, mL, derived from the simulated transfer. */
  stockRemainingVolume: number;
  /** Liquid level in the stock bottle, 0–100. */
  stockRemainingPercent: number;
}

/* ------------------------------------------------------------ feasibility */

/** Stock aliquot needed for a target, mL. Pure C2·V2 / C1. */
export function requiredAliquot(model: DilutionModel, c2: number, v2: number): number {
  // Rounded to 6 dp to remove binary floating-point noise (e.g. 0.07 × 50).
  return Number(((c2 * v2) / model.stockConcentration).toFixed(6));
}

/** Highest target concentration that the pipette can deliver for this vessel. */
export function maxTargetConcentration(model: DilutionModel, finalVolume: number): number {
  const fromPipette =
    (model.aliquotRange.max * model.stockConcentration) / finalVolume;
  const hi = Math.min(model.targetConcentration.max, fromPipette);
  const step = model.targetConcentration.step;
  // Snap down to the selectable grid, so the maximum is itself selectable.
  return Number((Math.floor((hi + EPS) / step) * step).toFixed(6));
}

/** Snap a concentration to the selectable grid and clamp it to what the vessel allows. */
export function clampTarget(model: DilutionModel, c2: number, finalVolume: number): number {
  const { min, step } = model.targetConcentration;
  const hi = maxTargetConcentration(model, finalVolume);
  const snapped = Math.round((c2 - min) / step) * step + min;
  return Number(Math.min(hi, Math.max(min, snapped)).toFixed(6));
}

/** Snap a final volume to the nearest selectable vessel. */
export function nearestVessel(model: DilutionModel, v2: number): number {
  return model.vesselVolumes.reduce((best, v) =>
    Math.abs(v - v2) < Math.abs(best - v2) ? v : best
  );
}

/** Can this target be prepared with the equipment as represented? */
export function isAchievable(model: DilutionModel, c2: number, v2: number): boolean {
  if (!model.vesselVolumes.some((v) => Math.abs(v - v2) < EPS)) return false;
  const { min, max } = model.targetConcentration;
  if (c2 < min - EPS || c2 > max + EPS) return false;
  const v1 = requiredAliquot(model, c2, v2);
  return v1 >= model.aliquotRange.min - EPS && v1 <= model.aliquotRange.max + EPS;
}

/** Every selectable (vessel, concentration) pair on the grid, with its aliquot. */
export function selectableScenarios(
  model: DilutionModel
): { finalVolume: number; targetConcentration: number; aliquot: number }[] {
  const out: { finalVolume: number; targetConcentration: number; aliquot: number }[] = [];
  const { min, step } = model.targetConcentration;
  for (const v2 of model.vesselVolumes) {
    const hi = maxTargetConcentration(model, v2);
    const count = Math.round((hi - min) / step);
    for (let k = 0; k <= count; k++) {
      const c2 = Number((min + k * step).toFixed(6));
      out.push({ finalVolume: v2, targetConcentration: c2, aliquot: requiredAliquot(model, c2, v2) });
    }
  }
  return out;
}

/* --------------------------------------------------------------- state */

export function dilutionStateFrom(
  model: DilutionModel,
  values: Record<string, number>,
  flags: Record<string, boolean>
): DilutionState {
  const v2 = nearestVessel(
    model,
    values[DILUTION_KEYS.targetVolume] ?? model.targetVolume.initial
  );
  const c2 = clampTarget(
    model,
    values[DILUTION_KEYS.targetConcentration] ?? model.targetConcentration.initial,
    v2
  );
  return {
    targetConcentration: c2,
    targetVolume: v2,
    transferred: flags[DILUTION_KEYS.transferredConfirmed]
      ? (values[DILUTION_KEYS.transferred] ?? null)
      : null,
    madeUpToVolume: flags[DILUTION_KEYS.madeUp] ?? false,
  };
}

export function deriveDilution(model: DilutionModel, state: DilutionState): DilutionDerived {
  const { stockConcentration, stockBottleVolume } = model;
  const { targetConcentration, targetVolume, transferred, madeUpToVolume } = state;

  const required = requiredAliquot(model, targetConcentration, targetVolume);

  const soluteTransferred =
    transferred !== null ? stockConcentration * (transferred / 1000) : null;

  const achievedConcentration =
    transferred !== null && madeUpToVolume && targetVolume > 0
      ? (stockConcentration * transferred) / targetVolume
      : null;

  const deviationPercent =
    achievedConcentration !== null && targetConcentration > 0
      ? ((achievedConcentration - targetConcentration) / targetConcentration) * 100
      : null;

  const isCorrect =
    deviationPercent !== null && Math.abs(deviationPercent) <= DILUTION_TOLERANCE.fraction * 100;

  /* Flask: the liquid level is the aliquot, relative to this flask's own mark,
     and reaches the mark only once it is made up. */
  const flaskFillPercent = madeUpToVolume
    ? 100
    : transferred !== null
      ? Math.min(100, (transferred / targetVolume) * 100)
      : 0;

  const drawn = transferred ?? 0;
  const stockRemainingVolume = Math.max(0, stockBottleVolume - drawn);
  const stockRemainingPercent = (stockRemainingVolume / stockBottleVolume) * 100;

  return {
    requiredStockVolume: required,
    soluteTransferred,
    achievedConcentration,
    deviationPercent,
    isCorrect,
    flaskFillPercent,
    stockRemainingVolume,
    stockRemainingPercent,
  };
}

/* -------------------------------------------------------- assessment */

export type DilutionMathsResult =
  | "NOT_ENTERED"
  | "INVALID_UNITS_OR_PRECISION"
  | "CORRECT"
  | "ARITHMETIC_ERROR"
  | "CONCEPTUAL_ERROR";

export type DilutionMeasurementResult =
  | "NOT_TRANSFERRED"
  | "NOT_MADE_UP"
  | "CORRECT"
  | "MEASUREMENT_ERROR";

export interface DilutionAssessment {
  reference: { aliquot: number; targetConcentration: number; finalVolume: number; stockConcentration: number };
  /** The learner's typed aliquot, parsed. Null when missing or invalid. */
  studentAliquot: number | null;
  maths: DilutionMathsResult;
  mathsMessage: string;
  measurement: DilutionMeasurementResult;
  measurementMessage: string;
  /** True only when the typed answer AND the simulated preparation are both validated. */
  creditable: boolean;
  tolerance: typeof DILUTION_TOLERANCE;
}

/** Strict parse: finite, positive, and at most DILUTION_PRECISION_DP decimal places. */
export function parseAliquotAnswer(raw: string): { value: number | null; error: string | null } {
  const text = raw.trim();
  if (text === "") return { value: null, error: null };
  if (!/^\d+(\.\d+)?$/.test(text)) {
    return { value: null, error: "Enter a positive number of millilitres, for example 5.5." };
  }
  const decimals = text.includes(".") ? text.split(".")[1].length : 0;
  if (decimals > DILUTION_PRECISION_DP) {
    return {
      value: null,
      error: `Give the aliquot to at most ${DILUTION_PRECISION_DP} decimal places.`,
    };
  }
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0) return { value: null, error: "The aliquot must be greater than zero." };
  return { value: n, error: null };
}

/**
 * Assess the learner's typed aliquot against an INDEPENDENT reference derived from
 * the target only (C2·V2 / C1). The automatic working and the simulated transfer are
 * never used as the typed answer. Maths and measurement are separate checks.
 */
export function assessDilution(
  model: DilutionModel,
  target: { targetConcentration: number; finalVolume: number },
  studentRaw: string,
  derived: { transferred: number | null; madeUp: boolean; achievedConcentration: number | null }
): DilutionAssessment {
  const reference = requiredAliquot(model, target.targetConcentration, target.finalVolume);
  const parsed = parseAliquotAnswer(studentRaw);
  const refObj = {
    aliquot: reference,
    targetConcentration: target.targetConcentration,
    finalVolume: target.finalVolume,
    stockConcentration: model.stockConcentration,
  };

  let maths: DilutionMathsResult;
  let mathsMessage: string;
  if (parsed.error) {
    maths = "INVALID_UNITS_OR_PRECISION";
    mathsMessage = parsed.error;
  } else if (parsed.value === null) {
    maths = "NOT_ENTERED";
    mathsMessage = "Enter your calculated aliquot to be assessed.";
  } else {
    const s = parsed.value;
    const diluent = target.finalVolume - reference;
    if (Math.abs(s - reference) <= DILUTION_MATHS_TOLERANCE * reference + EPS) {
      maths = "CORRECT";
      mathsMessage = `Correct: V₁ = ${target.targetConcentration} × ${target.finalVolume} ÷ ${model.stockConcentration} = ${reference.toFixed(2)} mL.`;
    } else if (Math.abs(s - diluent) <= DILUTION_MATHS_TOLERANCE * diluent + EPS) {
      maths = "CONCEPTUAL_ERROR";
      mathsMessage = "Conceptual error: the stock aliquot V₁ is not the diluent volume V₂ − V₁. Check which volume the formula asks for.";
    } else {
      maths = "ARITHMETIC_ERROR";
      mathsMessage = `Arithmetic error: ${s} mL is ${s > reference ? "higher" : "lower"} than the formula gives. Recheck C₂ × V₂ ÷ C₁.`;
    }
  }

  let measurement: DilutionMeasurementResult;
  let measurementMessage: string;
  if (derived.transferred === null) {
    measurement = "NOT_TRANSFERRED";
    measurementMessage = "Transfer the aliquot to assess the preparation.";
  } else if (!derived.madeUp || derived.achievedConcentration === null) {
    measurement = "NOT_MADE_UP";
    measurementMessage = "Make up to the mark to assess the preparation.";
  } else {
    const transferOk =
      Math.abs(derived.transferred - reference) <= DILUTION_TOLERANCE.fraction * reference + EPS;
    const concOk =
      Math.abs(derived.achievedConcentration - target.targetConcentration) <=
      DILUTION_TOLERANCE.fraction * target.targetConcentration + EPS;
    if (transferOk && concOk) {
      measurement = "CORRECT";
      measurementMessage = `Measured transfer ${derived.transferred.toFixed(2)} mL is within the educational tolerance.`;
    } else {
      measurement = "MEASUREMENT_ERROR";
      measurementMessage = `Measurement error: ${derived.transferred.toFixed(2)} mL was transferred and the achieved concentration is ${derived.achievedConcentration.toFixed(4)} mol/L, outside the educational tolerance. Check the transfer.`;
    }
  }

  return {
    reference: refObj,
    studentAliquot: parsed.value,
    maths,
    mathsMessage,
    measurement,
    measurementMessage,
    creditable: maths === "CORRECT" && measurement === "CORRECT",
    tolerance: DILUTION_TOLERANCE,
  };
}

/* ---------------------------------------------------------- actions */

const round3 = (n: number) => Number(n.toFixed(3));

export interface DilutionRuntimeState {
  values: Record<string, number>;
  flags: Record<string, boolean>;
  completedActions: string[];
  fillLevels: Record<string, number>;
}

/**
 * Translate a dilution interaction into simulation actions. Every rule that
 * prevents an impossible physical state, or silent overwriting of a recorded
 * reading, is enforced here, not only in the UI.
 */
export function dilutionActions(
  interaction: Interaction,
  value: number | undefined,
  state: DilutionRuntimeState,
  model: DilutionModel
): SimulationAction[] {
  const actions: SimulationAction[] = [];
  const done = (id: string) => state.completedActions.includes(id);
  const already = done(interaction.id);
  const dstate = dilutionStateFrom(model, state.values, state.flags);
  const derived = deriveDilution(model, dstate);
  const targetLocked = done("dil-confirm-target");
  const aliquotLocked = state.flags[DILUTION_KEYS.transferredConfirmed] === true;

  const record = (id: string, label: string, v: number, unit: string) => {
    actions.push({
      type: "RECORD_OBSERVATION",
      record: { id, label, value: v, unit, kind: "quantitative", origin: "simulation" },
    });
  };

  if (interaction.type === "select") {
    actions.push({ type: "SELECT_OBJECT", id: interaction.targetId });
    if (!already) {
      actions.push({
        type: "COMPLETE_ACTION",
        interactionId: interaction.id,
        feedback: { kind: "success", message: "Selected" },
      });
    }
    return actions;
  }

  /* Target sliders. Locked once the target is confirmed, so a recorded target
     cannot be silently combined with a different vessel or concentration. */
  if (interaction.id === "dilution-param") {
    if (value === undefined || targetLocked) return actions;
    if (interaction.targetId === DILUTION_KEYS.targetVolume) {
      const v2 = nearestVessel(model, value);
      const c2 = clampTarget(model, dstate.targetConcentration, v2);
      actions.push({ type: "SET_VALUE", key: DILUTION_KEYS.targetVolume, value: v2 });
      actions.push({ type: "SET_VALUE", key: DILUTION_KEYS.targetConcentration, value: c2 });
    } else if (interaction.targetId === DILUTION_KEYS.targetConcentration) {
      const c2 = clampTarget(model, value, dstate.targetVolume);
      actions.push({ type: "SET_VALUE", key: DILUTION_KEYS.targetConcentration, value: c2 });
    }
    return actions;
  }

  /* The aliquot slider sets the transferred volume, clamped to the pipette range.
     It is locked once the transfer is confirmed. */
  if (interaction.id === "dil-set-aliquot") {
    if (value === undefined || aliquotLocked) return actions;
    const { min, max } = model.aliquotRange;
    const clamped = Math.min(max, Math.max(min, value));
    actions.push({ type: "SET_VALUE", key: DILUTION_KEYS.transferred, value: clamped });
    if (!already) {
      actions.push({
        type: "COMPLETE_ACTION",
        interactionId: interaction.id,
        feedback: { kind: "success", message: "Aliquot set" },
      });
    }
    return actions;
  }

  /* Every press step may complete once, and may not overwrite a recorded reading. */
  if (already) return actions;

  switch (interaction.id) {
    case "dil-confirm-target": {
      actions.push({ type: "COMPLETE_ACTION", interactionId: interaction.id, feedback: { kind: "success", message: "Target confirmed" } });
      record("obs-dil-target", "Target concentration", round3(dstate.targetConcentration), "mol/L");
      record("obs-dil-volume", "Final volume", round3(dstate.targetVolume), "mL");
      return actions;
    }

    case "dil-transfer": {
      const transferred = state.values[DILUTION_KEYS.transferred];
      if (transferred === undefined || !done("dil-set-aliquot")) return actions;
      /* Physically impossible: more than the vessel holds or the bottle contains. */
      if (transferred > dstate.targetVolume || transferred > model.stockBottleVolume) return actions;
      actions.push({ type: "COMPLETE_ACTION", interactionId: interaction.id, feedback: { kind: "success", message: "Transferred" } });
      actions.push({ type: "SET_FLAG", key: DILUTION_KEYS.transferredConfirmed, value: true });
      record("obs-dil-aliquot", "Stock aliquot transferred", round3(transferred), "mL");
      actions.push({
        type: "ADJUST_FILL",
        itemId: "app-flask",
        fill: Math.min(100, (transferred / dstate.targetVolume) * 100),
      });
      actions.push({
        type: "ADJUST_FILL",
        itemId: "app-stock",
        fill: Math.max(0, ((model.stockBottleVolume - transferred) / model.stockBottleVolume) * 100),
      });
      return actions;
    }

    case "dil-make-up": {
      if (!done("dil-transfer")) return actions;
      actions.push({ type: "COMPLETE_ACTION", interactionId: interaction.id, feedback: { kind: "success", message: "Made up to the mark" } });
      actions.push({ type: "SET_FLAG", key: DILUTION_KEYS.madeUp, value: true });
      actions.push({ type: "ADJUST_FILL", itemId: "app-flask", fill: 100 });
      return actions;
    }

    case "dil-record": {
      if (!done("dil-make-up") || derived.achievedConcentration === null) return actions;
      actions.push({ type: "COMPLETE_ACTION", interactionId: interaction.id, feedback: { kind: "success", message: "Recorded" } });
      record("obs-dil-achieved", "Concentration achieved", round3(derived.achievedConcentration), "mol/L");
      return actions;
    }

    default:
      actions.push({ type: "COMPLETE_ACTION", interactionId: interaction.id, feedback: { kind: "success", message: "Done" } });
      return actions;
  }
}
