// Personalised revision: pure rules over one scope's stored progress.
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import { revisionSuggestions, uncreditedReason, type RevisionCatalogue } from "../../src/progress/revision";
import { EMPTY_PROGRESS, type PracticalEvidence, type StudentProgress, type VivaRunRecord } from "../../src/progress/types";

const CATALOGUE: RevisionCatalogue = {
  experiments: [
    { id: "exp-dil", slug: "dilution-slug", title: "Dilution" },
    { id: "exp-tit", slug: "titration-slug", title: "Titration" },
  ],
  questionPrompt: (exp, q) => (exp === "exp-dil" && q === "dq1" ? "What is the aliquot formula?" : undefined),
};

const evidence = (over: Partial<PracticalEvidence> = {}): PracticalEvidence => ({
  experimentId: "exp-dil",
  recordedAt: 1000,
  procedureComplete: true,
  measurementValidated: false,
  calculationValidated: true,
  measurementCode: "measurement-error",
  calculationCode: "correct",
  creditable: false,
  ...over,
});

const run = (over: Partial<VivaRunRecord> = {}): VivaRunRecord =>
  ({
    kind: "run",
    context: "pharmd",
    experimentId: "exp-dil",
    runId: "r1",
    timestamp: 2000,
    completion: "COMPLETE",
    mastery: "UNDERSTOOD",
    practicalCredit: true,
    assigned: 2,
    answered: 2,
    unanswered: 0,
    correct: 1,
    incorrect: 1,
    resolvedAfterRetry: 0,
    reattempts: 0,
    coverage: 100,
    accuracy: 50,
    mastered: [],
    needsReview: [],
    unassessed: [],
    ...over,
  }) as VivaRunRecord;

const withProgress = (over: Partial<StudentProgress>): StudentProgress => ({ ...EMPTY_PROGRESS, ...over });

test("empty store shows no suggestions", () => {
  assert.deepEqual(revisionSuggestions(EMPTY_PROGRESS, "pharmd", CATALOGUE), []);
});

test("an uncredited run is suggested, with a plain reason and a scoped link", () => {
  const p = withProgress({ practicalEvidence: { "exp-dil": evidence() } });
  const items = revisionSuggestions(p, "pharmd", CATALOGUE);
  const practical = items.filter((i) => i.kind === "practical");
  assert.equal(practical.length, 1);
  assert.equal(practical[0].reason, "Last run not credited: measurement error.");
  assert.equal(practical[0].href, "#/lab/experiment/dilution-slug?ctx=pharmd");
});

test("the suggestion goes once a later credited run exists", () => {
  const p = withProgress({
    practicalEvidence: { "exp-dil": evidence() },
    vivas: [run({ timestamp: 3000, practicalCredit: true })],
  });
  assert.equal(revisionSuggestions(p, "pharmd", CATALOGUE).filter((i) => i.kind === "practical").length, 0);
});

test("a credited current attempt removes the suggestion", () => {
  const p = withProgress({
    practicalEvidence: { "exp-dil": evidence({ measurementValidated: true, measurementCode: "correct", creditable: true }) },
  });
  assert.equal(revisionSuggestions(p, "pharmd", CATALOGUE).filter((i) => i.kind === "practical").length, 0);
});

test("reasons name the stored code in plain words", () => {
  assert.equal(uncreditedReason({ measurementCode: "overshot", calculationCode: "correct" }), "Last run not credited: measurement error (endpoint overshot).");
  assert.equal(uncreditedReason({ measurementCode: "correct", calculationCode: "calculation-error" }), "Last run not credited: calculation error.");
  assert.equal(
    uncreditedReason({ measurementCode: "not-endpoint", calculationCode: "invalid-input" }),
    "Last run not credited: measurement error (endpoint not reached) and calculation values not valid."
  );
});

test("a wrong viva answer is suggested by question id, with its bank text", () => {
  const p = withProgress({ vivas: [run({ wrongQuestionIds: ["dq1", "unknown-q"] })] });
  const viva = revisionSuggestions(p, "pharmd", CATALOGUE).filter((i) => i.kind === "viva-question");
  assert.deepEqual(viva.map((i) => i.key), ["viva:exp-dil:dq1"]);
  assert.equal(viva[0].title, "What is the aliquot formula?");
});

test("only the latest complete run counts for viva suggestions", () => {
  const p = withProgress({
    vivas: [
      run({ runId: "old", timestamp: 1000, wrongQuestionIds: ["dq1"] }),
      run({ runId: "new", timestamp: 5000, wrongQuestionIds: [] }),
    ],
  });
  assert.equal(revisionSuggestions(p, "pharmd", CATALOGUE).filter((i) => i.kind === "viva-question").length, 0);
});

test("runs saved before wrong-answer tracking produce no viva suggestions", () => {
  const p = withProgress({ vivas: [run()] });
  assert.equal(revisionSuggestions(p, "pharmd", CATALOGUE).filter((i) => i.kind === "viva-question").length, 0);
});

test("scope separation: another programme's records never appear", () => {
  const p = withProgress({
    practicalEvidence: { "exp-dil": evidence() },
    vivas: [run({ context: "bpharm", wrongQuestionIds: ["dq1"] })],
  });
  const items = revisionSuggestions(p, "pharmd", CATALOGUE);
  assert.equal(items.filter((i) => i.kind === "viva-question").length, 0);
  assert.equal(items.filter((i) => i.kind === "practical").length, 1, "the pharmd evidence still counts in pharmd");
  // Each scope has its own store: general practice starts empty and sees nothing from pharmd.
  assert.equal(revisionSuggestions(EMPTY_PROGRESS, "general-lab", CATALOGUE).length, 0, "general practice sees nothing from pharmd");
});

test("legacy and unassigned records never produce suggestions", () => {
  const p = withProgress({
    vivas: [
      run({ context: undefined, wrongQuestionIds: ["dq1"] }),
      { kind: "legacy", experimentId: "exp-dil", timestamp: 1, completion: "LEGACY", legacyAccuracy: 10, legacyCorrect: 1, legacyTotal: 10, needsReview: [] } as unknown as VivaRunRecord,
    ],
  });
  assert.equal(revisionSuggestions(p, "pharmd", CATALOGUE).filter((i) => i.kind === "viva-question").length, 0);
});

test("a started experiment gets a next-step suggestion, not duplicated with a practical item", () => {
  const started = withProgress({ experimentStages: { "exp-tit": "Calculate" } });
  const next = revisionSuggestions(started, "pharmd", CATALOGUE);
  assert.deepEqual(next.map((i) => [i.kind, i.title]), [["next-step", "Finish the procedure: Titration"]]);

  const both = withProgress({
    experimentStages: { "exp-dil": "Calculate" },
    procedureCompleted: { "exp-dil": 1 },
    practicalEvidence: { "exp-dil": evidence() },
  });
  const items = revisionSuggestions(both, "pharmd", CATALOGUE);
  assert.equal(items.filter((i) => i.experimentId === "exp-dil").length, 1);
  assert.equal(items.find((i) => i.experimentId === "exp-dil")?.kind, "practical");
});

test("suggestions are capped and never invent items", () => {
  const many = Array.from({ length: 30 }, (_, i) => run({ runId: `r${i}`, timestamp: i + 1, wrongQuestionIds: ["dq1", `x${i}`] }));
  const items = revisionSuggestions(withProgress({ vivas: many }), "pharmd", CATALOGUE);
  assert.ok(items.length <= 10);
  const viva = items.filter((i) => i.kind === "viva-question");
  assert.ok(viva.length > 0);
  assert.ok(viva.every((i) => i.title === "What is the aliquot formula?"));
});

runAll();
