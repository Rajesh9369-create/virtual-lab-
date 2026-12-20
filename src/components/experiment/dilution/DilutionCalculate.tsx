import { useMemo } from "react";
import type { DilutionModel, Experiment } from "../../../engine/types";
import type { SimulationState } from "../../../engine/simulation";
import {
  deriveDilution,
  dilutionStateFrom,
  parseAliquotAnswer,
  requiredAliquot,
} from "../../../engine/dilution";

/** Key for the learner's own typed aliquot. It is the only value that is assessed. */
export const STUDENT_ALIQUOT_ID = "student-aliquot";

type Props = {
  experiment: Experiment;
  model: DilutionModel;
  state: SimulationState;
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
};

/** CALCULATE — the learner works out the aliquot before the automatic working is shown. */
export default function DilutionCalculate({ experiment, model, state, values, onChange }: Props) {
  const def = experiment.calculations[0];
  const dstate = useMemo(
    () => dilutionStateFrom(model, state.values, state.flags),
    [model, state.values, state.flags]
  );
  const derived = useMemo(() => deriveDilution(model, dstate), [model, dstate]);
  const parsed = parseAliquotAnswer(values[STUDENT_ALIQUOT_ID] ?? "");
  const recordedTarget = state.observations.find((o) => o.id === "obs-dil-target")?.value;

  if (!def) {
    return (
      <div className="animate-swap">
        <h2 className="text-sm font-medium text-ink">Calculate</h2>
        <p className="mt-5 text-sm text-smoke">Calculation verification required.</p>
      </div>
    );
  }

  return (
    <div className="animate-swap">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="text-sm font-medium text-ink">Calculate</h2>
        <span className="font-mono text-[10px] tracking-[0.24em] text-smoke/70">STAGE 05</span>
      </div>

      <div className="relative mt-6 overflow-hidden rounded-[22px] border border-clay bg-gradient-to-b from-white to-sand px-6 py-7 sm:px-8">
        <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-smoke">Formula</p>
        <p className="mt-3 font-mono text-base font-medium tracking-tight text-ink sm:text-lg">
          {def.expression}
        </p>
        <p className="mt-3 max-w-md text-xs leading-relaxed text-smoke">{def.source?.note}</p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1fr] lg:gap-12">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-smoke">Your calculation</p>
          <div className="mt-4">
            <label htmlFor={STUDENT_ALIQUOT_ID} className="block text-[12.5px] font-medium text-ink">
              Stock aliquot V₁
              <span className="ml-1.5 font-mono text-[11px] font-normal text-smoke">(mL)</span>
            </label>
            <input
              id={STUDENT_ALIQUOT_ID}
              type="text"
              inputMode="decimal"
              value={values[STUDENT_ALIQUOT_ID] ?? ""}
              onChange={(e) => onChange(STUDENT_ALIQUOT_ID, e.target.value)}
              aria-invalid={parsed.error ? "true" : undefined}
              aria-describedby={parsed.error ? `${STUDENT_ALIQUOT_ID}-error` : undefined}
              className="mt-1.5 w-full rounded-xl border border-clay bg-white px-4 py-2.5 font-mono text-sm tabular-nums text-ink focus:outline-none"
              placeholder="—"
            />
            {parsed.error && (
              <p id={`${STUDENT_ALIQUOT_ID}-error`} className="mt-1 text-[11px] text-ember-deep">
                {parsed.error}
              </p>
            )}
            <p className="mt-1.5 text-[11px] leading-relaxed text-smoke">
              Work out the aliquot from the target you set. Your typed answer is the only value assessed.
              The working on the right is automatic and is not credited.
            </p>
          </div>
          <p className="mt-6 text-[11.5px] leading-relaxed text-smoke">
            {recordedTarget === undefined || recordedTarget === null
              ? "Confirm the target in the Perform stage first."
              : `Recorded target: ${Number(recordedTarget).toFixed(2)} mol/L in ${dstate.targetVolume} mL.`}
          </p>
        </div>

        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-smoke">
            Automatic working — not credited
          </p>
          <div className="mt-4 rounded-[22px] border border-clay bg-white/70 p-6">
            <p className="text-[12px] text-smoke">{def.output.label}</p>
            <p className="mt-2 font-mono text-3xl font-medium tabular-nums tracking-tight text-smoke/80 sm:text-4xl">
              {requiredAliquot(model, dstate.targetConcentration, dstate.targetVolume).toFixed(2)}
              <span className="ml-2 text-base">mL</span>
            </p>
            <p className="mt-4 font-mono text-[11px] leading-relaxed text-smoke">
              {`V₁ = ${dstate.targetConcentration.toFixed(2)} × ${dstate.targetVolume} ÷ ${model.stockConcentration}`}
            </p>
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-smoke">
            Stock remaining is {derived.stockRemainingVolume.toFixed(0)} mL of {model.stockBottleVolume} mL
            (simulation parameter). Concentrations and volumes are educational simulation parameters.
          </p>
        </div>
      </div>
    </div>
  );
}

