/* Practical assessment loophole regression tests (titration and dilution).
 * Synthetic learner inputs only. Scientific references come from the engine.
 * Run with: node tests/assessment/run.mjs */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import { TITRATION_EXPERIMENT, DILUTION_EXPERIMENT } from "../../src/data/experiments.ts";
import { createSimulationState } from "../../src/engine/simulation.ts";
import { indicatorEndpointVolume, titrationActions } from "../../src/engine/titration.ts";
import { assessDilution } from "../../src/engine/dilution.ts";
import type { DilutionModel, Interaction, TitrationModel } from "../../src/engine/types.ts";
import {
  PRACTICAL_EXPERIMENT_IDS,
  dilutionEvidence,
  practicalEvidenceAllows,
  titrationEvidence,
} from "../../src/progress/practical.ts";
import {
  applyGatedVivaRun,
  applyPracticalEvidence,
  applyVivaRun,
  applyProcedureCompleted,
  clearActiveAttempt,
  experimentStatus,
  latestCompletedRun,
  normaliseProgress,
} from "../../src/progress/assessment.ts";
import { scoreViva, type VivaAnswer, type VivaBank } from "../../src/engine/viva.ts";
import { EMPTY_PROGRESS, type PracticalEvidence, type StudentProgress } from "../../src/progress/types.ts";

const tModel = TITRATION_EXPERIMENT.simulation.model as TitrationModel;
const dModel = DILUTION_EXPERIMENT.simulation.model as DilutionModel;
const TID = TITRATION_EXPERIMENT.id;
const DID = DILUTION_EXPERIMENT.id;
const now = 1_700_000_000_000;

/* A titration measurement at the grid endpoint (first 0.01 mL at pH >= transition). */
const endpoint = Number(indicatorEndpointVolume(tModel)?.toFixed(2));
const ref = tModel.analyte.concentration;
const titrant = tModel.titrant.concentration;
const aliquot = tModel.aliquotVolume;
const correctAnswer = titrant * endpoint / aliquot;

const obs = (used: string | null, al: string | null = String(aliquot)) => [
  { id: "obs-volume-used", value: used },
  { id: "obs-aliquot", value: al },
];

const tEv = (used: string | null, typed: string, titrantEntered = String(titrant), proc = true) =>
  titrationEvidence({
    experimentId: TID,
    now,
    procedureComplete: proc,
    model: tModel,
    observations: obs(used),
    typedAnswer: typed,
    titrantConcentrationEntered: titrantEntered,
  });

/* ------------------------------------------------ configuration */

test("the practical experiment IDs exist in the curriculum data", () => {
  assert.ok(PRACTICAL_EXPERIMENT_IDS.includes(TID));
  assert.ok(PRACTICAL_EXPERIMENT_IDS.includes(DID));
});

test("the titration reference is sane: an endpoint exists and the expected answer is ~ 0.1 mol/L", () => {
  assert.ok(Number.isFinite(endpoint) && endpoint > 0);
  assert.ok(Math.abs(correctAnswer - ref) / ref < 0.011, "fixture uses the simulation's own reference");
});

/* ------------------------------------------------ titration measurement and calculation */

test("titration: correct endpoint and correct typed answer are creditable", () => {
  const e = tEv(String(endpoint), String(correctAnswer.toFixed(4)));
  assert.equal(e.measurementCode, "correct");
  assert.equal(e.calculationCode, "correct");
  assert.equal(e.creditable, true);
});

test("titration: overshoot earns no measurement credit", () => {
  const e = tEv(String((endpoint + 0.5).toFixed(2)), String(correctAnswer.toFixed(4)));
  assert.equal(e.measurementCode, "overshot");
  assert.equal(e.measurementValidated, false);
  assert.equal(e.creditable, false);
});

test("titration: premature stop (before the endpoint) is a measurement error, not a success", () => {
  const e = tEv("5", String(titrant * 5 / aliquot));
  assert.equal(e.measurementCode, "not-endpoint");
  assert.equal(e.creditable, false);
});

test("titration: correct arithmetic on a wrong measurement is distinct from wrong arithmetic", () => {
  const e = tEv("5", String(titrant * 5 / aliquot));
  assert.equal(e.calculationCode, "correct", "the arithmetic matches the learner's own reading");
  assert.equal(e.calculationValidated, true);
  assert.equal(e.measurementValidated, false);
  assert.equal(e.creditable, false);
});

test("titration: wrong arithmetic on a correct measurement earns no calculation credit", () => {
  const e = tEv(String(endpoint), String((correctAnswer * 2).toFixed(4)));
  assert.equal(e.measurementCode, "correct");
  assert.equal(e.calculationCode, "calculation-error");
  assert.equal(e.creditable, false);
});

test("titration: blank typed answer earns no credit (no automatic working is used)", () => {
  const e = tEv(String(endpoint), "");
  assert.equal(e.calculationCode, "incomplete");
  assert.equal(e.creditable, false);
});

test("titration: invalid typed answer and invalid titrant input earn no credit", () => {
  assert.equal(tEv(String(endpoint), "abc").calculationCode, "invalid-input");
  assert.equal(tEv(String(endpoint), "0.1", "").calculationCode, "invalid-input");
  assert.equal(tEv(String(endpoint), "0.1", "").creditable, false);
});

test("titration: an unrecorded final reading is not a measurement", () => {
  const e = tEv(null, String(correctAnswer));
  assert.equal(e.measurementCode, "not-recorded");
  assert.equal(e.creditable, false);
});

test("titration: procedure participation alone never makes the evidence creditable", () => {
  const e = tEv(String(endpoint), String(correctAnswer.toFixed(4)), String(titrant), false);
  assert.equal(e.measurementValidated, true);
  assert.equal(e.creditable, false, "procedure not complete");
});

test("titration: a locked titration cannot be overshot after the final reading is recorded", () => {
  const state = createSimulationState(TITRATION_EXPERIMENT);
  const titrate = TITRATION_EXPERIMENT.steps
    .flatMap((s) => s.interactions)
    .find((i) => i.id === "tit-titrate") as Interaction;
  const locked = {
    ...state,
    observations: state.observations.map((o) =>
      o.id === "obs-volume-used" ? { ...o, value: endpoint } : o
    ),
  };
  assert.deepEqual(titrationActions(titrate, endpoint + 1, locked, tModel), [], "no further burette moves once recorded");
  assert.ok(titrationActions(titrate, 1, state, tModel).length > 0, "unlocked before the final reading");
});

/* ------------------------------------------------ dilution */

const dAssess = (typed: string, transferred: number | null, madeUp: boolean, achieved: number | null) =>
  assessDilution(dModel, { targetConcentration: 0.1, finalVolume: 100 }, typed, {
    transferred,
    madeUp,
    achievedConcentration: achieved,
  });

test("dilution: correct typed answer and correct preparation are creditable", () => {
  const a = dAssess("10", 10, true, 0.1);
  assert.equal(dilutionEvidence(DID, now, true, a).creditable, true);
});

test("dilution: arithmetic error is not creditable even with a correct preparation", () => {
  const e = dilutionEvidence(DID, now, true, dAssess("5", 10, true, 0.1));
  assert.equal(e.calculationValidated, false);
  assert.equal(e.creditable, false);
});

test("dilution: measurement error keeps the correct arithmetic separate", () => {
  const e = dilutionEvidence(DID, now, true, dAssess("10", 5, true, 0.05));
  assert.equal(e.calculationValidated, true);
  assert.equal(e.measurementValidated, false);
  assert.equal(e.creditable, false);
});

test("dilution: blank typed answer earns no credit even when the preparation is correct", () => {
  const e = dilutionEvidence(DID, now, true, dAssess("", 10, true, 0.1));
  assert.equal(e.creditable, false);
  assert.equal(e.calculationCode, "not_entered");
});

test("dilution: not made up earns no measurement credit", () => {
  const e = dilutionEvidence(DID, now, true, dAssess("10", 10, false, null));
  assert.equal(e.measurementValidated, false);
  assert.equal(e.creditable, false);
});

/* ------------------------------------------------ viva gate, evidence and restart */

const BANK: VivaBank = {
  experimentId: TID,
  questions: ["A", "B", "C"].map((c, i) => ({
    id: `q${i + 1}`, type: "MULTIPLE_CHOICE", difficulty: "FOUNDATION", prompt: "p",
    concept: c, explanation: "", visual: "none", status: "IMPLEMENTED",
  })) as VivaBank["questions"],
};
const full = (correct: boolean): VivaAnswer[] =>
  ["A", "B", "C"].map((c, i) => ({ questionId: `q${i + 1}`, concept: c, firstCorrect: correct, latestCorrect: correct, attempts: 1 }));

const creditable = (procedure = true): PracticalEvidence => ({
  experimentId: TID, recordedAt: now, procedureComplete: procedure,
  measurementValidated: true, calculationValidated: true,
  measurementCode: "correct", calculationCode: "correct", creditable: procedure,
});

test("gate: a perfect viva without practical evidence is not a completed assessment", () => {
  let p = applyProcedureCompleted(EMPTY_PROGRESS, TID, now);
  p = applyGatedVivaRun(p, { experimentId: TID, runId: "r1", score: scoreViva(BANK, full(true)), now });
  assert.equal(latestCompletedRun(p, TID), undefined);
  assert.notEqual(experimentStatus(p, TID), "COMPLETED");
  assert.notEqual(experimentStatus(p, TID), "MASTERED");
});

test("gate: the same viva with creditable current evidence is counted", () => {
  let p = applyProcedureCompleted(EMPTY_PROGRESS, TID, now);
  p = applyPracticalEvidence(p, creditable());
  p = applyGatedVivaRun(p, { experimentId: TID, runId: "r2", score: scoreViva(BANK, full(true)), now });
  assert.equal(latestCompletedRun(p, TID)?.practicalCredit, true);
  assert.equal(experimentStatus(p, TID), "MASTERED");
});

test("gate: evidence from a later, non-creditable attempt replaces the credit", () => {
  let p = applyProcedureCompleted(EMPTY_PROGRESS, TID, now);
  p = applyPracticalEvidence(p, creditable());
  p = applyPracticalEvidence(p, { ...creditable(), measurementValidated: false, measurementCode: "overshot", creditable: false });
  assert.equal(practicalEvidenceAllows(TID, p.practicalEvidence[TID]), false);
  p = applyGatedVivaRun(p, { experimentId: TID, runId: "r3", score: scoreViva(BANK, full(true)), now });
  assert.equal(latestCompletedRun(p, TID), undefined, "no stale credit across attempts");
});

test("restart: clears active evidence and incomplete viva, keeps completed history and mastery", () => {
  let p = applyProcedureCompleted(EMPTY_PROGRESS, TID, now);
  p = applyPracticalEvidence(p, creditable());
  p = applyGatedVivaRun(p, { experimentId: TID, runId: "keep", score: scoreViva(BANK, full(true)), now });
  p = applyGatedVivaRun(p, { experimentId: TID, runId: "partial", score: scoreViva(BANK, full(true).slice(0, 1)), now: now + 5 });
  assert.ok(p.assessmentInProgress[TID], "an incomplete viva is active");
  const after = clearActiveAttempt(p, TID);
  assert.equal(after.practicalEvidence[TID], undefined, "evidence cleared");
  assert.equal(after.assessmentInProgress[TID], undefined, "active viva cleared");
  assert.equal(latestCompletedRun(after, TID)?.runId, "keep", "completed history kept");
  assert.equal(after.vivas.length, p.vivas.length, "no history destroyed");
  assert.equal(experimentStatus(after, TID), "MASTERED", "earned history is not erased by restart");
  assert.equal(after.procedureCompleted[TID], p.procedureCompleted[TID], "participation record kept");
});

test("legacy: an old complete run without the practical stamp is never verified mastery", () => {
  /* Saved before the gate existed: a complete run with no practical stamp. */
  const legacyRun = applyVivaRun(EMPTY_PROGRESS, { experimentId: TID, runId: "old", score: scoreViva(BANK, full(true)), now });
  assert.equal(legacyRun.vivas.length, 1, "the legacy fixture really is a complete run");
  let p: StudentProgress = applyProcedureCompleted(legacyRun, TID, now);
  assert.equal(latestCompletedRun(p, TID), undefined);
  assert.notEqual(experimentStatus(p, TID), "MASTERED");
  assert.equal(experimentStatus(p, TID), "PROCEDURE_COMPLETED");
});

test("persistence: practical evidence survives a reload, and missing evidence is treated as none", () => {
  const p = applyPracticalEvidence(EMPTY_PROGRESS, creditable());
  const reloaded = normaliseProgress(JSON.parse(JSON.stringify(p)));
  assert.equal(reloaded.practicalEvidence[TID]?.creditable, true);
  const old = normaliseProgress({ events: [], vivas: [], mastery: {} });
  assert.deepEqual(old.practicalEvidence, {});
});

test("procedure clicks alone on dilution stop at PROCEDURE_COMPLETED, never success", () => {
  const p = applyProcedureCompleted(EMPTY_PROGRESS, DID, now);
  assert.equal(experimentStatus(p, DID), "PROCEDURE_COMPLETED");
});

runAll();
