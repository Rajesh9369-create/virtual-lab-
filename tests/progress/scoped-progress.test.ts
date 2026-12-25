// Programme-scoped progress: scoping, migration, leakage, legacy exclusion.
import assert from "node:assert/strict";
import { storage } from "./setup-window";
import { test, runAll } from "../security/harness.ts";
import {
  LEGACY_STORAGE_KEY,
  SCOPED_STORAGE_KEY,
  getLegacyProgress,
  getProgress,
  recordEvent,
  recordProcedureCompleted,
  recordStage,
  recordViva,
  reloadProgressStoreForTests,
  resetProgress,
} from "../../src/progress/store";
import { countsTowardCurriculum, scopeFromHash, withScope } from "../../src/progress/scope";
import { parseRoute } from "../../src/router";
import type { VivaScore } from "../../src/engine/viva";

const V1_RAW = JSON.stringify({
  events: [
    { id: "1-1", type: "experimentStarted", timestamp: 1, experimentId: "exp-dilution", label: "Started Dilution" },
    { id: "2-1", type: "topicViewed", timestamp: 2, topicId: "t-1", label: "Explored t" },
  ],
  mastery: {},
  vivas: [],
  assessmentInProgress: {},
  experimentStages: { "exp-dilution": "perform" },
  procedureCompleted: {},
  practicalEvidence: {},
  lastActivity: 2,
});

/** Fresh store from a given storage state, as a page load would see it. */
function freshLoad(seed: Record<string, string>) {
  storage.clear();
  for (const [k, v] of Object.entries(seed)) storage.set(k, v);
  reloadProgressStoreForTests();
}

/* A minimal INCOMPLETE viva score (answered > 0) for the in-progress path. */
const incompleteScore = {
  completion: "INCOMPLETE",
  assigned: 4,
  answered: 2,
  unanswered: 2,
  correct: 1,
  incorrect: 1,
  needsReview: ["Dilution formula"],
  unassessed: [],
} as unknown as VivaScore;

test("an event is recorded only in the scope it was made in", () => {
  freshLoad({});
  recordEvent({ scope: "bpharm", type: "subjectViewed", subjectId: "bp-1", label: "Opened BP subject" });
  assert.equal(getProgress("bpharm").events.length, 1);
  assert.equal(getProgress("pharmd").events.length, 0);
  assert.equal(getProgress("general-lab").events.length, 0);
});

test("every new event records its context", () => {
  freshLoad({});
  recordEvent({ scope: "pharmd", type: "topicViewed", topicId: "pd-topic-1", label: "Explored topic" });
  assert.equal(getProgress("pharmd").events[0].context, "pharmd");
});

test("the same experiment in both programmes stays separate", () => {
  freshLoad({});
  recordStage("bpharm", "exp-dilution", "prepare");
  recordStage("pharmd", "exp-dilution", "observe");
  assert.equal(getProgress("bpharm").experimentStages["exp-dilution"], "prepare");
  assert.equal(getProgress("pharmd").experimentStages["exp-dilution"], "observe");

  recordProcedureCompleted("bpharm", "exp-dilution");
  assert.ok(getProgress("bpharm").procedureCompleted["exp-dilution"] !== undefined);
  assert.equal(getProgress("pharmd").procedureCompleted["exp-dilution"], undefined);
  assert.equal(getProgress("pharmd").events.some((e) => e.type === "procedureCompleted"), false);
});

test("the same experiment's viva attempt stays in its own programme", () => {
  freshLoad({});
  recordViva({ scope: "bpharm", experimentId: "exp-dilution", runId: "r-1", score: incompleteScore });
  assert.ok(getProgress("bpharm").assessmentInProgress["exp-dilution"]);
  assert.equal(getProgress("pharmd").assessmentInProgress["exp-dilution"], undefined);
  assert.equal(getProgress("bpharm").events.find((e) => e.type === "vivaAttempted")?.context, "bpharm");
});

test("general practice never counts toward curriculum coverage", () => {
  freshLoad({});
  recordEvent({ scope: "general-lab", type: "experimentStarted", experimentId: "exp-x", label: "Started" });
  assert.equal(countsTowardCurriculum("general-lab"), false);
  assert.equal(countsTowardCurriculum("legacy"), false);
  assert.equal(countsTowardCurriculum("bpharm"), true);
  assert.equal(getProgress("bpharm").events.length, 0);
  assert.equal(getProgress("pharmd").events.length, 0);
});

test("resetting one programme keeps the others and the legacy records", () => {
  freshLoad({ [LEGACY_STORAGE_KEY]: V1_RAW });
  recordEvent({ scope: "bpharm", type: "subjectViewed", subjectId: "bp-1", label: "a" });
  recordEvent({ scope: "pharmd", type: "subjectViewed", subjectId: "pd-1", label: "b" });
  resetProgress("bpharm");
  assert.equal(getProgress("bpharm").events.length, 0);
  assert.equal(getProgress("pharmd").events.length, 1);
  assert.equal(getLegacyProgress().events.length, 2);
});

test("migration: v1 records move to legacy, unassigned and uncounted", () => {
  freshLoad({ [LEGACY_STORAGE_KEY]: V1_RAW });
  const legacy = getLegacyProgress();
  assert.equal(legacy.events.length, 2);
  assert.ok(legacy.events.every((e) => e.context === undefined));
  assert.equal(getProgress("bpharm").events.length, 0);
  assert.equal(getProgress("pharmd").events.length, 0);
  assert.equal(getProgress("general-lab").events.length, 0);
  assert.equal(getProgress("bpharm").experimentStages["exp-dilution"], undefined);
});

test("migration is non-destructive: the v1 key is left byte-for-byte unchanged", () => {
  freshLoad({ [LEGACY_STORAGE_KEY]: V1_RAW });
  recordEvent({ scope: "bpharm", type: "subjectViewed", subjectId: "bp-1", label: "a" });
  recordStage("pharmd", "exp-dilution", "perform");
  resetProgress("pharmd");
  assert.equal(storage.get(LEGACY_STORAGE_KEY), V1_RAW);
  assert.equal(JSON.parse(storage.get(SCOPED_STORAGE_KEY) as string).version, 2);
});

test("migration runs once: later reloads do not re-import v1 or change legacy", () => {
  freshLoad({ [LEGACY_STORAGE_KEY]: V1_RAW });
  recordEvent({ scope: "pharmd", type: "subjectViewed", subjectId: "pd-1", label: "b" });
  storage.set(LEGACY_STORAGE_KEY, JSON.stringify({ events: [{ id: "x", type: "topicViewed", timestamp: 9, label: "new" }] }));
  reloadProgressStoreForTests();
  assert.equal(getLegacyProgress().events.length, 2);
  assert.equal(getProgress("pharmd").events.length, 1);
});

test("a corrupt v2 value is kept for recovery and the store starts from v1", () => {
  freshLoad({ [LEGACY_STORAGE_KEY]: V1_RAW, [SCOPED_STORAGE_KEY]: "{not json" });
  reloadProgressStoreForTests();
  const backups = Array.from(storage.keys()).filter((k) => k.startsWith(`${SCOPED_STORAGE_KEY}.corrupt-`));
  assert.equal(backups.length, 1);
  assert.equal(storage.get(backups[0]), "{not json");
  assert.equal(getLegacyProgress().events.length, 2);
});

test("launch context is read from ?ctx= and never guessed", () => {
  assert.equal(scopeFromHash("#/lab/experiment/x?ctx=bpharm"), "bpharm");
  assert.equal(scopeFromHash("#/lab/experiment/x?ctx=pharmd"), "pharmd");
  assert.equal(scopeFromHash("#/lab/experiment/x?ctx=general-lab"), "general-lab");
  assert.equal(scopeFromHash("#/lab/experiment/x?ctx=legacy"), "legacy");
  assert.equal(scopeFromHash("#/lab/experiment/x"), null);
  assert.equal(scopeFromHash("#/lab/experiment/x?ctx=elsewhere"), null);
  assert.equal(withScope("/progress", "pharmd"), "/progress?ctx=pharmd");
});

test("the router matches the path without the launch query", () => {
  assert.equal(parseRoute("#/lab/experiment/x?ctx=bpharm"), "/lab/experiment/x");
  assert.equal(parseRoute("#/progress?ctx=legacy"), "/progress");
  assert.equal(parseRoute("#main"), null);
});

runAll();
