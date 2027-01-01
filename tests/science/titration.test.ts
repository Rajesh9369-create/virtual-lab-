/* Acid–base titration scientific regression tests.
 * Expected values were computed independently (a separate Python calculation
 * of the strong acid / strong base charge balance with Kw = 1e-14 at 25 °C),
 * not taken from the code under test. Run with: node tests/science/run.mjs */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import {
  CONTROL_RESOLUTION_ML,
  EDUCATIONAL_TOLERANCE,
  assessTitrationCalculation,
  deriveTitration,
  equivalenceVolume,
  indicatorBasicFraction,
  indicatorEndpointVolume,
  pHAtVolume,
  pHFromExcess,
  quantiseVolume,
  repeatTitrationActions,
  titrationActions,
  titrationCurve,
  TITRATION_KEYS,
  type TitrationView,
} from "../../src/engine/titration.ts";
import {
  createSimulationState,
  simulationReducer,
  type SimulationState,
} from "../../src/engine/simulation.ts";
import type { Interaction, TitrationModel } from "../../src/engine/types.ts";
import { TITRATION_EXPERIMENT } from "../../src/data/experiments.ts";

const near = (actual: number, expected: number, tol = 1e-4) =>
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `expected ${expected} ± ${tol}, got ${actual}`
  );

function titrationModel(): TitrationModel {
  const sim = TITRATION_EXPERIMENT.simulation;
  if (!sim || sim.kind !== "titration") throw new Error("no titration model");
  return sim.model;
}
const model = titrationModel();

/** A simulation state with the given delivered volume and step flags. */
function stateWith(
  delivered: number,
  flags: Partial<Record<string, boolean>> = {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
  },
  extra: Partial<SimulationState> = {}
): SimulationState {
  const base = createSimulationState(TITRATION_EXPERIMENT);
  return {
    ...base,
    values: { ...base.values, [TITRATION_KEYS.delivered]: delivered },
    flags: { ...base.flags, ...flags } as SimulationState["flags"],
    ...extra,
  };
}

const interaction = (id: string, type = "adjust"): Interaction =>
  ({ id, type, targetId: "app-burette", label: id }) as Interaction;

function apply(state: SimulationState, actions: ReturnType<typeof titrationActions>) {
  return actions.reduce((s, a) => simulationReducer(s, a), state);
}

/* ------------------------------------------------------ Initial state */
test("initial state: no aliquot means no pH, empty phase, clear flask", () => {
  const view = deriveTitration(model, createSimulationState(TITRATION_EXPERIMENT));
  assert.equal(view.pH, null);
  assert.equal(view.phase, "empty");
  assert.equal(view.finished, false);
  assert.equal(view.delivered, 0);
});

test("constants: 1:1 equivalence at 10.00 mL, control resolution 0.01 mL", () => {
  near(equivalenceVolume(model), 10, 1e-12);
  assert.equal(CONTROL_RESOLUTION_ML, 0.01);
  assert.equal(model.dropVolume, CONTROL_RESOLUTION_ML);
  assert.equal(TITRATION_EXPERIMENT.steps[6].interactions[0].range?.step, CONTROL_RESOLUTION_ML);
});

/* ------------------------------------------- Approach to and at equivalence */
test("pH approaching equivalence matches independent values", () => {
  near(pHAtVolume(model, 0), 1.0, 1e-4);
  near(pHAtVolume(model, 5), 1.4771, 1e-4);
  near(pHAtVolume(model, 9.9), 3.2989, 1e-4);
  near(pHAtVolume(model, 9.99), 4.3008, 1e-4);
});

test("pH at equivalence is 7.00 at 25 °C (strong acid / strong base)", () => {
  near(pHAtVolume(model, 10), 7.0, 1e-9);
  near(pHFromExcess(0), 7.0, 1e-9);
});

test("pH after equivalence matches independent values", () => {
  near(pHAtVolume(model, 11), 11.6778, 1e-4);
  near(pHAtVolume(model, 25), 12.632, 1e-3);
});

/* ------------------------------------------ Indicator transition consistency */
test("indicator: basic fraction is 0.5 at pKa and matches Henderson–Hasselbalch", () => {
  near(indicatorBasicFraction(9.3, 9.3), 0.5, 1e-12);
  near(indicatorBasicFraction(8.3, 9.3), 0.0909091, 1e-6);
  near(indicatorBasicFraction(10.0, 9.3), 0.8336625, 1e-6);
});

test("indicator colour follows the calculated pH, not delivered volume", () => {
  const view = deriveTitration(model, stateWith(10.01));
  near(view.pH as number, 9.6988, 1e-4);
  near(view.basicFraction, indicatorBasicFraction(view.pH as number, model.indicator.pKa), 1e-12);
  assert.equal(view.colour, `rgba(217, 107, 160, ${0.9 * view.basicFraction})`);
  assert.equal(view.phase, "endpoint");
});

test("phase boundaries follow the transition range 8.3–10.0", () => {
  assert.equal(deriveTitration(model, stateWith(9.99)).phase, "acidic");
  assert.equal(deriveTitration(model, stateWith(10.01)).phase, "endpoint");
  assert.equal(deriveTitration(model, stateWith(10.02)).phase, "endpoint");
  assert.equal(deriveTitration(model, stateWith(10.03)).phase, "overshot");
});

test("without the indicator the flask stays colourless and is not finished", () => {
  const view = deriveTitration(model, stateWith(10.5, { [TITRATION_KEYS.aliquotAdded]: true }));
  assert.equal(view.colour, "rgba(228, 236, 238, 0.45)");
  assert.equal(view.finished, false);
});

/* ----------------------------------------------------------- Overshoot */
test("overshoot: 10.03 mL is past the transition range (pH 10.1754)", () => {
  const view = deriveTitration(model, stateWith(10.03));
  near(view.pH as number, 10.1754, 1e-4);
  assert.equal(view.phase, "overshot");
  assert.equal(view.finished, true);
  near(pHAtVolume(model, 10.05), 10.3969, 1e-4);
});

/* -------------------------------------- Resolution and endpoint reachability */
test("indicator endpoint is reachable on the 0.01 mL control grid at 10.01 mL", () => {
  assert.equal(indicatorEndpointVolume(model), 10.01);
});

test("the exact pH 8.3 crossing is at 10.000398 mL (full charge balance), before the first reachable step", () => {
  /* Independent bisection of the full charge balance (water term included). */
  const exact = 10.000398058010875;
  assert.ok(exact < 10.01);
  near(pHAtVolume(model, exact), 8.3, 1e-6);
});

test("a 0.05 mL control would NOT reach the transition range (skips to pH 10.40)", () => {
  const phs = [10.0, 10.05].map((v) => pHAtVolume(model, v));
  assert.ok(phs[0] < 8.3, "10.00 mL is still colourless");
  assert.ok(phs[1] > 10.0, "10.05 mL is already above the transition range");
  near(phs[1], 10.3969, 1e-4);
});

test("quantiseVolume snaps to the control resolution and removes float noise", () => {
  assert.equal(quantiseVolume(10.004), 10);
  assert.equal(quantiseVolume(10.006), 10.01);
  assert.equal(quantiseVolume(0.1 + 0.2), 0.3);
});

/* -------------------------------------------------- Graph–numerical agreement */
test("the plotted curve equals the numerical pH at every sample", () => {
  const curve = titrationCurve(model, 25, 200);
  for (const p of curve) near(p.pH, pHAtVolume(model, p.volume), 1e-12);
  const sampleAt = (v: number) => curve.find((p) => Math.abs(p.volume - v) < 1e-9);
  near(sampleAt(5)?.pH as number, 1.4771, 1e-4);
});

test("the view pH at a delivered volume equals the curve pH", () => {
  for (const v of [5, 9.99, 10, 10.01, 12]) {
    const view = deriveTitration(model, stateWith(v));
    near(view.pH as number, pHAtVolume(model, v), 1e-12);
  }
});

/* -------------------------------------------------------- Reading validation */
test("impossible burette settings are rejected (NaN, negative, above capacity)", () => {
  const s = stateWith(0, {});
  for (const bad of [Number.NaN, -0.01, 50.01]) {
    assert.deepEqual(titrationActions(interaction("tit-titrate"), bad, s, model), []);
  }
  assert.deepEqual(titrationActions(interaction("tit-titrate"), undefined, s, model), []);
});

test("a final reading before the endpoint is rejected and completes nothing", () => {
  const s = stateWith(5, {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
    [TITRATION_KEYS.initialRead]: true,
  });
  assert.deepEqual(titrationActions(interaction("tit-record-final", "press"), undefined, s, model), []);
});

test("a final reading below the initial reading is rejected", () => {
  const s = stateWith(10.01, {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
    [TITRATION_KEYS.initialRead]: true,
  }, {
    observations: [
      { id: "obs-initial-reading", label: "Initial", value: 12, unit: "mL", kind: "quantitative", origin: "simulation" },
    ] as SimulationState["observations"],
  });
  assert.deepEqual(titrationActions(interaction("tit-record-final", "press"), undefined, s, model), []);
});

/* ---------------------------------------------------- Stale-observation risk */
test("a final reading taken from the latest state records the latest volume", () => {
  const latest = stateWith(10.01, {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
    [TITRATION_KEYS.initialRead]: true,
  });
  const after = apply(latest, titrationActions(interaction("tit-record-final", "press"), undefined, latest, model));
  const final = after.observations.find((o) => o.id === "obs-final-reading");
  const used = after.observations.find((o) => o.id === "obs-volume-used");
  assert.equal(final?.value, 10.01);
  assert.equal(used?.value, 10.01);
});

test("a stale state (before the endpoint) cannot produce a final reading", () => {
  const stale = stateWith(0, {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
    [TITRATION_KEYS.initialRead]: true,
  });
  assert.deepEqual(titrationActions(interaction("tit-record-final", "press"), undefined, stale, model), []);
});

test("colour observation is written once, at the first endpoint, and never overwritten", () => {
  let s = stateWith(10.01, { [TITRATION_KEYS.aliquotAdded]: true, [TITRATION_KEYS.indicatorAdded]: true });
  s = apply(s, titrationActions(interaction("tit-titrate"), 10.01, s, model));
  const first = s.observations.find((o) => o.id === "obs-colour")?.value;
  assert.equal(first, "Transition range — endpoint");
  s = apply(s, titrationActions(interaction("tit-titrate"), 10.5, s, model));
  assert.equal(s.observations.find((o) => o.id === "obs-colour")?.value, first);
});

/* ----------------------------------------------------- Reset and repeat */
test("repeat clears delivery, readings and the colour observation", () => {
  let s = stateWith(10.01, {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
    [TITRATION_KEYS.initialRead]: true,
  });
  s = apply(s, titrationActions(interaction("tit-record-final", "press"), undefined, s, model));
  s = apply(s, repeatTitrationActions());
  assert.equal(s.values[TITRATION_KEYS.delivered], 0);
  assert.equal(s.flags[TITRATION_KEYS.finalRead], false);
  for (const id of ["obs-final-reading", "obs-volume-used", "obs-colour"]) {
    assert.equal(s.observations.find((o) => o.id === id)?.value, null, id);
  }
});

test("after repeat, a new endpoint writes a fresh colour observation", () => {
  let s = stateWith(10.01, { [TITRATION_KEYS.aliquotAdded]: true, [TITRATION_KEYS.indicatorAdded]: true });
  s = apply(s, titrationActions(interaction("tit-titrate"), 10.01, s, model));
  s = apply(s, repeatTitrationActions());
  assert.equal(s.observations.find((o) => o.id === "obs-colour")?.value, null);
  s = apply(s, titrationActions(interaction("tit-titrate"), 10.02, s, model));
  assert.equal(s.observations.find((o) => o.id === "obs-colour")?.value, "Transition range — endpoint");
});

/* ------------------------------------------ Calculation: correct and incorrect */
test("correct calculation from the endpoint readings: 0.1 × 10.01 ÷ 10 = 0.1001 mol/L", () => {
  const r = assessTitrationCalculation({
    studentAnswer: 0.1001,
    volumeUsed: 10.01,
    aliquotVolume: 10,
    titrantConcentration: 0.1,
    referenceConcentration: 0.1,
  });
  assert.equal(r.code, "correct");
  near(r.expectedFromReadings as number, 0.1001, 1e-12);
});

test("arithmetic error is flagged as a calculation error, not a measurement error", () => {
  const r = assessTitrationCalculation({
    studentAnswer: 0.2,
    volumeUsed: 10.01,
    aliquotVolume: 10,
    titrantConcentration: 0.1,
    referenceConcentration: 0.1,
  });
  assert.equal(r.code, "calculation-error");
});

test("overshot readings are a measurement error when the arithmetic is right", () => {
  const r = assessTitrationCalculation({
    studentAnswer: 0.105,
    volumeUsed: 10.5,
    aliquotVolume: 10,
    titrantConcentration: 0.1,
    referenceConcentration: 0.1,
  });
  assert.equal(r.code, "measurement-error");
  near(r.relativeMeasurementError as number, 0.05, 1e-12);
});

test("both errors are reported together", () => {
  const r = assessTitrationCalculation({
    studentAnswer: 0.3,
    volumeUsed: 10.5,
    aliquotVolume: 10,
    titrantConcentration: 0.1,
    referenceConcentration: 0.1,
  });
  assert.equal(r.code, "calculation-and-measurement-error");
});

test("educational tolerance is 1 % and is not a pharmacopoeial limit", () => {
  near(EDUCATIONAL_TOLERANCE, 0.01, 0);
  const within = assessTitrationCalculation({
    studentAnswer: 0.1009,
    volumeUsed: 10.09,
    aliquotVolume: 10,
    titrantConcentration: 0.1,
    referenceConcentration: 0.1,
  });
  assert.equal(within.code, "correct");
});

/* ------------------------------------------------ Invalid numeric inputs */
test("missing values are incomplete; invalid values are rejected", () => {
  const base = { studentAnswer: 0.1, volumeUsed: 10, aliquotVolume: 10, titrantConcentration: 0.1, referenceConcentration: 0.1 };
  assert.equal(assessTitrationCalculation({ ...base, studentAnswer: null }).code, "incomplete");
  assert.equal(assessTitrationCalculation({ ...base, volumeUsed: null }).code, "incomplete");
  assert.equal(assessTitrationCalculation({ ...base, aliquotVolume: 0 }).code, "invalid-input");
  assert.equal(assessTitrationCalculation({ ...base, volumeUsed: -1 }).code, "invalid-input");
  assert.equal(assessTitrationCalculation({ ...base, studentAnswer: Number.NaN }).code, "invalid-input");
  assert.equal(assessTitrationCalculation({ ...base, titrantConcentration: Number.POSITIVE_INFINITY }).code, "invalid-input");
});

/* ---------------------------------------------- Assessment evidence integrity */
test("an invalid final reading completes no procedure step", () => {
  const s = stateWith(5, {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
    [TITRATION_KEYS.initialRead]: true,
  });
  const actions = titrationActions(interaction("tit-record-final", "press"), undefined, s, model);
  assert.equal(actions.some((a) => a.type === "COMPLETE_ACTION"), false);
});

test("an overshot titration cannot record a final reading or complete the step", () => {
  const s = stateWith(10.5, {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
    [TITRATION_KEYS.initialRead]: true,
  });
  assert.equal(deriveTitration(model, s).phase, "overshot");
  assert.deepEqual(titrationActions(interaction("tit-record-final", "press"), undefined, s, model), []);
});

test("after an overshoot, repeat then a valid endpoint can be recorded", () => {
  let s = stateWith(10.5, {
    [TITRATION_KEYS.aliquotAdded]: true,
    [TITRATION_KEYS.indicatorAdded]: true,
    [TITRATION_KEYS.initialRead]: true,
  });
  s = apply(s, repeatTitrationActions());
  s = { ...s, values: { ...s.values, [TITRATION_KEYS.delivered]: 0 } };
  s = apply(s, titrationActions(interaction("tit-titrate"), 10.01, s, model));
  s = apply(s, titrationActions(interaction("tit-record-final", "press"), undefined, s, model));
  assert.equal(s.observations.find((o) => o.id === "obs-volume-used")?.value, 10.01);
});

test("a valid endpoint reading completes the endpoint step once", () => {
  const s = stateWith(10.01);
  const actions = titrationActions(interaction("tit-titrate"), 10.01, s, model);
  assert.equal(actions.filter((a) => a.type === "COMPLETE_ACTION").length, 1);
});

/* Keep the view type referenced so the import is not tree-shaken away in review. */
const _typed: TitrationView | null = null;
void _typed;

runAll();
