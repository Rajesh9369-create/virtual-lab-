/**
 * BEER–LAMBERT LAB — pure interaction rules
 * ------------------------------------------
 * Maps each bench interaction to simulation actions. Gating (prerequisite steps
 * and animation-busy blocking) is read from the framework definition, so the
 * rules live in one place. Readings come from the engine's simulation model, not
 * from the component. Nothing here reads or writes storage.
 */
import type { ExperimentDefinition } from "./framework/types";
import type { Interaction } from "./types";
import type { SimulationAction, SimulationState } from "./simulation";
import { BL_SIM, simulateReadings, type LearnerRecord } from "./beerLambert";

export const BL_PICK_PREFIX = "int-bl-pick-";
export const BL_BLANK_INTERACTION = "int-bl-blank";
export const BL_READ_PREFIX = "int-bl-read-";
export const BL_UNKNOWN_INTERACTION = "int-bl-read-unknown";

export const BL_FLAG_ZEROED = "bl-zeroed";
/** 1 when the instrument was zeroed before the first reading, 0 otherwise. */
export const BL_VALUE_BLANK_FIRST = "bl-blank-before-read";
export const BL_STANDARD_OBS = (index: number) => `obs-bl-std-${index}`;
export const BL_UNKNOWN_OBS = "obs-bl-unknown";

/** Interactions that belong to each step. The Experiment record uses the same lists. */
export const BL_STEP_INTERACTIONS: Record<string, string[]> = {
  "bl-select": [
    "int-bl-pick-spectrophotometer",
    "int-bl-pick-cuvette",
    "int-bl-pick-standards",
    "int-bl-pick-blank",
    "int-bl-pick-unknown",
  ],
  "bl-blank": ["int-bl-blank"],
  "bl-read-standards": BL_SIM.standardsMgPerL.map((_, i) => `${BL_READ_PREFIX}${i}`),
  "bl-read-unknown": [BL_UNKNOWN_INTERACTION],
};

/** Animation duration for one instrument action, ms. Simulation timing only. */
export const BL_ANIMATION_MS = 900;

function stepForInteraction(id: string): string | null {
  if (id.startsWith(BL_PICK_PREFIX)) return "bl-select";
  if (id === BL_BLANK_INTERACTION) return "bl-blank";
  if (id === BL_UNKNOWN_INTERACTION) return "bl-read-unknown";
  if (id.startsWith(BL_READ_PREFIX)) return "bl-read-standards";
  return null;
}

const stepComplete = (stepId: string, completed: string[]) =>
  (BL_STEP_INTERACTIONS[stepId] ?? []).every((id) => completed.includes(id));

/**
 * Why an interaction cannot run right now, or null when it can. Shown to the
 * learner beside the control. Prerequisites come from the definition.
 */
export function beerLambertBlockReason(
  interaction: Interaction,
  state: SimulationState,
  definition: ExperimentDefinition
): string | null {
  const stepId = stepForInteraction(interaction.id);
  if (!stepId) return null;
  const step = definition.steps.find((s) => s.id === stepId);
  if (!step) return null;
  if (step.gating.blockWhileAnimating && state.running) {
    return "The instrument is still responding. Wait for it to finish.";
  }
  const missing = step.gating.prerequisites.find(
    (p) => !stepComplete(p, state.completedActions)
  );
  if (missing) {
    const prior = definition.steps.find((s) => s.id === missing);
    return `Complete “${prior?.title ?? missing}” first.`;
  }
  return null;
}

/** Simulation actions for one interaction. Empty when the action is blocked. */
export function beerLambertActions(
  interaction: Interaction,
  state: SimulationState,
  definition: ExperimentDefinition
): SimulationAction[] {
  if (beerLambertBlockReason(interaction, state, definition)) return [];
  const feedback = { kind: "success" as const, message: "Recorded" };

  if (interaction.id.startsWith(BL_PICK_PREFIX)) {
    return [
      { type: "SELECT_OBJECT", id: interaction.targetId },
      { type: "COMPLETE_ACTION", interactionId: interaction.id, feedback },
    ];
  }

  if (interaction.id === BL_BLANK_INTERACTION) {
    return [
      { type: "SET_FLAG", key: BL_FLAG_ZEROED, value: true },
      { type: "SELECT_OBJECT", id: interaction.targetId },
      { type: "COMPLETE_ACTION", interactionId: interaction.id, feedback },
      { type: "SET_RUNNING", running: true },
    ];
  }

  const isUnknown = interaction.id === BL_UNKNOWN_INTERACTION;
  const isStandard = !isUnknown && interaction.id.startsWith(BL_READ_PREFIX);
  if (!isUnknown && !isStandard) return [];

  /* The reading is taken with the instrument's CURRENT zero status, so a reading
     taken before blanking carries the background offset. */
  const zeroed = state.flags[BL_FLAG_ZEROED] === true;
  const readings = simulateReadings(zeroed);
  const anyReadingTaken = state.observations.some(
    (o) => o.id.startsWith("obs-bl-") && typeof o.value === "number"
  );

  const actions: SimulationAction[] = [];
  if (!anyReadingTaken) {
    actions.push({ type: "SET_VALUE", key: BL_VALUE_BLANK_FIRST, value: zeroed ? 1 : 0 });
  }
  if (isUnknown) {
    actions.push({
      type: "RECORD_OBSERVATION",
      record: {
        id: BL_UNKNOWN_OBS,
        label: "Unknown sample",
        value: readings.unknownAbsorbance,
        unit: "AU",
        kind: "quantitative",
        origin: "simulation",
      },
    });
  } else {
    const index = Number(interaction.id.slice(BL_READ_PREFIX.length));
    const standard = readings.standards[index];
    if (!standard) return [];
    actions.push({
      type: "RECORD_OBSERVATION",
      record: {
        id: BL_STANDARD_OBS(index),
        label: `Standard ${standard.mgPerL} mg/L`,
        value: standard.absorbance,
        unit: "AU",
        kind: "quantitative",
        origin: "simulation",
      },
    });
  }
  actions.push({ type: "SELECT_OBJECT", id: interaction.targetId });
  actions.push({ type: "COMPLETE_ACTION", interactionId: interaction.id, feedback });
  actions.push({ type: "SET_RUNNING", running: true });
  return actions;
}

/**
 * The learner's record, built only from what was actually read and typed. If any
 * standard or the unknown is missing, the arithmetic and measurement inputs are
 * left empty, so the checks report "incomplete" and nothing is credited.
 */
export function beerLambertLearnerRecord(
  state: SimulationState,
  typed: { slope: string; unknown: string; concept: string | null }
): LearnerRecord {
  const standards = BL_SIM.standardsMgPerL.map((mgPerL, i) => {
    const o = state.observations.find((x) => x.id === BL_STANDARD_OBS(i));
    return o && typeof o.value === "number" ? { mgPerL, absorbance: o.value } : null;
  });
  const unknownObs = state.observations.find((x) => x.id === BL_UNKNOWN_OBS);
  const unknown = unknownObs && typeof unknownObs.value === "number" ? unknownObs.value : null;
  const complete = standards.every((s) => s !== null) && unknown !== null;
  return {
    standards: complete ? (standards as { mgPerL: number; absorbance: number }[]) : [],
    unknownAbsorbance: complete ? unknown : null,
    blankBeforeReading: state.values[BL_VALUE_BLANK_FIRST] === 1,
    typedSlope: typed.slope,
    typedUnknown: typed.unknown,
    conceptOption: typed.concept,
  };
}

/** The learner's recorded standards as graph points (x mg/L, y absorbance). */
export function beerLambertPoints(state: SimulationState): { x: number; y: number }[] {
  return BL_SIM.standardsMgPerL.flatMap((mgPerL, i) => {
    const o = state.observations.find((x) => x.id === BL_STANDARD_OBS(i));
    return o && typeof o.value === "number" ? [{ x: mgPerL, y: o.value }] : [];
  });
}

/** The learner's recorded unknown absorbance, or null. */
export function beerLambertUnknownAbsorbance(state: SimulationState): number | null {
  const o = state.observations.find((x) => x.id === BL_UNKNOWN_OBS);
  return o && typeof o.value === "number" ? o.value : null;
}
