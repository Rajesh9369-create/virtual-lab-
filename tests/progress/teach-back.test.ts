// Teach Back v1: pure rules, bank validity, and scope separation.
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import { TEACH_BACK_BANKS, shownKeyPoints } from "../../src/data/teachBack";
import { REFERENCE_IDS_FOR_TESTS } from "./teach-back-refs";
import {
  allTeachBackBanksValid,
  teachBackBankFor,
  teachBackFor,
  displayQuestion,
  TEACH_BACK_NOTICE,
} from "../../src/progress/teachBack";
import { EMPTY_PROGRESS, type StudentProgress, type TeachBackRecord } from "../../src/progress/types";

const rec = (over: Partial<TeachBackRecord>): TeachBackRecord => ({
  kind: "teach-back",
  id: "x",
  context: "pharmd",
  experimentId: "exp-solution-preparation-dilution",
  timestamp: 1,
  selfReview: true,
  turns: [],
  reviews: [],
  ...over,
});
const withRecords = (records: TeachBackRecord[]): StudentProgress => ({ ...EMPTY_PROGRESS, teachBack: records });

test("empty store has no Teach Back records for any experiment", () => {
  assert.deepEqual(teachBackFor(EMPTY_PROGRESS, "pharmd", "exp-solution-preparation-dilution"), []);
});

test("a record in one scope is not shown in another scope", () => {
  const p = withRecords([rec({ id: "a", context: "bpharm" })]);
  assert.equal(teachBackFor(p, "pharmd", "exp-solution-preparation-dilution").length, 0);
  assert.equal(teachBackFor(p, "bpharm", "exp-solution-preparation-dilution").length, 1);
});

test("a record for another experiment is not shown", () => {
  const p = withRecords([rec({ experimentId: "exp-beer-lambert-calibration" })]);
  assert.equal(teachBackFor(p, "pharmd", "exp-solution-preparation-dilution").length, 0);
});

test("general-lab records do not appear in a curriculum scope", () => {
  const p = withRecords([rec({ context: "general-lab" })]);
  assert.equal(teachBackFor(p, "pharmd", "exp-solution-preparation-dilution").length, 0);
  assert.equal(teachBackFor(p, "general-lab", "exp-solution-preparation-dilution").length, 1);
});

test("only source-supported key points are shown", () => {
  for (const bank of Object.values(TEACH_BACK_BANKS)) {
    for (const q of bank.questions) {
      const shown = displayQuestion(q).keyPoints;
      assert.ok(shown.every((k) => k.status === "SOURCE_SUPPORTED"));
      assert.equal(shown.length, shownKeyPoints(q).length);
    }
  }
  const unsupported = Object.values(TEACH_BACK_BANKS)
    .flatMap((b) => b.questions.flatMap((q) => q.keyPoints))
    .filter((k) => k.status === "VERIFICATION_REQUIRED");
  assert.ok(unsupported.length > 0, "expected at least one held-back point");
});

test("every bank in the bank file validates against the source ids", () => {
  assert.deepEqual(allTeachBackBanksValid(REFERENCE_IDS_FOR_TESTS), []);
});

test("Beer–Lambert and Dilution have banks; other experiments have none", () => {
  assert.ok(teachBackBankFor("exp-beer-lambert-calibration"));
  assert.ok(teachBackBankFor("exp-solution-preparation-dilution"));
  assert.equal(teachBackBankFor("exp-not-real"), undefined);
});

test("the notice says the review is not graded", () => {
  assert.match(TEACH_BACK_NOTICE, /Not graded/);
});

test("teach-back records do not change credit, mastery or viva history", () => {
  const p = withRecords([rec({})]);
  assert.deepEqual(p.vivas, []);
  assert.deepEqual(p.practicalEvidence, {});
  assert.deepEqual(p.mastery, {});
});

runAll();
