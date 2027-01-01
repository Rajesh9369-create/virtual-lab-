/**
 * DEFINITION VALIDATOR
 * --------------------
 * Pure. Returns every problem it finds, each with a code and a path, so a
 * definition can be fixed in one pass. It rejects, at minimum:
 *   MISSING_SOURCE_STATUS      experiment or source without a source status
 *   VIVA_MISSING_SOURCE_STATUS viva question without a source status
 *   STEP_NO_GATING             step without gating info, or gating on a later step
 *   CREDIT_BYPASS              credit rule that skips the existing gate or typed answers
 *   DUPLICATE_ID               any id declared twice across the definition
 * and also dangling references, unknown checks, course links in general-lab
 * scope, and a listed presentation for an experiment that is not yet available.
 */
import { PRESENTATION, type ExperimentPresentation } from "../../data/presentation";
import type { SourceStatus, DevelopmentStatus } from "../../data/curriculum";
import { ARITHMETIC_CHECKS, MEASUREMENT_CHECKS, type ExperimentDefinition } from "./types";

export type ValidationCode =
  | "MISSING_SOURCE_STATUS"
  | "VIVA_MISSING_SOURCE_STATUS"
  | "STEP_NO_GATING"
  | "CREDIT_BYPASS"
  | "DUPLICATE_ID"
  | "UNKNOWN_REFERENCE"
  | "UNKNOWN_CHECK"
  | "LAUNCH_SCOPE"
  | "PRESENTATION_MISSING"
  | "LISTED_BEFORE_AVAILABLE"
  | "MISSING_FIELD";

export interface ValidationError {
  code: ValidationCode;
  path: string;
  message: string;
}

const SOURCE_STATUSES: readonly SourceStatus[] = [
  "IP_OFFICIAL",
  "IP_RELATED",
  "HISTORICAL_IP",
  "OFFICIAL_GOVERNMENT",
  "OFFICIAL_REGULATORY",
  "PEER_REVIEWED",
  "ACADEMIC_REFERENCE",
  "NON_IP_EDUCATIONAL",
  "EDUCATIONAL_SIMULATION",
  "VERIFICATION_REQUIRED",
];

const DEVELOPMENT_STATUSES: readonly DevelopmentStatus[] = ["PLANNED", "IN_DEVELOPMENT", "AVAILABLE", "VERIFIED"];

const GATE_REQUIREMENTS = ["procedureComplete", "measurementValidated", "calculationValidated"] as const;

export function validateDefinition(
  def: ExperimentDefinition,
  presentation: Record<string, ExperimentPresentation> = PRESENTATION
): ValidationError[] {
  const errors: ValidationError[] = [];
  const err = (code: ValidationCode, path: string, message: string) => errors.push({ code, path, message });

  /* ---------- source status (experiment and each source) */
  if (!def.source || !SOURCE_STATUSES.includes(def.source.status)) {
    err("MISSING_SOURCE_STATUS", "source.status", "Experiment has no valid source status.");
  }
  (def.sources ?? []).forEach((s, i) => {
    if (!SOURCE_STATUSES.includes(s.status)) {
      err("MISSING_SOURCE_STATUS", `sources[${i}].status`, `Source "${s.id}" has no valid source status.`);
    }
  });

  /* ---------- duplicate ids across the whole definition */
  const seen = new Map<string, string>();
  const claim = (id: string | undefined, path: string) => {
    if (!id) {
      err("MISSING_FIELD", path, "Missing id.");
      return;
    }
    if (seen.has(id)) err("DUPLICATE_ID", path, `Id "${id}" is already used at ${seen.get(id)}.`);
    else seen.set(id, path);
  };
  claim(def.id, "id");
  (def.apparatus ?? []).forEach((a, i) => claim(a.id, `apparatus[${i}]`));
  (def.steps ?? []).forEach((s, i) => claim(s.id, `steps[${i}]`));
  (def.observations ?? []).forEach((o, i) => claim(o.id, `observations[${i}]`));
  (def.calculations ?? []).forEach((c, i) => claim(c.id, `calculations[${i}]`));
  (def.measurementChecks ?? []).forEach((m, i) => claim(m.id, `measurementChecks[${i}]`));
  (def.resultClasses ?? []).forEach((r, i) => claim(r.id, `resultClasses[${i}]`));
  (def.sources ?? []).forEach((s, i) => claim(s.id, `sources[${i}]`));
  (def.viva ?? []).forEach((v, i) => claim(v.question?.id, `viva[${i}].question`));

  /* ---------- steps: gating is mandatory and must point backwards */
  const stepIndex = new Map((def.steps ?? []).map((s, i) => [s.id, i] as const));
  (def.steps ?? []).forEach((s, i) => {
    const g = s.gating as Partial<typeof s.gating> | undefined;
    if (!g || !Array.isArray(g.prerequisites) || typeof g.blockWhileAnimating !== "boolean") {
      err("STEP_NO_GATING", `steps[${i}].gating`, `Step "${s.id}" has no complete gating information.`);
      return;
    }
    for (const p of g.prerequisites) {
      const j = stepIndex.get(p);
      if (j === undefined) err("UNKNOWN_REFERENCE", `steps[${i}].gating`, `Prerequisite "${p}" is not a step.`);
      else if (j >= i) err("STEP_NO_GATING", `steps[${i}].gating`, `Step "${s.id}" depends on a step that does not come before it.`);
    }
    if (!s.actionId) err("MISSING_FIELD", `steps[${i}].actionId`, `Step "${s.id}" has no engine action.`);
  });

  /* ---------- observations and calculations */
  const observationIds = new Set((def.observations ?? []).map((o) => o.id));
  (def.observations ?? []).forEach((o, i) => {
    if (!stepIndex.has(o.capturedIn)) {
      err("UNKNOWN_REFERENCE", `observations[${i}].capturedIn`, `Observation "${o.id}" is captured in an unknown step.`);
    }
  });
  const vivaIds = new Set((def.viva ?? []).map((v) => v.question?.id));
  (def.calculations ?? []).forEach((c, i) => {
    for (const input of c.inputs) {
      if (!observationIds.has(input)) {
        err("UNKNOWN_REFERENCE", `calculations[${i}].inputs`, `Calculation "${c.id}" uses unknown observation "${input}".`);
      }
    }
    if (!(ARITHMETIC_CHECKS as readonly string[]).includes(c.arithmetic?.check)) {
      err("UNKNOWN_CHECK", `calculations[${i}].arithmetic`, `Calculation "${c.id}" has no implemented arithmetic check.`);
    }
    if (!vivaIds.has(c.conceptualQuestionId)) {
      err("UNKNOWN_REFERENCE", `calculations[${i}].conceptualQuestionId`, `Conceptual check of "${c.id}" is not a viva question.`);
    }
  });
  (def.measurementChecks ?? []).forEach((m, i) => {
    if (!(MEASUREMENT_CHECKS as readonly string[]).includes(m.check)) {
      err("UNKNOWN_CHECK", `measurementChecks[${i}].check`, `Measurement check "${m.id}" is not implemented.`);
    }
  });

  /* ---------- credit: only through the existing practical-evidence gate, typed answers required */
  const credit = def.credit as Partial<typeof def.credit> | undefined;
  if (!credit || credit.gate !== "practical-evidence") {
    err("CREDIT_BYPASS", "credit.gate", "Credit must use the existing practical-evidence gate.");
  }
  if (!credit || credit.typedAnswersRequired !== true) {
    err("CREDIT_BYPASS", "credit.typedAnswersRequired", "Credit must require typed answers.");
  }
  const requires = credit?.requires ?? [];
  for (const r of GATE_REQUIREMENTS) {
    if (!requires.includes(r)) err("CREDIT_BYPASS", "credit.requires", `Credit rule omits "${r}".`);
  }

  /* ---------- viva: every question has a source status and resolves its sources */
  (def.viva ?? []).forEach((v, i) => {
    const q = v.question;
    if (!q || !SOURCE_STATUSES.includes(q.sourceStatus as SourceStatus)) {
      err("VIVA_MISSING_SOURCE_STATUS", `viva[${i}].question.sourceStatus`, `Viva question "${q?.id}" has no source status.`);
    }
    if (!v.sourceIds || v.sourceIds.length === 0) {
      err("UNKNOWN_REFERENCE", `viva[${i}].sourceIds`, `Viva question "${q?.id}" cites no source.`);
    }
    for (const sid of v.sourceIds ?? []) {
      if (!(def.sources ?? []).some((s) => s.id === sid)) {
        err("UNKNOWN_REFERENCE", `viva[${i}].sourceIds`, `Viva question "${q?.id}" cites unknown source "${sid}".`);
      }
    }
  });

  /* ---------- launch scope and presentation registry */
  if (!def.launch || def.launch.scope === "general-lab") {
    if (def.launch && def.launch.courseLinks.length > 0) {
      err("LAUNCH_SCOPE", "launch.courseLinks", "A general-lab experiment cannot link to a course.");
    }
  }
  const entry = presentation[def.presentationId];
  if (!entry) {
    err("PRESENTATION_MISSING", "presentationId", `No presentation registry entry for "${def.presentationId}".`);
  } else if (entry.visibility === "listed" && def.status !== "AVAILABLE" && def.status !== "VERIFIED") {
    err("LISTED_BEFORE_AVAILABLE", "presentationId", "A record that is not available cannot be listed.");
  }
  if (!DEVELOPMENT_STATUSES.includes(def.status)) {
    err("MISSING_FIELD", "status", "Experiment has no valid availability status.");
  }

  return errors;
}

export function isValidDefinition(def: ExperimentDefinition): boolean {
  return validateDefinition(def).length === 0;
}
