/* Definition-validator tests. Fixtures here are TEST DATA ONLY and are never
 * loaded into the application. Run with: node tests/framework/run.mjs */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import { validateDefinition } from "../../src/engine/framework/validate.ts";
import type { ExperimentDefinition } from "../../src/engine/framework/types.ts";
import { BEER_LAMBERT_DEFINITION } from "../../src/data/beerLambert.ts";
import { PRESENTATION } from "../../src/data/presentation.ts";

const clone = (): ExperimentDefinition => JSON.parse(JSON.stringify(BEER_LAMBERT_DEFINITION));
const codes = (d: ExperimentDefinition, p = PRESENTATION) => validateDefinition(d, p).map((e) => e.code);

test("the Beer–Lambert definition is valid", () => {
  assert.deepEqual(validateDefinition(BEER_LAMBERT_DEFINITION), []);
});

test("missing experiment source status is rejected", () => {
  const d = clone() as unknown as { source: { status?: string } };
  delete d.source.status;
  assert.ok(codes(d as unknown as ExperimentDefinition).includes("MISSING_SOURCE_STATUS"));
});

test("a source without a status is rejected", () => {
  const d = clone();
  (d.sources[0] as unknown as { status?: string }).status = undefined;
  assert.ok(codes(d).includes("MISSING_SOURCE_STATUS"));
});

test("a viva question without a source status is rejected", () => {
  const d = clone();
  (d.viva[0].question as { sourceStatus?: string }).sourceStatus = undefined;
  assert.ok(codes(d).includes("VIVA_MISSING_SOURCE_STATUS"));
});

test("a step without gating information is rejected", () => {
  const d = clone();
  (d.steps[2] as unknown as { gating?: unknown }).gating = undefined;
  assert.ok(codes(d).includes("STEP_NO_GATING"));
});

test("a step with incomplete gating (no animation flag) is rejected", () => {
  const d = clone();
  (d.steps[1].gating as unknown as { blockWhileAnimating?: unknown }).blockWhileAnimating = undefined;
  assert.ok(codes(d).includes("STEP_NO_GATING"));
});

test("a step that depends on a later step is rejected", () => {
  const d = clone();
  d.steps[0].gating.prerequisites = ["bl-concept"];
  assert.ok(codes(d).includes("STEP_NO_GATING"));
});

test("a credit rule that bypasses the practical-evidence gate is rejected", () => {
  const d = clone();
  (d.credit as unknown as { gate: string }).gate = "none";
  assert.ok(codes(d).includes("CREDIT_BYPASS"));
});

test("a credit rule without typed answers is rejected", () => {
  const d = clone();
  d.credit.typedAnswersRequired = false;
  assert.ok(codes(d).includes("CREDIT_BYPASS"));
});

test("a credit rule that omits a gate requirement is rejected", () => {
  const d = clone();
  d.credit.requires = ["procedureComplete", "measurementValidated"];
  assert.ok(codes(d).includes("CREDIT_BYPASS"));
});

test("duplicate ids are rejected", () => {
  const d = clone();
  d.observations[1].id = d.observations[0].id;
  assert.ok(codes(d).includes("DUPLICATE_ID"));
});

test("an id reused across collections is rejected", () => {
  const d = clone();
  d.measurementChecks[0].id = d.steps[0].id;
  assert.ok(codes(d).includes("DUPLICATE_ID"));
});

test("a course link in general-lab scope is rejected", () => {
  const d = clone();
  d.launch.courseLinks = ["bp-some-course"];
  assert.ok(codes(d).includes("LAUNCH_SCOPE"));
});

test("an unimplemented arithmetic check is rejected", () => {
  const d = clone();
  (d.calculations[0].arithmetic as unknown as { check: string }).check = "made-up-check";
  assert.ok(codes(d).includes("UNKNOWN_CHECK"));
});

test("a viva question that cites no source is rejected", () => {
  const d = clone();
  d.viva[0].sourceIds = [];
  assert.ok(codes(d).includes("UNKNOWN_REFERENCE"));
});

test("a missing presentation entry is rejected", () => {
  const d = clone();
  d.presentationId = "exp-not-registered";
  assert.ok(codes(d).includes("PRESENTATION_MISSING"));
});

test("a record that is not available cannot be listed", () => {
  const d = clone();
  d.status = "IN_DEVELOPMENT";
  const registry = { [d.presentationId]: { kind: "educational-simulation" as const, visibility: "listed" as const } };
  assert.ok(codes(d, registry).includes("LISTED_BEFORE_AVAILABLE"));
});

runAll();
