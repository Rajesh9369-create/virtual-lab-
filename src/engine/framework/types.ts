/**
 * DECLARATIVE EXPERIMENT DEFINITION — types
 * -----------------------------------------
 * A pure description of one experiment: apparatus and states, ordered steps with
 * gating, observation capture, calculations with separate arithmetic and
 * conceptual checks, a measurement check, credit rules, viva and source metadata.
 * It is data, not behaviour. The validator (validate.ts) checks it; the engine
 * module for the experiment performs the checks. Nothing here is loaded into the
 * application until a screen exists for it.
 */
import type { DevelopmentStatus, SourceStatus } from "../../data/curriculum";
import type { VivaQuestion } from "../viva";

/** Launch scope. General-lab is the default; a course link is never implied. */
export type LaunchScope = "general-lab" | "programme-course";

export interface ApparatusDef {
  id: string;
  name: string;
  /** Allowed states, e.g. ["empty", "filled"]. The first state is the initial one. */
  states: string[];
}

/** The check ids the engine implements. The validator rejects anything else. */
export const ARITHMETIC_CHECKS = ["least-squares-slope", "unknown-from-line"] as const;
export type ArithmeticCheckId = (typeof ARITHMETIC_CHECKS)[number];

export const MEASUREMENT_CHECKS = ["blank-before-reading"] as const;
export type MeasurementCheckId = (typeof MEASUREMENT_CHECKS)[number];

export type GateKind = "practical-evidence";

export interface StepGating {
  /** Earlier step ids that must be complete. May be empty for the first step. */
  prerequisites: string[];
  /** True when the step must wait for an animation driven by a real engine action to finish. */
  blockWhileAnimating: boolean;
}

export interface StepDef {
  id: string;
  title: string;
  instruction: string;
  /** Engine action this step triggers. Procedure-supported actions only. */
  actionId: string;
  gating: StepGating;
}

export interface ObservationDef {
  id: string;
  label: string;
  kind: "quantitative" | "qualitative";
  unit?: string;
  /** The step during which the observation is captured. */
  capturedIn: string;
}

export interface CalculationDef {
  id: string;
  label: string;
  unit?: string;
  inputs: string[];
  arithmetic: { check: ArithmeticCheckId };
  /** Viva question id that carries the conceptual check for this calculation. */
  conceptualQuestionId: string;
}

export interface MeasurementCheckDef {
  id: string;
  label: string;
  check: MeasurementCheckId;
}

export interface ResultClassDef {
  id: string;
  label: string;
}

export interface CreditRule {
  /** Must be the existing practical-evidence gate. */
  gate: GateKind;
  /** Must be true: a typed answer is required before credit. */
  typedAnswersRequired: boolean;
  /** Must include all three gate requirements. */
  requires: ("procedureComplete" | "measurementValidated" | "calculationValidated")[];
}

export interface VivaRef {
  /** Each viva question must carry a source status. */
  question: VivaQuestion;
  /** Source ids (from the definition's `sources`) this question was derived from. */
  sourceIds: string[];
}

export interface SourceRef {
  id: string;
  title: string;
  url: string;
  /** What the opened source supports. */
  supports: string;
  status: SourceStatus;
}

export interface ExperimentDefinition {
  id: string;
  title: string;
  /** Availability (from the presentation registry lifecycle). */
  status: DevelopmentStatus;
  /** Source and verification metadata for the whole experiment. */
  source: { status: SourceStatus; note: string };
  /** Presentation registry key. The registry supplies kind and visibility. */
  presentationId: string;
  launch: { scope: LaunchScope; courseLinks: string[] };
  apparatus: ApparatusDef[];
  steps: StepDef[];
  observations: ObservationDef[];
  calculations: CalculationDef[];
  measurementChecks: MeasurementCheckDef[];
  resultClasses: ResultClassDef[];
  credit: CreditRule;
  viva: VivaRef[];
  sources: SourceRef[];
}
