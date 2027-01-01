/* Pharmacokinetics — scientific regression tests (one-compartment IV and oral, F = 1).
 * Expected values were computed independently (50-digit decimal arithmetic in a
 * scratch script, from the textbook forms directly; not from the code under test).
 * Educational simulation only: no therapeutic range or clinical dosing is asserted.
 * Run with: node tests/science/run.mjs */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import { PK_EXPERIMENT, DILUTION_EXPERIMENT } from "../../src/data/experiments.ts";
import { PK_DYNAMICS_SIMULATION } from "../../src/data/simulations.ts";
import { derivePK, pkParamsFrom, type PKParams } from "../../src/engine/pharmacokinetics.ts";
import { PK_KEYS, concentrationAt as ivConcentration, pkActions } from "../../src/engine/pharmacokinetics.ts";
import {
  PKD_RANGES,
  concentrationAt,
  curvePoints,
  derivePKDynamics,
  halfLifeFrom,
  type PKDynamicsParams,
} from "../../src/engine/pkDynamics.ts";
import { createSimulationState } from "../../src/engine/simulation.ts";
import type { PharmacokineticModel } from "../../src/engine/types.ts";

const near = (actual: number, expected: number, tol: number, label = "") =>
  assert.ok(Math.abs(actual - expected) <= tol, `${label}: expected ${expected} ± ${tol}, got ${actual}`);
const finite = (x: number, label: string) => assert.ok(Number.isFinite(x), `${label} must be finite, got ${x}`);

const sim = PK_EXPERIMENT.simulation;
if (!sim || sim.kind !== "pharmacokinetics") throw new Error("no IV pharmacokinetic model");
const ivModel: PharmacokineticModel = sim.model;
const ivParams = (dose: number, volume: number, clearance: number, reference = 4): PKParams => ({
  dose, volume, clearance, reference,
});

const oral = (over: Partial<PKDynamicsParams> = {}): PKDynamicsParams => ({
  route: "ORAL", dose: 500, volume: 25, ka: 1, ke: 0.15, ...over,
});
const iv = (over: Partial<PKDynamicsParams> = {}): PKDynamicsParams => ({
  route: "IV_BOLUS", dose: 500, volume: 25, ka: 1, ke: 0.15, ...over,
});

/* ----------------------------------------------- IV: normal cases */

test("IV bolus: C0 = Dose/V, k = CL/V, t½ = ln2/k, AUC = Dose/CL (250 mg, 25 L, 6 L/h)", () => {
  const d = derivePK(ivModel, ivParams(250, 25, 6));
  near(d.c0, 10, 1e-12, "C0");
  near(d.k, 0.24, 1e-12, "k");
  near(d.halfLife, 2.888113252, 1e-8, "half-life");        // independent: 2.8881132523
  near(d.auc, 41.66666667, 1e-7, "AUC");                    // independent: 41.666666667
});

test("IV bolus: concentration at 4 h equals the independent value 3.82892886 mg/L", () => {
  near(ivConcentration(ivParams(250, 25, 6), 4), 3.82892886, 1e-7, "C(4h)");
});

test("IV bolus: exactly one half-life halves the concentration", () => {
  const d = derivePK(ivModel, ivParams(250, 25, 6));
  const c1 = ivConcentration(ivParams(250, 25, 6), 2);
  const c2 = ivConcentration(ivParams(250, 25, 6), 2 + d.halfLife);
  near(c2 / c1, 0.5, 1e-12, "half-life ratio");
});

/* ----------------------------------------------- IV: reference crossing */

test("IV crossing: time to fall to 4 mg/L is ln(C0/ref)/k = 3.817878049 h (independent)", () => {
  const d = derivePK(ivModel, ivParams(250, 25, 6, 4));
  near(d.timeToReference ?? NaN, 3.817878049, 1e-7, "timeToReference");
  near(ivConcentration(ivParams(250, 25, 6, 4), d.timeToReference!), 4, 1e-9, "C at the crossing equals the reference");
});

test("IV crossing: 0 when C0 is already at or below the reference at dosing", () => {
  assert.equal(derivePK(ivModel, ivParams(250, 25, 6, 10)).timeToReference, 0, "C0 = reference");
  assert.equal(derivePK(ivModel, ivParams(250, 25, 6, 12)).timeToReference, 0, "C0 below reference");
});

test("IV crossing: null when the profile has not fallen to the reference within the plotted range", () => {
  const p = ivParams(1000, 5, 1, 0.5); // k = 0.2, C0 = 200, ln(400)/0.2 = 29.96 h > 24 h
  assert.equal(derivePK(ivModel, p).timeToReference, null);
});

test("IV crossing: null for a non-positive reference (no crossing defined)", () => {
  assert.equal(derivePK(ivModel, ivParams(250, 25, 6, 0)).timeToReference, null);
});

/* ----------------------------------------------- IV: boundaries and invalid inputs */

test("IV: zero volume gives no NaN or Infinity in the concentration, and an explicit infinite AUC/half-life", () => {
  const d = derivePK(ivModel, ivParams(250, 0, 6));
  finite(d.c0, "C0");
  assert.equal(d.c0, 0);
  assert.equal(d.halfLife, Infinity);
  assert.equal(d.k, 0);
});

test("IV: zero clearance gives an infinite AUC (never a silent number), finite everything else", () => {
  const d = derivePK(ivModel, ivParams(250, 25, 0));
  assert.equal(d.auc, Infinity);
  assert.equal(d.halfLife, Infinity);
  finite(d.c0, "C0");
  assert.equal(d.timeToReference, null, "no decline, so no crossing");
});

test("IV: every point of the plotted curve is finite and non-increasing", () => {
  const d = derivePK(ivModel, ivParams(1000, 5, 1, 4));
  let prev = Infinity;
  for (const p of d.points) {
    finite(p.c, `C(${p.t})`);
    assert.ok(p.c <= prev + 1e-12, "monotone decline");
    prev = p.c;
  }
  near(d.cMax, d.c0, 1e-12, "IV Cmax is C0 at dosing");
});

/* ----------------------------------------------- Oral: normal cases (F = 1, single dose) */

test("oral: Tmax = ln(ka/ke)/(ka − ke) = 2.231905865 h, Cmax = 14.30982542 mg/L (independent)", () => {
  const d = derivePKDynamics(oral(), 0);
  near(d.tmax, 2.231905865, 1e-8, "Tmax");
  near(d.cmax, 14.30982542, 1e-7, "Cmax");
});

test("oral: concentration at 2 h and 24 h match the independent values", () => {
  near(concentrationAt(oral(), 2), 14.24665735, 1e-7, "C(2h)");
  near(concentrationAt(oral(), 24), 0.6429111155, 1e-9, "C(24h)");
});

test("oral: half-life = ln2/ke = 4.620981204 h and AUC = Dose/(V·ke) = 133.3333333 mg·h/L (independent)", () => {
  const d = derivePKDynamics(oral(), 0);
  near(d.halfLife, 4.620981204, 1e-8, "half-life");
  near(d.auc, 133.3333333, 1e-6, "AUC");
});

test("oral: ka < ke (slow absorption, fast elimination) gives the independent C(1h) and Tmax", () => {
  const p = oral({ ka: 0.1, ke: 0.6 });
  near(concentrationAt(p, 1), 1.424103128, 1e-7, "C(1h)");
  near(derivePKDynamics(p, 0).tmax, 3.583518938, 1e-8, "Tmax");
});

test("oral: the profile starts at zero and rises before it falls", () => {
  assert.equal(concentrationAt(oral(), 0), 0);
  assert.ok(concentrationAt(oral(), 1) > 0);
});

/* ----------------------------------------------- Oral: equal and nearly equal rate constants */

test("oral: ka = ke: Tmax is the limit 1/ke = 2 h and Cmax = 7.357588823 mg/L (independent)", () => {
  const p = oral({ ka: 0.5, ke: 0.5 });
  const d = derivePKDynamics(p, 0);
  near(d.tmax, 2, 1e-12, "Tmax limit");
  near(d.cmax, 7.357588823, 1e-7, "Cmax");
  near(concentrationAt(p, 3), 6.693904804, 1e-7, "C(3h)");
});

test("oral: ka = ke is not reported as Tmax 0 (the previous misleading value)", () => {
  assert.ok(derivePKDynamics(oral({ ka: 1, ke: 1 }), 0).tmax > 0);
});

test("oral: nearly equal rate constants are continuous with the equal case (no NaN, no cancellation)", () => {
  const eq = concentrationAt(oral({ ka: 0.5, ke: 0.5 }), 3);
  const near1 = concentrationAt(oral({ ka: 0.5, ke: 0.5 + 1e-8 }), 3);
  const near2 = concentrationAt(oral({ ka: 0.5, ke: 0.5 - 1e-8 }), 3);
  finite(near1, "near-equal C");
  near(near1, 6.693904704, 1e-7, "near-equal C(3h) independent");
  near(near1, eq, 1e-6, "continuity");
  near(near2, eq, 1e-6, "continuity from below");
  near(derivePKDynamics(oral({ ka: 0.5, ke: 0.5 + 1e-8 }), 0).tmax, 1.99999998, 1e-7, "near-equal Tmax");
});

test("oral: a grid of equal and near-equal (ka, ke) pairs never produces NaN or Infinity", () => {
  for (const ka of [0.1, 0.15, 0.5, 1, 3]) {
    for (const delta of [0, 1e-12, 1e-9, 1e-6, -1e-6, 1e-3]) {
      const p = oral({ ka, ke: Math.max(0.02, ka + delta) });
      for (const t of [0, 0.5, 2, 12, 48]) finite(concentrationAt(p, t), `C ka=${ka} d=${delta} t=${t}`);
      const d = derivePKDynamics(p, 10);
      finite(d.cmax, "cmax"); finite(d.tmax, "tmax");
      assert.ok(d.tmax >= 0, "Tmax never negative");
    }
  }
});

/* ----------------------------------------------- Oral: invalid inputs */

test("oral: zero absorption or elimination constant gives zero concentration, never NaN", () => {
  assert.equal(concentrationAt(oral({ ka: 0 }), 2), 0);
  assert.equal(concentrationAt(oral({ ke: 0 }), 2), 0);
  finite(derivePKDynamics(oral({ ke: 0 }), 2).cmax, "cmax with ke = 0");
});

test("oral: negative time is treated as before the dose (0)", () => {
  assert.equal(concentrationAt(oral(), -3), 0);
});

/* ----------------------------------------------- Unit consistency */

test("units: C = mg / L, rate constants 1/h, half-life h, AUC mg·h/L, Tmax h", () => {
  // Doubling the dose doubles Cmax and AUC. Halving both rate constants is a change of time
  // unit: times double, Cmax is unchanged, and half-life doubles.
  const base = derivePKDynamics(oral(), 0);
  const twice = derivePKDynamics(oral({ dose: 1000 }), 0);
  near(twice.cmax / base.cmax, 2, 1e-12, "dose doubles Cmax");
  near(twice.auc / base.auc, 2, 1e-12, "dose doubles AUC");
  const slow = derivePKDynamics(oral({ ka: 0.5, ke: 0.075 }), 0);
  near(slow.tmax / base.tmax, 2, 1e-9, "half the rates double the Tmax (time unit consistency)");
  near(slow.halfLife / base.halfLife, 2, 1e-9, "half the ke doubles the half-life");
  near(slow.cmax / base.cmax, 1, 1e-9, "Cmax is unchanged when both rates are halved (time scales by 2)");
});

/* ----------------------------------------------- Parameter changes and the shared state */

test("parameter change: the curve, Cmax and Tmax follow the new parameters (no stale values)", () => {
  const a = derivePKDynamics(oral(), 0);
  const b = derivePKDynamics(oral({ ka: 2 }), 0);
  assert.notEqual(a.tmax, b.tmax);
  assert.ok(b.tmax < a.tmax, "faster absorption peaks earlier");
  near(b.tmax, Math.log(2 / 0.15) / (2 - 0.15), 1e-12, "new Tmax from new ka");
});

test("parameter change: the curve samples track the same parameters as the point function", () => {
  const p = oral({ ka: 0.8, ke: 0.2 });
  for (const pt of curvePoints(p, 48, 48)) near(pt.c, concentrationAt(p, pt.t), 1e-12, `curve t=${pt.t}`);
});

test("half-life is computed unrounded: halfLifeFrom(ke) equals ln2/ke exactly", () => {
  near(halfLifeFrom(0.15), Math.LN2 / 0.15, 1e-15, "exact ln2/ke");
  assert.equal(halfLifeFrom(0), Infinity);
});

test("ranges: the dynamics ke range includes equal values to ka (boundary cases are reachable)", () => {
  assert.ok(PKD_RANGES.ka.min <= 0.15 && PKD_RANGES.ka.max >= 0.15);
  assert.ok(PKD_RANGES.ke.min <= 0.15 && PKD_RANGES.ke.max >= 0.15);
});

/* ----------------------------------------------- Recorded observations (IV lab) */

const ivState = (values: Record<string, number>) => ({ values, completedActions: [] as string[] });
const recordFor = (interactionId: string, values: Record<string, number>) => {
  const interaction = PK_EXPERIMENT.steps.flatMap((s) => s.interactions).find((i) => i.id === interactionId);
  if (!interaction) throw new Error(`no interaction ${interactionId}`);
  return pkActions(interaction, undefined, ivState(values), ivModel).filter((a) => a.type === "RECORD_OBSERVATION");
};

test("IV recording: the initial concentration reading equals Dose/V for the parameters on screen", () => {
  const values = { [PK_KEYS.dose]: 250, [PK_KEYS.volume]: 25, [PK_KEYS.clearance]: 6, [PK_KEYS.reference]: 4 };
  const rec = recordFor("pk-record-c0", values);
  assert.equal(rec.length, 1);
  const r = (rec[0] as { record: { value: number; id: string } }).record;
  assert.equal(r.id, "obs-pk-c0");
  near(r.value, 10, 1e-12, "recorded C0");
});

test("IV recording: the half-life reading equals ln2·V/CL (not a fixed constant)", () => {
  const values = { [PK_KEYS.dose]: 250, [PK_KEYS.volume]: 40, [PK_KEYS.clearance]: 4, [PK_KEYS.reference]: 4 };
  const rec = recordFor("pk-record-half-life", values);
  const r = (rec[0] as { record: { value: number } }).record;
  near(r.value, 6.931, 1e-3, "half-life rounded only for display (ln2·40/4 = 6.9315)");
});

test("IV recording: the parameters come from the simulation state, with model defaults as fallback only", () => {
  const p = pkParamsFrom(ivModel, { [PK_KEYS.dose]: 100 });
  assert.equal(p.dose, 100);
  assert.equal(p.volume, ivModel.volumeOfDistribution.initial);
});

test("IV: the lab's state is created from the experiment and starts with no observations", () => {
  const s = createSimulationState(PK_EXPERIMENT);
  assert.ok(s.observations.every((o) => o.value === null), "no reading before the learner records one");
});

/* ----------------------------------------------- Oral dynamics: recording follows the state */

test("dynamics: the Cmax and Tmax readings describe the parameters in the state, not defaults", () => {
  const d = derivePKDynamics(oral({ ka: 2, ke: 0.1 }), 0);
  near(d.tmax, Math.log(2 / 0.1) / (2 - 0.1), 1e-12, "Tmax from state");
  assert.notEqual(d.tmax, derivePKDynamics(oral(), 0).tmax);
});

test("dynamics: the simulation's default parameters are the ones the lab starts with", () => {
  assert.equal(PKD_RANGES.dose.initial, 500);
  assert.equal(PKD_RANGES.volume.initial, 25);
  assert.equal(PKD_RANGES.ka.initial, 1);
  assert.equal(PKD_RANGES.ke.initial, 0.15);
  assert.equal(PK_DYNAMICS_SIMULATION.simulation.kind, "pkDynamics");
});

test("dynamics: no calculation in the dynamics simulation uses a hidden default volume or ke", () => {
  const calc = PK_DYNAMICS_SIMULATION.calculations[0];
  const hidden = calc.inputs.filter((i) => i.defaultValue !== undefined);
  assert.deepEqual(hidden.map((i) => i.id), [], "every calculation input comes from a recorded observation");
});

test("dynamics: the one-compartment experiment's calculations are all derived from recorded observations", () => {
  for (const c of PK_EXPERIMENT.calculations) {
    for (const i of c.inputs) {
      assert.ok(i.fromObservationId, `${c.id}.${i.id} must come from an observation`);
      assert.equal(i.defaultValue, undefined, `${c.id}.${i.id} must not use a default`);
    }
  }
});

test("scope: the PK experiments carry no viva bank, so they cannot award mastery", () => {
  assert.equal(PK_EXPERIMENT.assessment?.status, "PLANNED");
  assert.equal(PK_DYNAMICS_SIMULATION.assessment?.status, "PLANNED");
  assert.ok(DILUTION_EXPERIMENT.id.length > 0);
});

/* Independent check: the oral closed form must solve the model's own rate equations
   (dAg/dt = -ka·Ag, dAc/dt = ka·Ag - ke·Ac, C = Ac/V, F = 1). Integrated here by a
   fixed-step RK4 that shares no code with the engine. Covers normal, near-equal and
   equal rate constants. Expected tolerance is set far above RK4 error (~1e-9). */
function rk4OralAt(D: number, V: number, ka: number, ke: number, T: number): number {
  const steps = 20000;
  const h = T / steps;
  let ag = D, ac = 0;
  const f = (a: number, c: number): [number, number] => [-ka * a, ka * a - ke * c];
  for (let i = 0; i < steps; i++) {
    const [k1a, k1c] = f(ag, ac);
    const [k2a, k2c] = f(ag + (h / 2) * k1a, ac + (h / 2) * k1c);
    const [k3a, k3c] = f(ag + (h / 2) * k2a, ac + (h / 2) * k2c);
    const [k4a, k4c] = f(ag + h * k3a, ac + h * k3c);
    ag += (h / 6) * (k1a + 2 * k2a + 2 * k3a + k4a);
    ac += (h / 6) * (k1c + 2 * k2c + 2 * k3c + k4c);
  }
  return ac / V;
}

test("oral: the closed form agrees with numerical integration of the defining rate equations", () => {
  const cases: [number, number, number, number][] = [
    [500, 25, 1.0, 0.15],   // normal
    [500, 25, 0.1, 0.6],    // slow absorption, faster elimination
    [500, 25, 0.5, 0.5],    // equal rate constants (limit form)
    [500, 25, 0.5, 0.50001] // nearly equal rate constants
  ];
  for (const [D, V, ka, ke] of cases) {
    for (const T of [2, 8]) {
      const numeric = rk4OralAt(D, V, ka, ke, T);
      near(concentrationAt(oral({ dose: D, volume: V, ka, ke }), T), numeric, 1e-6, `oral C(${T}) ka=${ka} ke=${ke}`);
    }
  }
});

runAll();
