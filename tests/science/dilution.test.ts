/* Solution preparation by dilution — scientific regression tests.
 * Expected values were derived independently from C1V1 = C2V2 (not from the code
 * under test): aliquot V1 = C2 × V2 ÷ C1, with C1 = 1 mol/L. Pipette 1–50 mL
 * (0.5 mL steps). Vessels 50, 100, 250 mL. Tolerances are NON_IP_EDUCATIONAL.
 * Run with: node tests/science/run.mjs */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import {
  DILUTION_KEYS,
  DILUTION_TOLERANCE,
  assessDilution,
  clampTarget,
  deriveDilution,
  dilutionActions,
  dilutionStateFrom,
  isAchievable,
  maxTargetConcentration,
  nearestVessel,
  parseAliquotAnswer,
  requiredAliquot,
  selectableScenarios,
  type DilutionAssessment,
} from "../../src/engine/dilution.ts";
import {
  createSimulationState,
  simulationReducer,
  type SimulationState,
} from "../../src/engine/simulation.ts";
import type { DilutionModel, Interaction } from "../../src/engine/types.ts";
import { DILUTION_EXPERIMENT } from "../../src/data/experiments.ts";

const near = (actual: number, expected: number, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected} ± ${tol}, got ${actual}`);

const sim = DILUTION_EXPERIMENT.simulation;
if (!sim || sim.kind !== "dilution") throw new Error("no dilution model");
const model: DilutionModel = sim.model;

const interactionById = (id: string): Interaction => {
  for (const st of DILUTION_EXPERIMENT.steps) {
    const f = st.interactions.find((i) => i.id === id);
    if (f) return f;
  }
  throw new Error(`no interaction ${id}`);
};
const paramInteraction = (key: string): Interaction => ({
  id: "dilution-param",
  type: "adjust",
  targetId: key,
  label: key,
});

/** Apply the pure dilution actions through the real reducer. */
function act(state: SimulationState, interaction: Interaction, value?: number): SimulationState {
  const actions = dilutionActions(interaction, value, state, model);
  return actions.reduce((s, a) => simulationReducer(s, a), state);
}

const fresh = () => createSimulationState(DILUTION_EXPERIMENT);

/** Drive a complete, correct preparation for one selectable scenario. */
function prepare(c2: number, v2: number, aliquotOverride?: number): SimulationState {
  let s = fresh();
  s = act(s, paramInteraction(DILUTION_KEYS.targetVolume), v2);
  s = act(s, paramInteraction(DILUTION_KEYS.targetConcentration), c2);
  s = act(s, interactionById("dil-confirm-target"));
  s = act(s, interactionById("dil-set-aliquot"), aliquotOverride ?? requiredAliquot(model, c2, v2));
  s = act(s, interactionById("dil-transfer"));
  s = act(s, interactionById("dil-make-up"));
  s = act(s, interactionById("dil-record"));
  return s;
}

const obsValue = (s: SimulationState, id: string) =>
  s.observations.find((o) => o.id === id)?.value ?? null;

/* ----------------------------------------------------- parameter ranges */

test("model: vessel sizes and pipette range are the represented equipment", () => {
  assert.deepEqual(model.vesselVolumes, [50, 100, 250]);
  assert.equal(model.aliquotRange.min, 1);
  assert.equal(model.aliquotRange.max, 50);
  assert.equal(model.aliquotRange.step, 0.5);
  assert.equal(model.stockConcentration, 1);
});

test("selectable scenarios: exactly 108 on the grid, all achievable", () => {
  // V2=50: C2 0.05–0.50 (46). V2=100: C2 0.05–0.50 (46). V2=250: C2 0.05–0.20 (16). Total 108.
  const all = selectableScenarios(model);
  assert.equal(all.length, 108);
  for (const sc of all) {
    assert.ok(isAchievable(model, sc.targetConcentration, sc.finalVolume), JSON.stringify(sc));
    assert.ok(sc.aliquot >= model.aliquotRange.min - 1e-9, "aliquot below pipette minimum");
    assert.ok(sc.aliquot <= model.aliquotRange.max + 1e-9, "aliquot above pipette maximum");
    assert.ok(sc.aliquot <= sc.finalVolume + 1e-9, "aliquot exceeds vessel capacity");
    assert.ok(sc.aliquot <= model.stockBottleVolume, "aliquot exceeds stock bottle");
    // The aliquot is exactly reachable on the 0.5 mL pipette step.
    const steps = sc.aliquot / model.aliquotRange.step;
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `off the pipette step: ${sc.aliquot}`);
  }
});

test("no selectable concentration is above the vessel's preparable maximum", () => {
  near(maxTargetConcentration(model, 50), 0.5);
  near(maxTargetConcentration(model, 100), 0.5);
  near(maxTargetConcentration(model, 250), 0.2);
});

test("unachievable targets are rejected (aliquot above 50 mL, 125 mL at 0.5 mol/L in 250 mL)", () => {
  assert.equal(isAchievable(model, 0.5, 250), false);
  assert.equal(isAchievable(model, 0.21, 250), false);
  assert.equal(isAchievable(model, 0.2, 250), true, "boundary: exactly 50 mL");
  assert.equal(isAchievable(model, 0.5, 100), true, "boundary: exactly 50 mL");
  assert.equal(isAchievable(model, 0.05, 50), true, "lowest target, 2.5 mL");
});

test("impossible configurations: out-of-range concentration and non-vessel volume", () => {
  assert.equal(isAchievable(model, 0.51, 50), false);
  assert.equal(isAchievable(model, 0.04, 50), false);
  assert.equal(isAchievable(model, 0.1, 75), false, "75 mL is not a flask in the model");
});

test("clampTarget snaps to the grid and never exceeds the vessel maximum", () => {
  near(clampTarget(model, 0.5, 250), 0.2);
  near(clampTarget(model, 0.123, 100), 0.12);
  near(clampTarget(model, 0.01, 50), 0.05);
  near(clampTarget(model, 0.9, 50), 0.5);
});

test("nearestVessel maps any requested volume to a real flask", () => {
  assert.equal(nearestVessel(model, 60), 50);
  assert.equal(nearestVessel(model, 180), 250);
  assert.equal(nearestVessel(model, 100), 100);
});

/* ------------------------------------------------------- physics & maths */

test("derived quantities for the standard target 0.1 mol/L in 100 mL", () => {
  const s = prepare(0.1, 100);
  const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
  near(d.requiredStockVolume, 10);
  near(d.achievedConcentration as number, 0.1);
  near(d.deviationPercent as number, 0, 1e-9);
  assert.equal(d.isCorrect, true);
  near(d.flaskFillPercent, 100);
  near(d.stockRemainingVolume, 490);
  near(d.stockRemainingPercent, 98);
});

test("flask fill reflects the aliquot relative to its own mark before make-up", () => {
  let s = fresh();
  s = act(s, paramInteraction(DILUTION_KEYS.targetVolume), 250);
  s = act(s, paramInteraction(DILUTION_KEYS.targetConcentration), 0.2);
  s = act(s, interactionById("dil-confirm-target"));
  s = act(s, interactionById("dil-set-aliquot"), 50);
  s = act(s, interactionById("dil-transfer"));
  const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
  near(d.flaskFillPercent, 20, 1e-9); // 50 of 250 mL
  assert.equal(d.achievedConcentration, null, "no concentration before make-up");
  near(d.stockRemainingVolume, 450);
});

test("conservation: transferred solute equals final solute for every scenario", () => {
  for (const sc of selectableScenarios(model)) {
    const s = prepare(sc.targetConcentration, sc.finalVolume);
    const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
    const solutePerL = d.soluteTransferred as number; // mol
    near(solutePerL, sc.targetConcentration * sc.finalVolume / 1000, 1e-9);
    assert.ok(d.isCorrect, `not on target: ${sc.targetConcentration} @ ${sc.finalVolume}`);
  }
});

test("a wrong aliquot gives a measurable deviation and is not 'on target'", () => {
  const s = prepare(0.1, 100, 5); // half the aliquot
  const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
  near(d.achievedConcentration as number, 0.05);
  assert.equal(d.isCorrect, false);
  near(d.deviationPercent as number, -50, 1e-9);
});

/* ------------------------------------------------- student calculation */

test("typed-answer parsing: units, precision, sign and empty input", () => {
  assert.equal(parseAliquotAnswer("").value, null);
  assert.equal(parseAliquotAnswer("  ").value, null);
  assert.equal(parseAliquotAnswer("10").value, 10);
  assert.equal(parseAliquotAnswer("2.5").value, 2.5);
  assert.ok(parseAliquotAnswer("10.123").error, "more than 2 decimal places rejected");
  assert.ok(parseAliquotAnswer("-5").error, "negative rejected");
  assert.ok(parseAliquotAnswer("0").error, "zero rejected");
  assert.ok(parseAliquotAnswer("abc").error, "non-numeric rejected");
  assert.ok(parseAliquotAnswer("1e3").error, "scientific notation rejected");
});

test("maths: correct, arithmetic error and conceptual (diluent volume) error are separate", () => {
  const t = { targetConcentration: 0.1, finalVolume: 100 };
  const m = { transferred: null, madeUp: false, achievedConcentration: null };
  assert.equal(assessDilution(model, t, "10", m).maths, "CORRECT");
  assert.equal(assessDilution(model, t, "5", m).maths, "ARITHMETIC_ERROR");
  assert.equal(assessDilution(model, t, "90", m).maths, "CONCEPTUAL_ERROR", "V2 − V1 = 90 mL");
  assert.equal(assessDilution(model, t, "", m).maths, "NOT_ENTERED");
  assert.equal(assessDilution(model, t, "10.123", m).maths, "INVALID_UNITS_OR_PRECISION");
});

test("no calculation credit for an automatic answer: an empty typed answer is never creditable", () => {
  const s = prepare(0.1, 100); // a fully correct preparation
  const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
  const a: DilutionAssessment = assessDilution(
    model,
    { targetConcentration: 0.1, finalVolume: 100 },
    "",
    { transferred: d.stockRemainingVolume === 490 ? 10 : null, madeUp: true, achievedConcentration: d.achievedConcentration }
  );
  assert.equal(a.maths, "NOT_ENTERED");
  assert.equal(a.measurement, "CORRECT", "the preparation is correct on its own");
  assert.equal(a.creditable, false, "but without a typed answer nothing is credited");
});

test("measurement error is separate from a correct calculation", () => {
  const a = assessDilution(
    model,
    { targetConcentration: 0.1, finalVolume: 100 },
    "10",
    { transferred: 5, madeUp: true, achievedConcentration: 0.05 }
  );
  assert.equal(a.maths, "CORRECT");
  assert.equal(a.measurement, "MEASUREMENT_ERROR");
  assert.equal(a.creditable, false);
});

test("not made up or not transferred: no measurement credit", () => {
  const t = { targetConcentration: 0.1, finalVolume: 100 };
  assert.equal(assessDilution(model, t, "10", { transferred: null, madeUp: false, achievedConcentration: null }).measurement, "NOT_TRANSFERRED");
  assert.equal(assessDilution(model, t, "10", { transferred: 10, madeUp: false, achievedConcentration: null }).measurement, "NOT_MADE_UP");
});

test("a fully correct typed answer and preparation is creditable", () => {
  const s = prepare(0.1, 100);
  const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
  const a = assessDilution(model, { targetConcentration: 0.1, finalVolume: 100 }, "10", {
    transferred: 10, madeUp: true, achievedConcentration: d.achievedConcentration,
  });
  assert.equal(a.creditable, true);
  assert.equal(a.tolerance.status, "NON_IP_EDUCATIONAL");
  near(DILUTION_TOLERANCE.fraction, 0.01);
});

/* ------------------------------------------------ actions & state integrity */

test("the aliquot slider is clamped to the pipette range", () => {
  let s = fresh();
  s = act(s, interactionById("dil-confirm-target"));
  s = act(s, interactionById("dil-set-aliquot"), 80);
  assert.equal(s.values[DILUTION_KEYS.transferred], 50);
  s = act(s, interactionById("dil-transfer")); // still locks at the clamped value
  s = act(s, interactionById("dil-set-aliquot"), 0);
  assert.equal(s.values[DILUTION_KEYS.transferred], 50, "locked after transfer");
});

test("target sliders can't create an impossible target, and lock after confirmation", () => {
  let s = fresh();
  s = act(s, paramInteraction(DILUTION_KEYS.targetVolume), 250);
  s = act(s, paramInteraction(DILUTION_KEYS.targetConcentration), 0.5);
  assert.equal(s.values[DILUTION_KEYS.targetConcentration], 0.2, "clamped to the 250 mL maximum");
  s = act(s, interactionById("dil-confirm-target"));
  s = act(s, paramInteraction(DILUTION_KEYS.targetVolume), 50);
  assert.equal(s.values[DILUTION_KEYS.targetVolume], 250, "locked after target confirmed");
  assert.equal(obsValue(s, "obs-dil-volume"), 250);
});

test("changing the vessel re-clamps an already-chosen concentration", () => {
  let s = fresh();
  s = act(s, paramInteraction(DILUTION_KEYS.targetConcentration), 0.5);
  s = act(s, paramInteraction(DILUTION_KEYS.targetVolume), 250);
  assert.equal(s.values[DILUTION_KEYS.targetConcentration], 0.2);
  const st = dilutionStateFrom(model, s.values, s.flags);
  assert.ok(isAchievable(model, st.targetConcentration, st.targetVolume));
});

test("transfer, make-up and record refuse to run out of order", () => {
  const s = fresh();
  assert.deepEqual(dilutionActions(interactionById("dil-transfer"), undefined, s, model), []);
  assert.deepEqual(dilutionActions(interactionById("dil-make-up"), undefined, s, model), []);
  assert.deepEqual(dilutionActions(interactionById("dil-record"), undefined, s, model), []);
});

test("a recorded reading is not overwritten by a repeated press", () => {
  let s = prepare(0.1, 100);
  const before = obsValue(s, "obs-dil-achieved");
  // The learner changes the aliquot after it was transferred, then presses again.
  s = act(s, interactionById("dil-set-aliquot"), 3);
  s = act(s, interactionById("dil-transfer"));
  s = act(s, interactionById("dil-record"));
  assert.equal(obsValue(s, "obs-dil-achieved"), before, "recorded value unchanged");
  assert.equal(obsValue(s, "obs-dil-aliquot"), 10, "transferred reading unchanged");
});

test("recorded observations come from the latest state at the moment of recording", () => {
  const s = prepare(0.15, 50);
  assert.equal(obsValue(s, "obs-dil-target"), 0.15);
  assert.equal(obsValue(s, "obs-dil-volume"), 50);
  assert.equal(obsValue(s, "obs-dil-aliquot"), 7.5);
  assert.equal(obsValue(s, "obs-dil-achieved"), 0.15);
});

test("reset returns to an unrecorded state, then a new attempt works", () => {
  const first = prepare(0.2, 250);
  assert.equal(first.observations.filter((o) => o.value !== null).length >= 4, true);
  const reset = createSimulationState(DILUTION_EXPERIMENT);
  assert.equal(reset.observations.filter((o) => o.value !== null).length, 0);
  assert.deepEqual(reset.completedActions, []);
  assert.equal(reset.flags[DILUTION_KEYS.transferredConfirmed] ?? false, false);
  const second = prepare(0.05, 50);
  assert.equal(obsValue(second, "obs-dil-achieved"), 0.05, "second attempt is independent");
  assert.equal(obsValue(second, "obs-dil-volume"), 50);
});

/* ------------------------------------- every selectable combination, end to end */

test("every selectable combination can be prepared correctly through the reducer", () => {
  for (const sc of selectableScenarios(model)) {
    const s = prepare(sc.targetConcentration, sc.finalVolume);
    const achieved = obsValue(s, "obs-dil-achieved");
    assert.ok(achieved !== null, `not recorded: ${sc.targetConcentration} @ ${sc.finalVolume}`);
    near(Number(achieved), sc.targetConcentration, 1e-3);
    assert.equal(obsValue(s, "obs-dil-volume"), sc.finalVolume);
    const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
    assert.equal(d.isCorrect, true);
    const a = assessDilution(model, { targetConcentration: sc.targetConcentration, finalVolume: sc.finalVolume }, String(sc.aliquot), {
      transferred: d.soluteTransferred === null ? null : sc.aliquot,
      madeUp: true,
      achievedConcentration: d.achievedConcentration,
    });
    assert.equal(a.creditable, true, `not creditable: ${sc.targetConcentration} @ ${sc.finalVolume}`);
  }
});

test("every selectable combination: a one-step-wrong aliquot is detected as a measurement error", () => {
  for (const sc of selectableScenarios(model)) {
    const wrong = sc.aliquot + model.aliquotRange.step;
    if (wrong > model.aliquotRange.max) continue;
    const s = prepare(sc.targetConcentration, sc.finalVolume, wrong);
    const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
    const a = assessDilution(model, { targetConcentration: sc.targetConcentration, finalVolume: sc.finalVolume }, String(sc.aliquot), {
      transferred: wrong, madeUp: true, achievedConcentration: d.achievedConcentration,
    });
    assert.equal(a.maths, "CORRECT", "the typed answer is right");
    assert.equal(a.measurement, "MEASUREMENT_ERROR", `missed: ${sc.targetConcentration} @ ${sc.finalVolume}`);
    assert.equal(a.creditable, false);
  }
});

test("physical bounds hold for every combination: flask fill ≤ 100, stock never negative", () => {
  for (const sc of selectableScenarios(model)) {
    const s = prepare(sc.targetConcentration, sc.finalVolume);
    const d = deriveDilution(model, dilutionStateFrom(model, s.values, s.flags));
    assert.ok(d.flaskFillPercent >= 0 && d.flaskFillPercent <= 100);
    assert.ok(d.stockRemainingVolume >= 0);
    assert.ok(d.stockRemainingPercent >= 0 && d.stockRemainingPercent <= 100);
  }
});

/* ------------------------------------------- full selectable enumeration */

test("all selectable combinations: 3 vessels × 46 targets = 138 grid pairs; exactly 108 within the pipette", () => {
  const all: { v: number; c: number; a: number }[] = [];
  for (const v of model.vesselVolumes)
    for (let k = 0; k <= 45; k++) {
      const c = Number((model.targetConcentration.min + k * model.targetConcentration.step).toFixed(6));
      all.push({ v, c, a: requiredAliquot(model, c, v) });
    }
  assert.equal(all.length, 138);
  const feasible = all.filter((x) => x.a >= model.aliquotRange.min - 1e-9 && x.a <= model.aliquotRange.max + 1e-9);
  assert.equal(feasible.length, 108, "the engine's selectable set is the in-range subset");
  assert.equal(selectableScenarios(model).length, 108);
});

test("every selectable aliquot sits on the 0.5 mL pipette resolution and inside 1–50 mL", () => {
  for (const s of selectableScenarios(model)) {
    assert.ok(s.aliquot >= model.aliquotRange.min - 1e-9 && s.aliquot <= model.aliquotRange.max + 1e-9, `${s.targetConcentration}@${s.finalVolume}`);
    const steps = s.aliquot / model.aliquotRange.step;
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, `off the 0.5 mL grid: ${s.aliquot}`);
  }
});

test("the 30 excluded combinations are exactly those that need more than 50 mL of stock", () => {
  const excluded: string[] = [];
  for (const v of model.vesselVolumes)
    for (let k = 0; k <= 45; k++) {
      const c = Number((model.targetConcentration.min + k * model.targetConcentration.step).toFixed(6));
      if (requiredAliquot(model, c, v) > model.aliquotRange.max + 1e-9) excluded.push(`${c}@${v}`);
    }
  assert.equal(excluded.length, 30);
  assert.ok(excluded.every((e) => e.endsWith("@250")), "all infeasible cases are at 250 mL");
  assert.equal(maxTargetConcentration(model, 250), 0.2, "highest selectable concentration at 250 mL");
  assert.equal(maxTargetConcentration(model, 50), 0.5);
  assert.equal(maxTargetConcentration(model, 100), 0.5);
});

test("vessel sizes are only the three graduated flasks; 150 mL and 200 mL are not selectable", () => {
  assert.deepEqual([...model.vesselVolumes], [50, 100, 250]);
  assert.equal(nearestVessel(model, 150), 100);
});

test("messages: wrong answers print no reference volume (answer reveal)", () => {
  const target = { targetConcentration: 0.2, finalVolume: 50 };
  const r = requiredAliquot(model, target.targetConcentration, target.finalVolume);
  const ref = r.toFixed(2);
  const ok = { transferred: r, madeUp: true, achievedConcentration: target.targetConcentration };

  // Arithmetic error: a wrong aliquot is described by direction only.
  const high = assessDilution(model, target, String(r + 2), ok);
  assert.equal(high.maths, "ARITHMETIC_ERROR");
  assert.ok(!high.mathsMessage.includes(ref), high.mathsMessage);
  assert.match(high.mathsMessage, /higher than the formula gives/);
  const low = assessDilution(model, target, String(r - 2), ok);
  assert.match(low.mathsMessage, /lower than the formula gives/);

  // Conceptual error: the diluent volume is named, not the aliquot.
  const diluent = assessDilution(model, target, String(target.finalVolume - r), ok);
  assert.equal(diluent.maths, "CONCEPTUAL_ERROR");
  assert.ok(!diluent.mathsMessage.includes(ref), diluent.mathsMessage);

  // Measurement error: no reference volume in the message.
  const off = assessDilution(model, target, String(r), { ...ok, transferred: r * 1.2, achievedConcentration: 0.24 });
  assert.equal(off.measurement, "MEASUREMENT_ERROR");
  assert.ok(!off.measurementMessage.includes(ref), off.measurementMessage);
});

runAll();
