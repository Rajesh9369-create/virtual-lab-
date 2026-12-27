/**
 * PRACTICAL EVIDENCE — pure builders
 * ----------------------------------
 * Turns the live state of a practical attempt into PracticalEvidence. Every
 * check reuses the scientific engine's own rules, so the progress layer never
 * re-implements chemistry. Nothing here reads or writes storage.
 *
 * Creditable evidence requires ALL of:
 *  - the simulated measurement validated (endpoint reached, not overshot,
 *    reading within the educational tolerance), and
 *  - the learner's OWN typed calculation validated against their readings, and
 *  - the procedure completed (participation).
 * Automatic working, blank answers, invalid answers and visiting the Result page
 * never satisfy these checks.
 */
import {
  EDUCATIONAL_TOLERANCE,
  MATHS_TOLERANCE,
  assessTitrationCalculation,
  pHAtVolume,
} from "../engine/titration";
import type { TitrationModel } from "../engine/types";
import type { DilutionAssessment } from "../engine/dilution";
import {
  BEER_LAMBERT_EXPERIMENT_ID,
  classifyBeerLambert,
  type LearnerRecord,
} from "../engine/beerLambert";
import type { PracticalEvidence } from "./types";

/** Experiments whose completion and mastery depend on validated practical evidence. */
export const PRACTICAL_EXPERIMENT_IDS: readonly string[] = [
  "exp-acid-base-titration",
  "exp-solution-preparation-dilution",
  /* Credit-gated educational calibration: NOT a prescribed practical. Listed here
     so that its mastery can only come from creditable evidence through this gate. */
  BEER_LAMBERT_EXPERIMENT_ID,
];

export function isPracticalExperiment(experimentId: string): boolean {
  return PRACTICAL_EXPERIMENT_IDS.includes(experimentId);
}

/** Recorded numeric observation, or null when absent. */
function recordedNumber(
  observations: { id: string; value: string | number | null }[],
  id: string
): number | null {
  const r = observations.find((o) => o.id === id);
  if (!r || r.value === null || r.value === "") return null;
  const n = Number(r.value);
  return Number.isFinite(n) ? n : null;
}

export interface TitrationEvidenceInput {
  experimentId: string;
  now: number;
  procedureComplete: boolean;
  model: TitrationModel;
  observations: { id: string; value: string | number | null }[];
  /** The learner's typed calculation, exactly as entered. */
  typedAnswer: string;
  /** Titrant concentration used in the learner's calculation (from their own inputs). */
  titrantConcentrationEntered: string;
}

/** Titration: endpoint, measurement and typed calculation are each validated. */
export function titrationEvidence(input: TitrationEvidenceInput): PracticalEvidence {
  const { model, observations } = input;
  const used = recordedNumber(observations, "obs-volume-used");
  const aliquot = recordedNumber(observations, "obs-aliquot");
  const reference = model.analyte.concentration;

  /* ---- Measurement (simulated) -------------------------------------- */
  let measurementCode: string;
  let measurementValidated = false;
  if (used === null || aliquot === null) {
    measurementCode = "not-recorded";
  } else {
    const pH = pHAtVolume(model, used);
    if (pH > model.indicator.transitionHigh) {
      measurementCode = "overshot";
    } else if (pH < model.indicator.transitionLow) {
      measurementCode = "not-endpoint";
    } else {
      const expectedFromReadings = (model.titrant.concentration * used) / aliquot;
      const relativeError = (expectedFromReadings - reference) / reference;
      if (Math.abs(relativeError) <= EDUCATIONAL_TOLERANCE) {
        measurementCode = "correct";
        measurementValidated = true;
      } else {
        measurementCode = "measurement-error";
      }
    }
  }

  /* ---- Calculation (learner's own typed answer) ----------------------- */
  const raw = input.typedAnswer.trim();
  const titrant = Number(input.titrantConcentrationEntered);
  let calculationCode: string;
  let calculationValidated = false;
  if (raw === "") {
    calculationCode = "incomplete";
  } else if (!Number.isFinite(Number(raw)) || input.titrantConcentrationEntered.trim() === "" || !Number.isFinite(titrant)) {
    calculationCode = "invalid-input";
  } else if (used === null || aliquot === null) {
    calculationCode = "incomplete";
  } else {
    const assessed = assessTitrationCalculation({
      studentAnswer: Number(raw),
      volumeUsed: used,
      aliquotVolume: aliquot,
      titrantConcentration: titrant,
      referenceConcentration: reference,
    });
    /* Maths is judged against the learner's OWN readings, so arithmetic is
       separated from measurement: correct maths with a wrong reading is not
       a calculation error. */
    const expected = (titrant * used) / aliquot;
    const mathsOk = Math.abs(Number(raw) - expected) <= MATHS_TOLERANCE * Math.abs(expected);
    calculationCode = assessed.code === "invalid-input" ? "invalid-input" : mathsOk ? "correct" : "calculation-error";
    calculationValidated = mathsOk && calculationCode === "correct";
  }

  return {
    experimentId: input.experimentId,
    recordedAt: input.now,
    procedureComplete: input.procedureComplete,
    measurementValidated,
    calculationValidated,
    measurementCode,
    calculationCode,
    creditable: input.procedureComplete && measurementValidated && calculationValidated,
  };
}

/** Dilution: the assessment already separates maths, measurement and credit. */
export function dilutionEvidence(
  experimentId: string,
  now: number,
  procedureComplete: boolean,
  assessment: DilutionAssessment
): PracticalEvidence {
  const calculationValidated = assessment.maths === "CORRECT";
  const measurementValidated = assessment.measurement === "CORRECT";
  return {
    experimentId,
    recordedAt: now,
    procedureComplete,
    measurementValidated,
    calculationValidated,
    measurementCode: assessment.measurement.toLowerCase(),
    calculationCode: assessment.maths.toLowerCase(),
    creditable: procedureComplete && measurementValidated && calculationValidated,
  };
}

/**
 * Beer–Lambert calibration: the measurement (blank before reading) and the
 * calculation (typed slope and unknown, plus the conceptual choice) are each
 * validated. Calculation is validated only when arithmetic AND conceptual pass.
 */
export function beerLambertEvidence(
  experimentId: string,
  now: number,
  procedureComplete: boolean,
  record: LearnerRecord
): PracticalEvidence {
  const r = classifyBeerLambert(record);
  const calculationValidated = r.arithmetic.validated && r.conceptual.validated;
  const measurementValidated = r.measurement.validated;
  const calculationCode =
    r.arithmetic.code !== "correct"
      ? r.arithmetic.code
      : r.conceptual.code !== "correct"
        ? r.conceptual.code
        : "correct";
  return {
    experimentId,
    recordedAt: now,
    procedureComplete,
    measurementValidated,
    calculationValidated,
    measurementCode: r.measurement.code,
    calculationCode,
    creditable: procedureComplete && measurementValidated && calculationValidated,
  };
}

/** Does the stored evidence allow a viva run to count as a completed assessment? */
export function practicalEvidenceAllows(
  experimentId: string,
  evidence: PracticalEvidence | undefined
): boolean {
  if (!isPracticalExperiment(experimentId)) return true;
  return evidence?.creditable === true && evidence.experimentId === experimentId;
}
