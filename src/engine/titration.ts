/**
 * TITRATION SIMULATION MODEL
 * --------------------------
 * Pure, UI-free chemistry. Nothing here renders anything — it only derives
 * the physical state of the experiment from the simulation state.
 *
 * Scope: a 1:1 strong acid / strong base titration only. Weak acids, weak
 * bases, buffers and polyprotic systems are NOT modelled.
 *
 * Assumptions (stated, not hidden):
 *  - Temperature 25 °C, so Kw = 1.0 × 10⁻¹⁴ mol²/L² (a standard textbook value).
 *  - Ideal solution: activities equal concentrations (a simplification).
 *  - Volumes are additive.
 *  - Concentrations, aliquot volume and the indicator pKa / transition range
 *    are educational simulation parameters, not official values.
 *
 * Chemistry: the pH is computed from the charge balance
 *   [H⁺] − [OH⁻] = (n_acid − n_base) / V_total,   [H⁺][OH⁻] = Kw
 * which is exact for strong acid/strong base and needs no special case at
 * equivalence (pH 7.00 falls out of the same equation).
 *
 * The indicator colour follows the calculated pH through the Henderson–
 * Hasselbalch relation for the indicator, not through delivered-volume
 * thresholds.
 */
import type { SimulationState } from "./simulation";
import type { TitrationModel } from "./types";

/** Kw at 25 °C (standard textbook value, stated assumption). */
export const KW_25C = 1e-14;

/** Burette / stopcock control resolution, mL. Every delivered volume is
 *  quantised to this step so the intended endpoint is reachable. */
export const CONTROL_RESOLUTION_ML = 0.01;

/** pH of the stoichiometric point for a strong acid / strong base at 25 °C. */
export const EQUIVALENCE_PH_25C = 7;

/** Educational tolerance on the calculated concentration (relative).
 *  NON_IP_EDUCATIONAL — this is NOT a pharmacopoeial limit. */
export const EDUCATIONAL_TOLERANCE = 0.01;

/** Relative tolerance for checking the arithmetic against the readings.
 *  Covers rounding to 4 significant figures. */
export const MATHS_TOLERANCE = 1e-3;

export type TitrationPhase = "empty" | "acidic" | "endpoint" | "overshot";

export interface TitrationView {
  /** mL of liquid currently in the flask. */
  flaskVolume: number;
  /** mL remaining in the burette. */
  buretteRemaining: number;
  /** mL delivered so far (quantised to the control resolution). */
  delivered: number;
  /** Burette scale reading at the meniscus, mL. */
  buretteReading: number;
  /** moles titrant / moles analyte. */
  fraction: number;
  /** Stoichiometric equivalence volume, mL (theory, pH 7.00). */
  endpointVolume: number;
  /** First control step at which the indicator enters its transition range, mL.
   *  Null when no reachable step lies in or above the range. */
  indicatorEndpointVolume: number | null;
  /** mol of analyte originally in the flask. */
  molesAnalyte: number;
  /** mol of titrant delivered so far. */
  molesTitrant: number;
  /** Which reagent is in excess. */
  excess: "analyte" | "titrant" | "none";
  /** Calculated pH from the charge balance; null before the aliquot is added. */
  pH: number | null;
  /** Fraction of indicator in its basic (pink) form, from the calculated pH. */
  basicFraction: number;
  /** Liquid colour of the flask contents. */
  colour: string;
  phase: TitrationPhase;
  /** True while the calculated pH is inside the indicator transition range. */
  atEndpoint: boolean;
  /** True once the indicator endpoint has been reached or passed. */
  finished: boolean;
  /** mL of titrant used, once both readings are taken. */
  volumeUsed: number | null;
}

/** Flag/value keys used by the titration steps. */
export const TITRATION_KEYS = {
  buretteFilled: "titration-burette-filled",
  aliquotAdded: "titration-aliquot-added",
  indicatorAdded: "titration-indicator-added",
  initialRead: "titration-initial-read",
  finalRead: "titration-final-read",
  delivered: "titration-delivered",
} as const;

function alphaToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Colourless liquid with a faint glass tint. */
const CLEAR = "rgba(228, 236, 238, 0.45)";

/** Round to the control resolution, then to 2 dp to remove float noise. */
export function quantiseVolume(volume: number): number {
  return Number((Math.round(volume / CONTROL_RESOLUTION_ML) * CONTROL_RESOLUTION_ML).toFixed(2));
}

/**
 * pH of a strong acid / strong base mixture from the net excess concentration
 * C = (n_acid − n_base) / V_total in mol/L (positive = acid in excess).
 * Solves [H⁺] − [OH⁻] = C with [H⁺][OH⁻] = Kw, in a numerically stable form.
 */
export function pHFromExcess(netConcentration: number): number {
  const C = netConcentration;
  const root = Math.sqrt(C * C + 4 * KW_25C);
  const h = C >= 0 ? (C + root) / 2 : KW_25C / ((-C + root) / 2);
  return -Math.log10(h);
}

/** Fraction of indicator in the basic (pink) form at a given pH.
 *  Henderson–Hasselbalch: [In⁻]/[HIn] = 10^(pH − pKa). */
export function indicatorBasicFraction(pH: number, pKa: number): number {
  return 1 / (1 + Math.pow(10, pKa - pH));
}

/** Moles of acid and base at a delivered volume, plus total volume in litres. */
function reagentState(model: TitrationModel, delivered: number) {
  const molesAnalyte = (model.aliquotVolume * model.analyte.concentration) / 1000;
  const molesTitrant = (delivered * model.titrant.concentration) / 1000;
  const totalL = (model.flaskStartVolume + model.aliquotVolume + delivered) / 1000;
  return { molesAnalyte, molesTitrant, totalL };
}

/** pH after `delivered` mL of titrant has been added to the aliquot. */
export function pHAtVolume(model: TitrationModel, delivered: number): number {
  const { molesAnalyte, molesTitrant, totalL } = reagentState(model, delivered);
  if (totalL <= 0) return EQUIVALENCE_PH_25C;
  return pHFromExcess((molesAnalyte - molesTitrant) / totalL);
}

/** Stoichiometric equivalence volume, mL: n_base = n_acid. */
export function equivalenceVolume(model: TitrationModel): number {
  const molesAnalyte = (model.aliquotVolume * model.analyte.concentration) / 1000;
  return model.titrant.concentration > 0
    ? (molesAnalyte * 1000) / model.titrant.concentration
    : 0;
}

const endpointCache = new Map<string, number | null>();

/**
 * First reachable control step at which the calculated pH reaches the lower
 * limit of the indicator transition range. Searched on the real control grid,
 * so the answer is the volume a student can actually set.
 */
export function indicatorEndpointVolume(model: TitrationModel): number | null {
  const low = model.indicator.transitionLow;
  const key = [
    model.aliquotVolume,
    model.analyte.concentration,
    model.titrant.concentration,
    model.flaskStartVolume,
    low,
    model.buretteCapacity,
  ].join("|");
  if (endpointCache.has(key)) return endpointCache.get(key) ?? null;

  let found: number | null = null;
  const steps = Math.round(model.buretteCapacity / CONTROL_RESOLUTION_ML);
  for (let k = 0; k <= steps; k++) {
    const v = quantiseVolume(k * CONTROL_RESOLUTION_ML);
    if (pHAtVolume(model, v) >= low) {
      found = v;
      break;
    }
  }
  endpointCache.set(key, found);
  return found;
}

/** Phase from the calculated pH and the indicator's transition range. */
export function phaseForPH(
  pH: number,
  indicator: Pick<TitrationModel["indicator"], "transitionLow" | "transitionHigh">
): TitrationPhase {
  if (pH < indicator.transitionLow) return "acidic";
  if (pH <= indicator.transitionHigh) return "endpoint";
  return "overshot";
}

/** Initial burette reading recorded in the observations, mL (0 if absent). */
function recordedInitial(state: SimulationState): number {
  const record = state.observations.find((o) => o.id === OBS.initial);
  return typeof record?.value === "number" ? record.value : 0;
}

/**
 * Derive the full visual + chemical state of the titration.
 * Everything is computed, never stored — so it can never drift out of sync.
 */
export function deriveTitration(
  model: TitrationModel,
  state: SimulationState
): TitrationView {
  const delivered = quantiseVolume(state.values[TITRATION_KEYS.delivered] ?? 0);
  const aliquotAdded = state.flags[TITRATION_KEYS.aliquotAdded] ?? false;
  const indicatorAdded = state.flags[TITRATION_KEYS.indicatorAdded] ?? false;

  /* Stoichiometry: mol/L × mL / 1000 = mol */
  const { molesAnalyte, molesTitrant, totalL } = reagentState(model, delivered);
  const endpointVolume = equivalenceVolume(model);
  const fraction = molesAnalyte > 0 ? molesTitrant / molesAnalyte : 0;

  const flaskVolume =
    model.flaskStartVolume + (aliquotAdded ? model.aliquotVolume : 0) + delivered;

  let excess: "analyte" | "titrant" | "none" = "none";
  if (molesTitrant < molesAnalyte) excess = "analyte";
  else if (molesTitrant > molesAnalyte) excess = "titrant";

  const pH = aliquotAdded && totalL > 0
    ? pHFromExcess((molesAnalyte - molesTitrant) / totalL)
    : null;

  const buretteRemaining = Math.max(0, model.buretteCapacity - delivered);

  /* Phase and colour come from the calculated chemical state only. */
  let phase: TitrationPhase = "empty";
  let colour = CLEAR;
  let basicFraction = 0;

  if (aliquotAdded && indicatorAdded && pH !== null) {
    phase = phaseForPH(pH, model.indicator);
    basicFraction = indicatorBasicFraction(pH, model.indicator.pKa);
    colour = alphaToRgba(model.indicator.basicColour, 0.9 * basicFraction);
  } else if (aliquotAdded) {
    phase = "acidic";
    colour = CLEAR;
  }

  const atEndpoint = phase === "endpoint";
  const finished = phase === "endpoint" || phase === "overshot";

  const initialRead = state.flags[TITRATION_KEYS.initialRead] ?? false;
  const finalRead = state.flags[TITRATION_KEYS.finalRead] ?? false;
  const volumeUsed = initialRead && finalRead
    ? quantiseVolume(delivered - recordedInitial(state))
    : null;

  return {
    flaskVolume,
    buretteRemaining,
    delivered,
    buretteReading: delivered,
    fraction,
    endpointVolume,
    indicatorEndpointVolume: indicatorEndpointVolume(model),
    molesAnalyte,
    molesTitrant,
    excess,
    pH,
    basicFraction,
    colour,
    phase,
    atEndpoint,
    finished,
    volumeUsed,
  };
}

/* -------------------------------------------------- Interaction handling */

import type { Interaction } from "./types";
import type { SimulationAction } from "./simulation";

const OBS = {
  initial: "obs-initial-reading",
  aliquot: "obs-aliquot",
  final: "obs-final-reading",
  used: "obs-volume-used",
  colour: "obs-colour",
} as const;

const round2 = (n: number) => Number(n.toFixed(2));

/**
 * Translate an interaction into a list of simulation actions. Pure logic —
 * the UI dispatches the result and never decides chemistry itself.
 * An invalid or premature action returns no actions: nothing is recorded.
 */
export function titrationActions(
  interaction: Interaction,
  value: number | undefined,
  state: SimulationState,
  model: TitrationModel
): SimulationAction[] {
  const actions: SimulationAction[] = [];
  const already = state.completedActions.includes(interaction.id);

  /* Selecting apparatus in the PREPARE stage. */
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

  if (interaction.id === "tit-titrate") {
    /* Once the final reading is recorded the titration is locked for this attempt,
       so a recorded endpoint cannot be overshot afterwards. Repeat resets it. */
    const finalRecorded = state.observations.some((o) => o.id === OBS.used && o.value !== null);
    if (finalRecorded) return [];
    /* Reject impossible burette settings outright. */
    if (value === undefined || !Number.isFinite(value)) return [];
    if (value < 0 || value > model.buretteCapacity) return [];

    const delivered = quantiseVolume(value);
    actions.push({ type: "SET_VALUE", key: TITRATION_KEYS.delivered, value: delivered });
    actions.push({
      type: "ADJUST_FILL",
      itemId: "app-burette",
      fill: ((model.buretteCapacity - delivered) / model.buretteCapacity) * 100,
    });

    const preview = deriveTitration(model, {
      ...state,
      values: { ...state.values, [TITRATION_KEYS.delivered]: delivered },
    });

    if (preview.finished) {
      /* The colour observation is written once per run, at the first moment
         the endpoint is reached. Later moves never silently overwrite it. */
      const colourRecord = state.observations.find((o) => o.id === OBS.colour);
      if (!colourRecord || colourRecord.value === null) {
        actions.push({
          type: "RECORD_OBSERVATION",
          record: {
            id: OBS.colour,
            label: "Colour at endpoint",
            value: PHASE_LABEL[preview.phase],
            kind: "qualitative",
            origin: "simulation",
          },
        });
      }

      if (!already) {
        actions.push({
          type: "COMPLETE_ACTION",
          interactionId: interaction.id,
          feedback:
            preview.phase === "overshot"
              ? {
                  kind: "attention",
                  message: "Endpoint passed — the pink is past its transition range",
                }
              : { kind: "success", message: "Endpoint reached" },
        });
      }
    }
    return actions;
  }

  /* Final reading: only valid once the endpoint has been reached, and never
     below the initial reading. Otherwise nothing is recorded. */
  if (interaction.id === "tit-record-final") {
    const view = deriveTitration(model, state);
    if (!view.finished) return [];
    /* Overshoot: the endpoint was passed, so the reading is not a valid
       endpoint and cannot be recorded or credited. The student must repeat. */
    if (view.phase === "overshot") return [];
    const initial = recordedInitial(state);
    if (view.delivered < initial) return [];
    const used = quantiseVolume(view.delivered - initial);
    if (!already) {
      actions.push({
        type: "COMPLETE_ACTION",
        interactionId: interaction.id,
        feedback: { kind: "success", message: "Done" },
      });
    }
    actions.push({ type: "SET_FLAG", key: TITRATION_KEYS.finalRead, value: true });
    actions.push({
      type: "RECORD_OBSERVATION",
      record: {
        id: OBS.final,
        label: "Final burette reading",
        value: round2(view.delivered),
        unit: "mL",
        kind: "quantitative",
        origin: "simulation",
      },
    });
    actions.push({
      type: "RECORD_OBSERVATION",
      record: {
        id: OBS.used,
        label: "Volume of titrant used",
        value: round2(used),
        unit: "mL",
        kind: "quantitative",
        origin: "simulation",
      },
    });
    return actions;
  }

  if (!already) {
    actions.push({
      type: "COMPLETE_ACTION",
      interactionId: interaction.id,
      feedback: { kind: "success", message: "Done" },
    });
  }

  switch (interaction.id) {
    case "tit-fill-burette":
      actions.push({ type: "SET_FLAG", key: TITRATION_KEYS.buretteFilled, value: true });
      actions.push({ type: "ADJUST_FILL", itemId: "app-burette", fill: 100 });
      break;

    case "tit-record-initial": {
      const reading = quantiseVolume(state.values[TITRATION_KEYS.delivered] ?? 0);
      actions.push({ type: "SET_FLAG", key: TITRATION_KEYS.initialRead, value: true });
      actions.push({
        type: "RECORD_OBSERVATION",
        record: {
          id: OBS.initial,
          label: "Initial burette reading",
          value: round2(reading),
          unit: "mL",
          kind: "quantitative",
          origin: "simulation",
        },
      });
      break;
    }

    case "tit-aliquot":
      actions.push({ type: "SET_FLAG", key: TITRATION_KEYS.aliquotAdded, value: true });
      actions.push({
        type: "RECORD_OBSERVATION",
        record: {
          id: OBS.aliquot,
          label: "Volume of acid aliquot",
          value: round2(model.aliquotVolume),
          unit: "mL",
          kind: "quantitative",
          origin: "simulation",
        },
      });
      break;

    case "tit-indicator":
      actions.push({ type: "SET_FLAG", key: TITRATION_KEYS.indicatorAdded, value: true });
      break;

    default:
      break;
  }

  return actions;
}

/** Repeat the titration: empty the burette delivery and clear the readings. */
export function repeatTitrationActions(): SimulationAction[] {
  return [
    { type: "SET_VALUE", key: TITRATION_KEYS.delivered, value: 0 },
    { type: "ADJUST_FILL", itemId: "app-burette", fill: 100 },
    { type: "SET_FLAG", key: TITRATION_KEYS.finalRead, value: false },
    { type: "RECORD_OBSERVATION", record: { id: OBS.final, label: "Final burette reading", value: null, unit: "mL", kind: "quantitative", origin: "pending" } },
    { type: "RECORD_OBSERVATION", record: { id: OBS.used, label: "Volume of titrant used", value: null, unit: "mL", kind: "quantitative", origin: "pending" } },
    { type: "RECORD_OBSERVATION", record: { id: OBS.colour, label: "Colour at endpoint", value: null, kind: "qualitative", origin: "pending" } },
  ];
}

/* ------------------------------------------------------ Calculation check */

export interface TitrationAssessmentInput {
  /** Concentration the student entered, mol/L. */
  studentAnswer: number | null;
  /** Volume of titrant used from the recorded readings, mL. */
  volumeUsed: number | null;
  /** Aliquot volume from the recorded observation, mL. */
  aliquotVolume: number | null;
  /** Base concentration used in the calculation, mol/L. */
  titrantConcentration: number;
  /** Simulation reference concentration of the acid, mol/L. */
  referenceConcentration: number;
}

export type TitrationAssessmentCode =
  | "incomplete"
  | "invalid-input"
  | "correct"
  | "calculation-error"
  | "measurement-error"
  | "calculation-and-measurement-error";

export interface TitrationAssessment {
  code: TitrationAssessmentCode;
  /** c = M(base) × V(base) ÷ V(acid) from the student's own readings. */
  expectedFromReadings: number | null;
  /** Relative error of the readings-based value against the reference. */
  relativeMeasurementError: number | null;
}

/**
 * Separate arithmetic errors from measurement errors:
 *  - calculation-error: the entered answer does not follow from the readings
 *    the student recorded.
 *  - measurement-error: the readings, used correctly, give a value outside
 *    the educational tolerance of the simulation reference.
 */
export function assessTitrationCalculation(
  input: TitrationAssessmentInput
): TitrationAssessment {
  const { studentAnswer, volumeUsed, aliquotVolume, titrantConcentration, referenceConcentration } = input;
  if (studentAnswer === null || volumeUsed === null || aliquotVolume === null) {
    return { code: "incomplete", expectedFromReadings: null, relativeMeasurementError: null };
  }
  const values = [studentAnswer, volumeUsed, aliquotVolume, titrantConcentration, referenceConcentration];
  if (!values.every(Number.isFinite) || aliquotVolume <= 0 || volumeUsed < 0 || studentAnswer < 0 || referenceConcentration <= 0) {
    return { code: "invalid-input", expectedFromReadings: null, relativeMeasurementError: null };
  }

  const expected = (titrantConcentration * volumeUsed) / aliquotVolume;
  const relativeMeasurementError = (expected - referenceConcentration) / referenceConcentration;
  const mathsOk = Math.abs(studentAnswer - expected) <= MATHS_TOLERANCE * Math.abs(expected);
  const measurementOk = Math.abs(relativeMeasurementError) <= EDUCATIONAL_TOLERANCE;

  const code: TitrationAssessmentCode =
    mathsOk && measurementOk
      ? "correct"
      : !mathsOk && measurementOk
        ? "calculation-error"
        : mathsOk && !measurementOk
          ? "measurement-error"
          : "calculation-and-measurement-error";

  return { code, expectedFromReadings: expected, relativeMeasurementError };
}

/* ------------------------------------------------------------ Titration curve */

export interface TitrationPoint {
  /** mL of titrant delivered. */
  volume: number;
  /** pH at that volume. */
  pH: number;
}

/** The full theoretical curve, sampled so it can be drawn smoothly.
 *  Uses the same pH function as the simulation, so they always agree. */
export function titrationCurve(
  model: TitrationModel,
  maxVolume: number,
  samples = 160
): TitrationPoint[] {
  const points: TitrationPoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const volume = (maxVolume * i) / samples;
    points.push({ volume, pH: pHAtVolume(model, volume) });
  }
  return points;
}

/** Human labels for each phase — used for text as well as visuals. */
export const PHASE_LABEL: Record<TitrationPhase, string> = {
  empty: "Flask empty",
  acidic: "Colourless — below transition range",
  endpoint: "Transition range — endpoint",
  overshot: "Above transition range — endpoint passed",
};
