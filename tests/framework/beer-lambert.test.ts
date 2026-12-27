/* Beer–Lambert engine, credit-gate and hidden-status tests (synthetic learner inputs).
 * Run with: node tests/framework/run.mjs */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import {
  BL_CONCEPT_CORRECT,
  BL_CONCEPT_OPTIONS,
  BL_SIM,
  BEER_LAMBERT_EXPERIMENT_ID,
  checkArithmetic,
  checkMeasurement,
  classifyBeerLambert,
  concentrationFromAbsorbance,
  leastSquaresFit,
  simulateReadings,
  type LearnerRecord,
} from "../../src/engine/beerLambert.ts";
import { beerLambertEvidence, isPracticalExperiment, practicalEvidenceAllows } from "../../src/progress/practical.ts";
import { EXPERIMENTS, PUBLIC_LIBRARY, findExperiment } from "../../src/data/experiments.ts";
import { BEER_LAMBERT_DEFINITION } from "../../src/data/beerLambert.ts";
import {
  BL_STANDARD_OBS,
  BL_UNKNOWN_OBS,
  beerLambertActions,
  beerLambertBlockReason,
  beerLambertLearnerRecord,
} from "../../src/engine/beerLambertLab.ts";
import type { SimulationState } from "../../src/engine/simulation.ts";
import type { Interaction } from "../../src/engine/types.ts";

/* Minimal simulation state for the pure interaction rules. */
function blState(over: Partial<SimulationState> = {}): SimulationState {
  return {
    running: false,
    completedActions: [],
    flags: {},
    values: {},
    observations: [],
    ...over,
  } as unknown as SimulationState;
}
const act = (id: string, targetId = "x"): Interaction =>
  ({ id, type: "press", targetId, label: id }) as unknown as Interaction;
const allSelected = [
  "int-bl-pick-spectrophotometer",
  "int-bl-pick-cuvette",
  "int-bl-pick-standards",
  "int-bl-pick-blank",
  "int-bl-pick-unknown",
];

import { validateDefinition } from "../../src/engine/framework/validate.ts";
import { PRESENTATION } from "../../src/data/presentation.ts";
import { scoreViva } from "../../src/engine/viva.ts";

/** A learner who reads correctly and types the answers from their own readings. */
function correctRecord(blanked = true): LearnerRecord {
  const r = simulateReadings(blanked);
  const fit = leastSquaresFit(r.standards.map((s) => ({ x: s.mgPerL, y: s.absorbance })))!;
  const unknown = concentrationFromAbsorbance(r.unknownAbsorbance, fit)!;
  return {
    standards: r.standards,
    unknownAbsorbance: r.unknownAbsorbance,
    blankBeforeReading: blanked,
    typedSlope: fit.slope.toFixed(4),
    typedUnknown: unknown.toFixed(3),
    conceptOption: BL_CONCEPT_CORRECT,
  };
}

const credit = (rec: LearnerRecord) => beerLambertEvidence(BEER_LAMBERT_EXPERIMENT_ID, 0, true, rec);

test("least-squares fit reproduces an exact line (Harvey 5.4 equations)", () => {
  const f = leastSquaresFit([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 6 }])!;
  assert.ok(Math.abs(f.slope - 2) < 1e-12);
  assert.ok(Math.abs(f.intercept) < 1e-12);
  assert.ok(Math.abs(f.sr!) < 1e-12);
});

test("readings are deterministic for the seed", () => {
  assert.deepEqual(simulateReadings(true), simulateReadings(true));
});

test("simulation parameters are labelled and the unknown is hidden from the record", () => {
  assert.equal(typeof BL_SIM.pathLengthCm, "number");
  assert.ok(!("unknownMgPerL" in simulateReadings(true)));
});

test("correct run: arithmetic, measurement and conceptual checks pass and the evidence is creditable", () => {
  const rec = correctRecord(true);
  assert.equal(classifyBeerLambert(rec).classification, "validated");
  const ev = credit(rec);
  assert.equal(ev.measurementValidated, true);
  assert.equal(ev.calculationValidated, true);
  assert.equal(ev.creditable, true);
  assert.equal(practicalEvidenceAllows(BEER_LAMBERT_EXPERIMENT_ID, ev), true);
});

test("arithmetic error: a wrong typed slope is classified and not creditable", () => {
  const rec = { ...correctRecord(true), typedSlope: (leastSquaresFit(simulateReadings(true).standards.map((s) => ({ x: s.mgPerL, y: s.absorbance })))!.slope * 2).toFixed(4) };
  assert.equal(checkArithmetic(rec).code, "calculation-error");
  assert.equal(classifyBeerLambert(rec).classification, "arithmetic-error");
  const ev = credit(rec);
  assert.equal(ev.measurementValidated, true);
  assert.equal(ev.calculationValidated, false);
  assert.equal(ev.creditable, false);
});

test("conceptual error: a wrong high-concentration explanation blocks calculation validation", () => {
  const rec = { ...correctRecord(true), conceptOption: BL_CONCEPT_OPTIONS.alwaysLinear };
  assert.equal(classifyBeerLambert(rec).classification, "conceptual-error");
  const ev = credit(rec);
  assert.equal(ev.calculationCode, "conceptual-error");
  assert.equal(ev.creditable, false);
});

test("no-blank measurement error with correct arithmetic is not creditable", () => {
  const rec = correctRecord(false);
  assert.equal(checkArithmetic(rec).validated, true, "arithmetic is correct for the learner's own readings");
  assert.equal(checkMeasurement(rec).code, "no-blank");
  assert.equal(classifyBeerLambert(rec).classification, "measurement-error");
  const ev = credit(rec);
  assert.equal(ev.measurementCode, "no-blank");
  assert.equal(ev.calculationValidated, true);
  assert.equal(ev.creditable, false);
});

test("no credit without typed answers", () => {
  const rec = { ...correctRecord(true), typedSlope: "", typedUnknown: "" };
  assert.equal(checkArithmetic(rec).code, "incomplete");
  assert.equal(credit(rec).creditable, false);
  const bad = { ...correctRecord(true), typedUnknown: "not a number" };
  assert.equal(checkArithmetic(bad).code, "invalid-input");
  assert.equal(credit(bad).creditable, false);
});

test("no credit without a conceptual choice", () => {
  const rec = { ...correctRecord(true), conceptOption: null };
  assert.equal(credit(rec).creditable, false);
});

test("the experiment is a practical-gated record, listed in the Lab library only", () => {
  assert.equal(isPracticalExperiment(BEER_LAMBERT_EXPERIMENT_ID), true);
  assert.equal(EXPERIMENTS.some((e) => e.id === BEER_LAMBERT_EXPERIMENT_ID), true);
  assert.equal(PUBLIC_LIBRARY.some((e) => e.experiment?.id === BEER_LAMBERT_EXPERIMENT_ID), true);
  assert.equal(findExperiment("beer-lambert-calibration")?.id, BEER_LAMBERT_EXPERIMENT_ID);
  assert.equal(PRESENTATION[BEER_LAMBERT_EXPERIMENT_ID].visibility, "listed");
});

test("the definition is valid and keeps general-lab scope with no course link", () => {
  assert.deepEqual(validateDefinition(BEER_LAMBERT_DEFINITION), []);
  assert.equal(BEER_LAMBERT_DEFINITION.launch.scope, "general-lab");
  assert.equal(BEER_LAMBERT_DEFINITION.launch.courseLinks.length, 0);
  assert.equal(BEER_LAMBERT_DEFINITION.source.status, "NON_IP_EDUCATIONAL");
});

test("every viva question has a source status and only cites the two opened sources", () => {
  const allowed = new Set(["src-lt-beer", "src-harvey-reg"]);
  for (const v of BEER_LAMBERT_DEFINITION.viva) {
    assert.ok(v.question.sourceStatus, v.question.id);
    for (const s of v.sourceIds) assert.ok(allowed.has(s), s);
  }
});

test("viva scoring uses the existing engine; the correct conceptual option is the source-supported one", () => {
  const bank = { experimentId: BEER_LAMBERT_EXPERIMENT_ID, questions: BEER_LAMBERT_DEFINITION.viva.map((v) => v.question) };
  const answers = bank.questions.map((question) => ({
    questionId: question.id,
    concept: question.concept,
    firstCorrect: true,
    latestCorrect: true,
  }));
  assert.ok(scoreViva(bank, answers) !== undefined);
  const concept = bank.questions.find((x) => x.id === "viv-bl-concept")!;
  assert.equal(concept.options!.find((o) => o.correct)!.id, BL_CONCEPT_CORRECT);
});



test("a read is blocked until the bench is selected", () => {
  const reason = beerLambertBlockReason(act("int-bl-read-0"), blState(), BEER_LAMBERT_DEFINITION);
  assert.ok(reason && reason.includes("Complete"));
  assert.deepEqual(beerLambertActions(act("int-bl-read-0"), blState(), BEER_LAMBERT_DEFINITION), []);
});

test("no action can run while the instrument is animating", () => {
  const busy = blState({ running: true, completedActions: allSelected });
  assert.ok(beerLambertBlockReason(act("int-bl-blank"), busy, BEER_LAMBERT_DEFINITION));
  assert.deepEqual(beerLambertActions(act("int-bl-read-0"), busy, BEER_LAMBERT_DEFINITION), []);
});

test("a reading taken without zeroing carries the blank-first measurement error", () => {
  const ready = blState({ completedActions: allSelected });
  const acts = beerLambertActions(act("int-bl-read-0"), ready, BEER_LAMBERT_DEFINITION);
  const flag = acts.find((a) => a.type === "SET_VALUE") as { value: number };
  assert.equal(flag.value, 0, "first reading before zeroing is recorded as not blanked");
  const rec = beerLambertLearnerRecord(
    blState({ values: { "bl-blank-before-read": 0 } }),
    { slope: "", unknown: "", concept: null }
  );
  assert.equal(rec.blankBeforeReading, false);
  assert.equal(checkMeasurement(rec).validated, false);
});

test("the learner record is built only from observations actually recorded", () => {
  const rec = beerLambertLearnerRecord(blState(), { slope: "0.046", unknown: "5.6", concept: BL_CONCEPT_CORRECT });
  assert.deepEqual(rec.standards, []);
  assert.equal(rec.unknownAbsorbance, null);
  assert.equal(checkArithmetic(rec).validated, false);
});

test("the learner record uses the readings the engine recorded", () => {
  const readings = simulateReadings(true);
  const observations = [
    ...readings.standards.map((s, i) => ({ id: BL_STANDARD_OBS(i), value: s.absorbance })),
    { id: BL_UNKNOWN_OBS, value: readings.unknownAbsorbance },
  ] as unknown as SimulationState["observations"];
  const rec = beerLambertLearnerRecord(
    blState({ observations, values: { "bl-blank-before-read": 1 } }),
    { slope: "", unknown: "", concept: null }
  );
  assert.equal(rec.standards.length, BL_SIM.standardsMgPerL.length);
  assert.equal(rec.unknownAbsorbance, readings.unknownAbsorbance);
  assert.equal(rec.blankBeforeReading, true);
});

runAll();
