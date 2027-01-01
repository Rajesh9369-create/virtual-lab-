/* Assessment integrity regression tests.
 * Synthetic data only: the bank below mirrors the SHAPE of a 7-question,
 * 5-concept viva. No real academic content is used.
 * Run with: node tests/assessment/run.mjs */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import {
  createVivaState,
  masteryFor,
  scoreViva,
  vivaReducer,
  NOT_YET_EVALUATED,
  type VivaAnswer,
  type VivaBank,
} from "../../src/engine/viva.ts";
import { activityProcedureStatus } from "../../src/engine/activityFlow.ts";
import { clinicalProcedureStatus } from "../../src/engine/clinical.ts";
import { vivaBankFor } from "../../src/data/viva.ts";
import {
  applyProcedureCompleted,
  applyVivaRun,
  conceptsNeedingReview,
  experimentStatus,
  latestCompletedRun,
  normaliseProgress,
  verifiedOverallBand,
} from "../../src/progress/assessment.ts";
import { EMPTY_PROGRESS, type StudentProgress } from "../../src/progress/types.ts";

/* ----------------------------------------------------------- fixtures */

const CONCEPTS = ["Concept A", "Concept A", "Concept B", "Concept C", "Concept D", "Concept E", "Concept E"];
const BANK: VivaBank = {
  experimentId: "synthetic-experiment",
  questions: CONCEPTS.map((concept, i) => ({
    id: `q${i + 1}`,
    type: "MULTIPLE_CHOICE",
    difficulty: "FOUNDATION",
    prompt: `Synthetic question ${i + 1}`,
    concept,
    explanation: "",
    visual: "none",
    status: "IMPLEMENTED",
  })) as VivaBank["questions"],
};

const ans = (i: number, firstCorrect: boolean, attempts = 1, latestCorrect = firstCorrect): VivaAnswer => ({
  questionId: `q${i}`,
  concept: CONCEPTS[i - 1],
  firstCorrect,
  latestCorrect,
  attempts,
});

const allCorrect = () => [1, 2, 3, 4, 5, 6, 7].map((i) => ans(i, true));
const allWrong = () => [1, 2, 3, 4, 5, 6, 7].map((i) => ans(i, false));

const baseNow = 1_700_000_000_000;
const runFrom = (answers: VivaAnswer[], runId: string, now = baseNow, experimentId = "synthetic-experiment"): StudentProgress => {
  const score = scoreViva(BANK, answers);
  return applyVivaRun(EMPTY_PROGRESS, { experimentId, runId, score, now });
};

/* ------------------------------------------------- viva scoring (engine) */

test("1 correct of 7: coverage 14.3%, accuracy 100%, INCOMPLETE, mastery not evaluated", () => {
  const s = scoreViva(BANK, [ans(1, true)]);
  assert.equal(s.answered, 1);
  assert.equal(s.unanswered, 6);
  assert.equal(s.correct, 1);
  assert.equal(s.coverage.toFixed(1), "14.3");
  assert.equal(s.accuracy, 100);
  assert.equal(s.completion, "INCOMPLETE");
  assert.equal(s.mastery, NOT_YET_EVALUATED);
});

test("one correct answer repeated does not raise coverage", () => {
  const s = scoreViva(BANK, [ans(1, true, 3), ans(1, true, 3), ans(1, true, 3)]);
  assert.equal(s.answered, 1);
  assert.equal(s.coverage.toFixed(1), "14.3");
  assert.equal(s.completion, "INCOMPLETE");
  assert.equal(s.mastery, NOT_YET_EVALUATED);
});

test("zero answered: NOT_STARTED, no accuracy, no mastery", () => {
  const s = scoreViva(BANK, []);
  assert.equal(s.answered, 0);
  assert.equal(s.coverage, 0);
  assert.equal(s.accuracy, 0);
  assert.equal(s.completion, "NOT_STARTED");
  assert.equal(s.mastery, NOT_YET_EVALUATED);
});

test("partial completion: 4 of 7 answered is INCOMPLETE and has no mastery", () => {
  const s = scoreViva(BANK, [ans(1, true), ans(2, true), ans(3, false), ans(4, true)]);
  assert.equal(s.answered, 4);
  assert.equal(s.unanswered, 3);
  assert.equal(s.completion, "INCOMPLETE");
  assert.equal(s.mastery, NOT_YET_EVALUATED);
  assert.deepEqual(s.unassessed.sort(), ["Concept D", "Concept E"]);
});

test("all correct: COMPLETE, 100%, MASTERED", () => {
  const s = scoreViva(BANK, allCorrect());
  assert.equal(s.completion, "COMPLETE");
  assert.equal(s.coverage, 100);
  assert.equal(s.accuracy, 100);
  assert.equal(s.mastery, "MASTERED");
  assert.equal(s.needsReview.length, 0);
});

test("all incorrect: COMPLETE, 0%, NEEDS REVIEW", () => {
  const s = scoreViva(BANK, allWrong());
  assert.equal(s.completion, "COMPLETE");
  assert.equal(s.accuracy, 0);
  assert.equal(s.mastery, "NEEDS REVIEW");
  assert.equal(s.mastered.length, 0);
});

test("mixed: 5 of 7 first-try correct is 71.4% and UNDERSTOOD", () => {
  const answers = [1, 2, 3, 4, 5, 6, 7].map((i) => ans(i, i !== 3 && i !== 6));
  const s = scoreViva(BANK, answers);
  assert.equal(s.correct, 5);
  assert.equal(s.incorrect, 2);
  assert.equal(s.accuracy.toFixed(1), "71.4");
  assert.equal(s.mastery, "UNDERSTOOD");
  assert.deepEqual(s.needsReview.sort(), ["Concept B", "Concept E"]);
});

test("reattempt after a mistake: first attempt still counts as incorrect", () => {
  const s = scoreViva(BANK, [ans(1, false, 2, true), ...[2, 3, 4, 5, 6, 7].map((i) => ans(i, true))]);
  assert.equal(s.correct, 6);
  assert.equal(s.incorrect, 1);
  assert.equal(s.resolvedAfterRetry, 1);
  assert.equal(s.reattempts, 1);
  assert.equal(s.accuracy.toFixed(1), "85.7");
});

test("duplicate answer rows for one question are counted once", () => {
  const s = scoreViva(BANK, [ans(1, true), ans(1, false), ans(1, true)]);
  assert.equal(s.answered, 1);
  assert.equal(s.coverage.toFixed(1), "14.3");
});

test("answers to unknown questions are ignored", () => {
  const s = scoreViva(BANK, [{ questionId: "nope", concept: "x", firstCorrect: true, latestCorrect: true, attempts: 1 }]);
  assert.equal(s.answered, 0);
  assert.equal(s.completion, "NOT_STARTED");
});

test("reducer: a duplicate SUBMIT while feedback is showing is ignored", () => {
  let st = createVivaState(BANK);
  st = vivaReducer(st, { type: "SUBMIT", correct: true }, BANK);
  const once = st;
  st = vivaReducer(st, { type: "SUBMIT", correct: true }, BANK);
  assert.equal(st, once);
  assert.equal(st.answers.length, 1);
  assert.equal(st.answers[0].attempts, 1);
});

test("reducer: a retry keeps the first result and counts the reattempt", () => {
  let st = createVivaState(BANK);
  st = vivaReducer(st, { type: "SUBMIT", correct: false }, BANK);
  st = vivaReducer(st, { type: "RETRY" }, BANK);
  st = vivaReducer(st, { type: "SUBMIT", correct: true }, BANK);
  assert.equal(st.answers.length, 1);
  assert.equal(st.answers[0].firstCorrect, false);
  assert.equal(st.answers[0].latestCorrect, true);
  assert.equal(st.answers[0].attempts, 2);
});

test("mastery bands use the configured educational thresholds", () => {
  assert.equal(masteryFor(90), "MASTERED");
  assert.equal(masteryFor(89.9), "UNDERSTOOD");
  assert.equal(masteryFor(70), "UNDERSTOOD");
  assert.equal(masteryFor(69.9), "DEVELOPING");
  assert.equal(masteryFor(50), "DEVELOPING");
  assert.equal(masteryFor(49.9), "NEEDS REVIEW");
});

/* ---------------------------------------- progress records and status */

test("a complete run is stored as history; an incomplete run is not", () => {
  const partial = runFrom([ans(1, true)], "r-partial");
  assert.equal(partial.vivas.length, 0);
  assert.equal(partial.assessmentInProgress["synthetic-experiment"].answered, 1);
  assert.equal(Object.keys(partial.mastery).length, 0);

  const full = runFrom(allCorrect(), "r-full");
  assert.equal(full.vivas.length, 1);
  assert.equal(full.vivas[0].kind, "run");
  assert.equal(full.assessmentInProgress["synthetic-experiment"], undefined);
});

test("a duplicate save of the same complete run is ignored", () => {
  const once = runFrom(allCorrect(), "same-run");
  const twice = applyVivaRun(once, {
    experimentId: "synthetic-experiment",
    runId: "same-run",
    score: scoreViva(BANK, allCorrect()),
    now: baseNow + 5,
  });
  assert.equal(twice, once);
  assert.equal(twice.vivas.length, 1);
});

test("retakes are separate history and never add up concept counts", () => {
  let p = runFrom(allCorrect(), "run-1");
  p = applyVivaRun(p, { experimentId: "synthetic-experiment", runId: "run-2", score: scoreViva(BANK, allWrong()), now: baseNow + 1000 });
  assert.equal(p.vivas.length, 2);
  const conceptA = p.mastery["Concept A"];
  assert.equal(conceptA.attempts, 2, "unique questions in the latest run only");
  assert.equal(conceptA.correctAnswers, 0, "latest run's first attempts");
  assert.equal(conceptA.status, "NEEDS REVIEW");
  assert.equal(latestCompletedRun(p, "synthetic-experiment")?.runId, "run-2");
});

test("a later retake that improves moves a concept back to demonstrated", () => {
  let p = runFrom(allWrong(), "run-a");
  p = applyVivaRun(p, { experimentId: "synthetic-experiment", runId: "run-b", score: scoreViva(BANK, allCorrect()), now: baseNow + 1000 });
  assert.equal(p.mastery["Concept A"].status, "DEMONSTRATED");
  assert.equal(conceptsNeedingReview(p).length, 0);
});

test("experiment status: Result navigation alone is not completion", () => {
  const p: StudentProgress = { ...EMPTY_PROGRESS, experimentStages: { "synthetic-experiment": "result" } };
  assert.equal(experimentStatus(p, "synthetic-experiment"), "IN_PROGRESS");
});

test("experiment status: procedure done with no viva is PROCEDURE_COMPLETED", () => {
  const p = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  assert.equal(experimentStatus(p, "synthetic-experiment"), "PROCEDURE_COMPLETED");
});

test("experiment status: procedure done and an incomplete viva is ASSESSMENT_PENDING", () => {
  let p = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  p = applyVivaRun(p, { experimentId: "synthetic-experiment", runId: "x", score: scoreViva(BANK, [ans(1, true)]), now: baseNow });
  assert.equal(experimentStatus(p, "synthetic-experiment"), "ASSESSMENT_PENDING");
});

test("experiment status: procedure plus complete viva is COMPLETED, and bands map to NEEDS_REVIEW / MASTERED", () => {
  let p = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  p = applyVivaRun(p, { experimentId: "synthetic-experiment", runId: "ok", score: scoreViva(BANK, [1, 2, 3, 4, 5, 6, 7].map((i) => ans(i, i !== 1 && i !== 2 && i !== 3))), now: baseNow });
  assert.equal(experimentStatus(p, "synthetic-experiment"), "COMPLETED");

  let q = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  q = applyVivaRun(q, { experimentId: "synthetic-experiment", runId: "m", score: scoreViva(BANK, allCorrect()), now: baseNow });
  assert.equal(experimentStatus(q, "synthetic-experiment"), "MASTERED");

  let r = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  r = applyVivaRun(r, { experimentId: "synthetic-experiment", runId: "n", score: scoreViva(BANK, allWrong()), now: baseNow });
  assert.equal(experimentStatus(r, "synthetic-experiment"), "NEEDS_REVIEW");
});

test("experiment reset: a new session does not turn a missing viva into completion", () => {
  // Reset clears the bench in the UI but records nothing. Status must not change.
  const p = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  const reset = { ...p, experimentStages: {} };
  assert.equal(experimentStatus(reset, "synthetic-experiment"), "PROCEDURE_COMPLETED");
});

test("experiment reset: procedure completion is recorded once", () => {
  const once = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  assert.equal(applyProcedureCompleted(once, "synthetic-experiment", baseNow + 9), once);
});

test("summary: a bank with no questions never produces a completed assessment", () => {
  const empty: VivaBank = { experimentId: "none", questions: [] };
  const s = scoreViva(empty, []);
  assert.equal(s.completion, "NOT_STARTED");
  const p = applyVivaRun(EMPTY_PROGRESS, { experimentId: "none", runId: "e", score: s, now: baseNow });
  assert.equal(p.vivas.length, 0);
});

/* ------------------------------------------------------ clinical paths */

test("clinical activity: a single stage does not complete the procedure", () => {
  const activity = {
    kind: "MEDICATION_REVIEW",
    stages: [
      { id: "s1", title: "Stage one", choice: { options: [] } },
      { id: "s2", title: "Stage two", choice: { options: [] } },
      { id: "s3", title: "Reading only" },
    ],
  } as unknown as Parameters<typeof activityProcedureStatus>[0];
  const status = activityProcedureStatus(activity, [{ stageId: "s1", correct: true } as never]);
  assert.equal(status.required, 2);
  assert.equal(status.answered, 1);
  assert.equal(status.complete, false);
  assert.deepEqual(status.missing, ["Stage two"]);
});

test("clinical activity: every required stage answered completes the procedure, reading stages excluded", () => {
  const activity = {
    kind: "MEDICATION_REVIEW",
    stages: [
      { id: "s1", title: "Stage one", choice: { options: [] } },
      { id: "s2", title: "Reading only" },
      { id: "s3", title: "Stage three", multi: { options: [] } },
    ],
  } as unknown as Parameters<typeof activityProcedureStatus>[0];
  const status = activityProcedureStatus(activity, [
    { stageId: "s1", correct: false } as never,
    { stageId: "s3", correct: true } as never,
  ]);
  assert.equal(status.complete, true);
  assert.equal(status.required, 2);
});

test("clinical case: unchosen decisions are incomplete, not scored as wrong", () => {
  const cc = { stages: [{ id: "a", title: "A", choice: { options: [] } }, { id: "b", title: "B", choice: { options: [] } }] } as unknown as Parameters<typeof clinicalProcedureStatus>[0];
  assert.equal(clinicalProcedureStatus(cc, { a: "x" }).complete, false);
  assert.equal(clinicalProcedureStatus(cc, { a: "x", b: "y" }).complete, true);
});

test("clinical activity: a viva of one question out of two is INCOMPLETE", () => {
  const twoBank: VivaBank = {
    experimentId: "act",
    questions: [
      { ...BANK.questions[0], id: "a1", concept: "Only" },
      { ...BANK.questions[1], id: "a2", concept: "Only" },
    ],
  };
  const s = scoreViva(twoBank, [{ questionId: "a1", concept: "Only", firstCorrect: true, latestCorrect: true, attempts: 1 }]);
  assert.equal(s.completion, "INCOMPLETE");
  assert.equal(s.mastery, NOT_YET_EVALUATED);
  assert.equal(s.concepts[0].status, NOT_YET_EVALUATED);
});

/* -------------------------------------------------- legacy and missing */

test("legacy: an old inflated viva record is kept but never counted", () => {
  const raw = {
    events: [{ id: "1", type: "experimentCompleted", timestamp: 1, experimentId: "old", label: "Completed" }],
    mastery: { Old: { conceptId: "Old", status: "MASTERED", attempts: 1, correctAnswers: 1, lastUpdated: 1 } },
    vivas: [{ experimentId: "old", mastery: "MASTERED", accuracy: 100, correct: 1, total: 1, needsReview: [], timestamp: 1 }],
    experimentStages: { old: "result" },
  };
  const p = normaliseProgress(raw);
  assert.equal(p.vivas[0].kind, "legacy");
  assert.equal(p.mastery.Old.status, "LEGACY");
  assert.equal(p.mastery.Old.legacy, true);
  assert.equal(verifiedOverallBand(p), null, "no verified mastery from legacy");
  assert.equal(conceptsNeedingReview(p).length, 0);
  assert.equal(experimentStatus(p, "old"), "IN_PROGRESS", "legacy completion is not verified");
  assert.equal(latestCompletedRun(p, "old"), undefined);
});

test("legacy: a newly completed run replaces legacy concept records, history is kept", () => {
  const raw = {
    vivas: [{ experimentId: "synthetic-experiment", mastery: "MASTERED", accuracy: 100, correct: 1, total: 1, needsReview: [], timestamp: 1 }],
    mastery: { "Concept A": { conceptId: "Concept A", status: "MASTERED", attempts: 1, correctAnswers: 1, lastUpdated: 1 } },
  };
  let p = normaliseProgress(raw);
  p = applyVivaRun(p, { experimentId: "synthetic-experiment", runId: "fresh", score: scoreViva(BANK, allWrong()), now: baseNow });
  assert.equal(p.vivas.filter((v) => v.kind === "legacy").length, 1, "legacy history kept");
  assert.equal(p.mastery["Concept A"].legacy, undefined);
  assert.equal(p.mastery["Concept A"].status, "NEEDS REVIEW");
});

test("legacy: malformed storage never throws and yields a safe empty state", () => {
  assert.deepEqual(normaliseProgress(null), EMPTY_PROGRESS);
  assert.deepEqual(normaliseProgress("garbage"), EMPTY_PROGRESS);
  const p = normaliseProgress({ vivas: [null, 5, { nope: true }], mastery: null, events: "x" });
  assert.equal(p.vivas.length, 0);
  assert.equal(p.events.length, 0);
});

test("missing viva bank: lookup returns undefined and nothing is recorded", () => {
  assert.equal(vivaBankFor("does-not-exist"), undefined);
});

/* -------------------------------------- pre-commit scientific conditions */

test("viva mastery is distinct from practical mastery: a perfect viva alone is not MASTERED", () => {
  const p = applyVivaRun(EMPTY_PROGRESS, { experimentId: "synthetic-experiment", runId: "perfect", score: scoreViva(BANK, allCorrect()), now: baseNow });
  assert.equal(latestCompletedRun(p, "synthetic-experiment")?.mastery, "MASTERED", "the viva itself is perfect");
  assert.equal(experimentStatus(p, "synthetic-experiment"), "IN_PROGRESS", "no procedure, so no experiment mastery");
});

test("a perfect viva cannot establish practical mastery when the procedure is incomplete", () => {
  let p = applyVivaRun(EMPTY_PROGRESS, { experimentId: "synthetic-experiment", runId: "perfect2", score: scoreViva(BANK, allCorrect()), now: baseNow });
  p = { ...p, experimentStages: { "synthetic-experiment": "result" } };
  assert.notEqual(experimentStatus(p, "synthetic-experiment"), "MASTERED");
  assert.notEqual(experimentStatus(p, "synthetic-experiment"), "COMPLETED");
});

test("required procedure evidence is needed before the assessment can count toward completion", () => {
  // Procedure recorded, no viva: must stop at PROCEDURE_COMPLETED.
  const p = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  assert.equal(experimentStatus(p, "synthetic-experiment"), "PROCEDURE_COMPLETED");
  assert.equal(latestCompletedRun(p, "synthetic-experiment"), undefined);
});

test("unvalidated calculation evidence is never recorded as success", () => {
  // The engine checks calculation FORMAT only, not the value against a reference.
  // Progress therefore carries no calculation-success field, and a viva score
  // never supplies one. Only procedure and assessment evidence are stored.
  // Teach Back is a self-review store: it is listed here and never counts as evidence.
  const p = applyProcedureCompleted(EMPTY_PROGRESS, "synthetic-experiment", baseNow);
  const keys = Object.keys(p).sort();
  assert.deepEqual(keys, ["assessmentInProgress", "events", "experimentStages", "lastActivity", "mastery", "practicalEvidence", "procedureCompleted", "teachBack", "vivas"].sort());
  assert.ok(!JSON.stringify(p).includes("calculation"), "no calculation success is stored");
});

runAll();
