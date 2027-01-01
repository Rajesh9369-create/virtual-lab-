import type { Experiment } from "../../../engine/types";
import type { DilutionModel } from "../../../engine/types";
import type { SimulationState } from "../../../engine/simulation";
import type { DilutionAssessment } from "../../../engine/dilution";

type Props = {
  experiment: Experiment;
  model: DilutionModel;
  state: SimulationState;
  assessment: DilutionAssessment;
};

const LABEL: Record<string, string> = {
  NOT_ENTERED: "Not entered",
  INVALID_UNITS_OR_PRECISION: "Invalid entry",
  CORRECT: "Correct",
  ARITHMETIC_ERROR: "Arithmetic error",
  CONCEPTUAL_ERROR: "Conceptual error",
  NOT_TRANSFERRED: "Not transferred",
  NOT_MADE_UP: "Not made up",
  MEASUREMENT_ERROR: "Measurement error",
};

/** RESULT — the typed calculation and the simulated preparation are assessed separately. */
export default function DilutionResult({ experiment, model, state, assessment }: Props) {
  const obs = (id: string) => state.observations.find((o) => o.id === id)?.value ?? null;
  const ok = (s: string) => s === "CORRECT";

  return (
    <div className="animate-swap mb-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="text-sm font-medium text-ink">Assessment</h2>
        <span className="font-mono text-[10px] tracking-[0.24em] text-smoke/70">{experiment.title}</span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-clay bg-white/70 p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-smoke">Maths (typed answer)</p>
          <p className={`mt-2 text-sm font-medium ${ok(assessment.maths) ? "text-ink" : "text-ember-deep"}`}>
            {LABEL[assessment.maths]}
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-smoke">{assessment.mathsMessage}</p>
          <p className="mt-2 font-mono text-[10.5px] text-smoke">
            {assessment.creditable
              ? `Reference V₁ = ${assessment.reference.aliquot.toFixed(2)} mL`
              : "Hint: V₁ = C₂ × V₂ ÷ C₁ with the target you set"}
          </p>
        </div>

        <div className="rounded-2xl border border-clay bg-white/70 p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-smoke">Preparation (simulated)</p>
          <p className={`mt-2 text-sm font-medium ${ok(assessment.measurement) ? "text-ink" : "text-ember-deep"}`}>
            {LABEL[assessment.measurement]}
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-smoke">{assessment.measurementMessage}</p>
          <p className="mt-2 font-mono text-[10.5px] text-smoke">
            Recorded transfer: {obs("obs-dil-aliquot") ?? "—"} mL · achieved: {obs("obs-dil-achieved") ?? "—"} mol/L
          </p>
        </div>
      </div>

      <p className={`mt-4 rounded-2xl border p-4 text-[12.5px] leading-relaxed ${assessment.creditable ? "border-ink/20 text-ink" : "border-ember-deep/40 text-ember-deep"}`}>
        {assessment.creditable
          ? "Validated: your typed calculation and the simulated preparation both meet the educational tolerance."
          : "Not credited: both your typed calculation and the simulated preparation must be correct."}
      </p>
      <p className="mt-3 text-[11px] leading-relaxed text-smoke">
        Tolerance ±{(assessment.tolerance.fraction * 100).toFixed(0)}% is an educational tolerance
        ({assessment.tolerance.status}), not a pharmacopoeial limit. Target {model.targetConcentration.unit};
        vessel {model.vesselVolumes.join(", ")} mL. Stock {model.stockConcentration} {model.stockConcentrationUnit} is a simulation parameter.
      </p>
    </div>
  );
}
