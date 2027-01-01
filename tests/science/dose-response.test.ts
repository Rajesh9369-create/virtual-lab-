/* Dose–response scientific regression tests.
 * Expected values are computed independently from the Emax (Hill) equation
 *   E = Emax · C^h / (EC50'^h + C^h),  EC50' = EC50 · (1 + [B]/Kb)
 * with Kb = 1 (illustrative, NON_IP_EDUCATIONAL). They are hard-coded numbers,
 * not outputs of the code under test.
 * Run with: node tests/science/run.mjs */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import {
  DR_KB,
  DR_OBSERVATION_IDS,
  apparentEc50,
  doseResponseCurve,
  doseResponseIsStale,
  doseResponseParamsFrom,
  effect,
  isValidDoseResponse,
  occupancy,
  recordDoseResponse,
} from "../../src/engine/pharmacology.ts";
import { evaluateCalculation, type CalculationInput } from "../../src/engine/calculations.ts";
import {
  bindReset,
  createSimulationState,
  simulationReducer,
  type SimulationState,
} from "../../src/engine/simulation.ts";
import { DOSE_RESPONSE_SIMULATION } from "../../src/data/simulations.ts";

const near = (actual: number, expected: number, tol = 1e-4) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected}, got ${actual}`);

/* Slider values as the learner sets them (concentration is log10). */
const sliders = (over: Partial<Record<"logC" | "ec50" | "emax" | "hill" | "antagonist", number>> = {}) => ({
  "dr-concentration": over.logC ?? 0,
  "dr-ec50": over.ec50 ?? 1,
  "dr-emax": over.emax ?? 100,
  "dr-hill": over.hill ?? 1,
  "dr-antagonist": over.antagonist ?? 0,
});

const obsMap = (records: ReadonlyArray<{ id: string; value: unknown }> | null) =>
  Object.fromEntries((records ?? []).map((r) => [r.id, r.value]));

/* The calculation's inputs, built the same way the Calculate stage builds them:
   each input with fromObservationId takes the recorded observation value. */
function calcFromRecording(records: ReadonlyArray<{ id: string; value: unknown }>) {
  const def = DOSE_RESPONSE_SIMULATION.calculations[0];
  const map = obsMap(records) as Record<string, unknown>;
  const inputs: CalculationInput[] = def.inputs.map((input) => {
    const v = input.fromObservationId ? map[input.fromObservationId] : undefined;
    return {
      id: input.id,
      label: input.label,
      value: typeof v === "number" ? v : null,
      unit: input.unit,
      origin: input.fromObservationId ? "simulation" : "manual",
    };
  });
  return evaluateCalculation(def, inputs);
}

/* ------------------------------------------------ 1. the model itself */

test("below EC50: C=0.1, EC50=1, Emax=100, h=1 gives 9.0909", () => {
  const p = doseResponseParamsFrom(sliders({ logC: -1 }));
  near(effect(p), 9.090909, 1e-5);
});

test("equal to EC50 without antagonist gives Emax/2 (50%)", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: 0 }))), 50, 1e-9);
});

test("above EC50: C=10 gives 90.909", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: 1 }))), 90.909091, 1e-5);
});

test("far above EC50: C=100 gives 99.0099", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: 2 }))), 99.009901, 1e-5);
});

test("Emax scales the response: Emax=60, C=10 gives 54.545", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: 1, emax: 60 }))), 54.545455, 1e-5);
});

test("Hill h=2: C=10, EC50=1 gives 99.0099", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: 1, hill: 2 }))), 99.009901, 1e-5);
});

test("Hill h=0.5: C=10, EC50=1 gives 75.9747", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: 1, hill: 0.5 }))), 75.974693, 1e-5);
});

test("Hill h=3: C=0.5, EC50=2 gives 1.5385", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: Math.log10(0.5), ec50: 2, hill: 3 }))), 1.538462, 1e-5);
});

test("antagonist: EC50'=2 with Kb=1, C=10 gives 83.333", () => {
  assert.equal(DR_KB, 1);
  near(effect(doseResponseParamsFrom(sliders({ logC: 1, antagonist: 1 }))), 83.333333, 1e-4);
});

test("antagonist: EC50'=4 with Kb=1, C=10 gives 71.4286", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: 1, antagonist: 3 }))), 71.428571, 1e-4);
});

test("antagonist shift: at C=EC50' the response is Emax/2 (C=2, antagonist=1)", () => {
  near(effect(doseResponseParamsFrom(sliders({ logC: Math.log10(2), antagonist: 1 }))), 50, 1e-9);
});

test("antagonist with EC50=2, h=2, C=10: EC50'=4 gives 73.5294", () => {
  near(
    effect(doseResponseParamsFrom(sliders({ logC: 1, ec50: 2, hill: 2, antagonist: 2 }))),
    73.529412,
    1e-4
  );
});

test("apparent EC50 follows EC50·(1 + antagonist/Kb)", () => {
  near(apparentEc50(doseResponseParamsFrom(sliders({ antagonist: 3 }))), 4, 1e-12);
});

test("zero concentration gives zero response", () => {
  near(effect({ concentration: 0, emax: 100, ec50: 1, hill: 1, antagonist: 0, kb: 1 }), 0, 1e-12);
});

test("occupancy and response share the same functional form", () => {
  const p = doseResponseParamsFrom(sliders({ logC: 1, emax: 80 }));
  near(effect(p), 80 * occupancy(p), 1e-9);
});

test("the curve samples agree with the point function", () => {
  const p = doseResponseParamsFrom(sliders({ logC: 0, antagonist: 2, hill: 1.5 }));
  const curve = doseResponseCurve(p, -3, 3, 60);
  for (const pt of curve) near(pt.effect, effect({ ...p, concentration: pt.concentration }), 1e-9);
});

/* ------------------------------------------ 2. concentration mapping */

test("log slider -3..3 maps to concentration 0.001..1000", () => {
  near(doseResponseParamsFrom(sliders({ logC: -3 })).concentration, 0.001, 1e-12);
  near(doseResponseParamsFrom(sliders({ logC: 3 })).concentration, 1000, 1e-9);
});

test("REPORTED DEFECT: recorded concentration is the actual concentration, not log10 or EC50", () => {
  const records = recordDoseResponse(sliders({ logC: 1, ec50: 1 }));
  assert.ok(records);
  const m = obsMap(records);
  near(m[DR_OBSERVATION_IDS.concentration] as number, 10, 1e-9);
  near(m[DR_OBSERVATION_IDS.ec50] as number, 1, 1e-12);
});

/* ------------------------------------- 3. record, calculation, agreement */

test("REPORTED DEFECT: calculation at C=10, EC50=1 gives 90.91, not the EC50-derived 50", () => {
  const records = recordDoseResponse(sliders({ logC: 1, ec50: 1 }));
  assert.ok(records);
  const result = calcFromRecording(records);
  assert.equal(result.computed, true);
  near(result.value as number, 90.91, 1e-9);
});

test("calculation uses Hill: C=10, EC50=1, h=2 gives 99.01 (before: ignored, gave 50)", () => {
  const r = calcFromRecording(recordDoseResponse(sliders({ logC: 1, hill: 2 })) ?? []);
  near(r.value as number, 99.01, 1e-9);
});

test("calculation uses Emax: Emax=60, C=10 gives 54.55", () => {
  const r = calcFromRecording(recordDoseResponse(sliders({ logC: 1, emax: 60 })) ?? []);
  near(r.value as number, 54.55, 1e-9);
});

test("calculation applies the antagonist shift: C=10, antagonist=1 gives 83.33", () => {
  const r = calcFromRecording(recordDoseResponse(sliders({ logC: 1, antagonist: 1 })) ?? []);
  near(r.value as number, 83.33, 1e-9);
});

test("calculation at C=EC50 without antagonist gives 50.00", () => {
  const r = calcFromRecording(recordDoseResponse(sliders({ logC: 0 })) ?? []);
  near(r.value as number, 50, 1e-9);
});

test("observation, calculation and curve agree for the same recording", () => {
  const values = sliders({ logC: 0.5, ec50: 2, emax: 75, hill: 1.3, antagonist: 0.7 });
  const records = recordDoseResponse(values);
  assert.ok(records);
  const recordedResponse = obsMap(records)[DR_OBSERVATION_IDS.response] as number;
  const calc = calcFromRecording(records).value as number;
  const p = doseResponseParamsFrom(values);
  near(recordedResponse, Number(effect(p).toPrecision(4)), 1e-12);
  near(calc, recordedResponse, 1e-9);
  const onCurve = doseResponseCurve(p, 0.5, 0.5, 1)[0].effect;
  near(onCurve, effect(p), 1e-9);
});

test("calculation output is 4 significant figures and the observation matches it", () => {
  const r = calcFromRecording(recordDoseResponse(sliders({ logC: 1 })) ?? []);
  assert.equal(String(r.value), "90.91");
});

/* ------------------------------------------ 4. invalid and empty input */

test("invalid state: EC50 of 0 is rejected and nothing is recorded", () => {
  assert.equal(recordDoseResponse(sliders({ ec50: 0 })), null);
});

test("invalid state: Hill of 0 is rejected", () => {
  assert.equal(recordDoseResponse(sliders({ hill: 0 })), null);
});

test("invalid state: NaN concentration is rejected", () => {
  assert.equal(recordDoseResponse({ ...sliders(), "dr-concentration": Number.NaN }), null);
  assert.equal(isValidDoseResponse(doseResponseParamsFrom({ ...sliders(), "dr-concentration": Number.NaN })), false);
});

test("missing values are not silently defaulted to a recording", () => {
  const def = DOSE_RESPONSE_SIMULATION.calculations[0];
  const inputs: CalculationInput[] = def.inputs.map((i) => ({
    id: i.id,
    label: i.label,
    value: i.id === "in-dr-hill" ? null : 1,
    unit: i.unit,
    origin: "simulation",
  }));
  assert.equal(evaluateCalculation(def, inputs).computed, false, "a missing Hill input leaves the result empty");
});

test("empty input gives no calculated value", () => {
  const def = DOSE_RESPONSE_SIMULATION.calculations[0];
  const inputs: CalculationInput[] = def.inputs.map((i) => ({ id: i.id, label: i.label, value: null, unit: i.unit, origin: "manual" }));
  assert.equal(evaluateCalculation(def, inputs).value, null);
});

test("boundary values inside the slider ranges are accepted", () => {
  assert.ok(recordDoseResponse(sliders({ logC: -3, ec50: 0.01, hill: 0.5, emax: 20, antagonist: 0 })));
  assert.ok(recordDoseResponse(sliders({ logC: 3, ec50: 10, hill: 3, emax: 100, antagonist: 10 })));
});

/* ----------------------------------- 5. simulation state and integrity */

function applyRecord(state: SimulationState, values: Record<string, number>): SimulationState {
  const records = recordDoseResponse(values) ?? [];
  return records.reduce(
    (s, r) =>
      simulationReducer(s, {
        type: "RECORD_OBSERVATION",
        record: { id: r.id, label: r.label, value: r.value, unit: r.unit, kind: "quantitative", origin: "simulation" },
      }),
    state
  );
}

test("recording writes every observation from one snapshot", () => {
  bindReset(DOSE_RESPONSE_SIMULATION);
  let s = createSimulationState(DOSE_RESPONSE_SIMULATION);
  s = { ...s, values: sliders({ logC: 1, emax: 80, hill: 2, antagonist: 1 }) };
  s = applyRecord(s, s.values);
  const m = Object.fromEntries(s.observations.map((o) => [o.id, o.value]));
  near(m[DR_OBSERVATION_IDS.concentration] as number, 10, 1e-9);
  near(m[DR_OBSERVATION_IDS.emax] as number, 80, 1e-9);
  near(m[DR_OBSERVATION_IDS.hill] as number, 2, 1e-9);
  near(m[DR_OBSERVATION_IDS.antagonist] as number, 1, 1e-9);
  near(m[DR_OBSERVATION_IDS.response] as number, Number(effect(doseResponseParamsFrom(s.values)).toPrecision(4)), 1e-9);
});

test("parameter changes after recording do not change the recording", () => {
  bindReset(DOSE_RESPONSE_SIMULATION);
  let s = createSimulationState(DOSE_RESPONSE_SIMULATION);
  s = { ...s, values: sliders({ logC: 1 }) };
  s = applyRecord(s, s.values);
  const before = JSON.stringify(s.observations);
  s = simulationReducer(s, { type: "SET_VALUE", key: "dr-concentration", value: -2 });
  s = simulationReducer(s, { type: "SET_VALUE", key: "dr-ec50", value: 5 });
  assert.equal(JSON.stringify(s.observations), before, "observations are untouched by slider moves");
  assert.equal(doseResponseIsStale(s.values, obsMap(s.observations)), true, "the change is flagged as stale");
});

test("the calculation keeps using the recorded values after parameters move", () => {
  bindReset(DOSE_RESPONSE_SIMULATION);
  let s = createSimulationState(DOSE_RESPONSE_SIMULATION);
  s = { ...s, values: sliders({ logC: 1 }) };
  s = applyRecord(s, s.values);
  s = simulationReducer(s, { type: "SET_VALUE", key: "dr-concentration", value: -2 });
  const r = calcFromRecording(s.observations);
  near(r.value as number, 90.91, 1e-9);
});

test("a fresh recording at the same settings is not stale", () => {
  bindReset(DOSE_RESPONSE_SIMULATION);
  let s = createSimulationState(DOSE_RESPONSE_SIMULATION);
  s = { ...s, values: sliders({ logC: 1 }) };
  s = applyRecord(s, s.values);
  assert.equal(doseResponseIsStale(s.values, obsMap(s.observations)), false);
});

test("nothing recorded means nothing is stale", () => {
  assert.equal(doseResponseIsStale(sliders({ logC: 1 }), {}), false);
});

test("reset clears every observation and the parameter values", () => {
  bindReset(DOSE_RESPONSE_SIMULATION);
  let s = createSimulationState(DOSE_RESPONSE_SIMULATION);
  s = { ...s, values: sliders({ logC: 1 }) };
  s = applyRecord(s, s.values);
  s = simulationReducer(s, { type: "RESET" });
  assert.ok(s.observations.every((o) => o.value === null), "all observations cleared");
  assert.deepEqual(s.values, {});
});

test("repeat recording replaces the earlier recording, not a second copy", () => {
  bindReset(DOSE_RESPONSE_SIMULATION);
  let s = createSimulationState(DOSE_RESPONSE_SIMULATION);
  s = { ...s, values: sliders({ logC: 0 }) };
  s = applyRecord(s, s.values);
  s = { ...s, values: sliders({ logC: 1 }) };
  s = applyRecord(s, s.values);
  const count = s.observations.filter((o) => o.id === DR_OBSERVATION_IDS.concentration).length;
  assert.equal(count, 1);
  near(obsMap(s.observations)[DR_OBSERVATION_IDS.concentration] as number, 10, 1e-9);
});

/* ----------------------------------------- 6. definition integrity */

test("every calculation input that reads an observation refers to an existing observation", () => {
  const ids = new Set(DOSE_RESPONSE_SIMULATION.observations.map((o) => o.id));
  for (const input of DOSE_RESPONSE_SIMULATION.calculations[0].inputs) {
    if (input.fromObservationId) assert.ok(ids.has(input.fromObservationId), input.fromObservationId);
  }
});

test("the calculation has no hidden default values", () => {
  for (const input of DOSE_RESPONSE_SIMULATION.calculations[0].inputs) {
    assert.equal(input.defaultValue, undefined, `${input.id} must come from a recording`);
  }
});

test("the concentration input is not wired to the EC50 observation", () => {
  const conc = DOSE_RESPONSE_SIMULATION.calculations[0].inputs.find((i) => i.id === "in-dr-concentration");
  assert.equal(conc?.fromObservationId, DR_OBSERVATION_IDS.concentration);
  const ec50 = DOSE_RESPONSE_SIMULATION.calculations[0].inputs.find((i) => i.id === "in-dr-ec50");
  assert.equal(ec50?.fromObservationId, DR_OBSERVATION_IDS.ec50);
});

runAll();
