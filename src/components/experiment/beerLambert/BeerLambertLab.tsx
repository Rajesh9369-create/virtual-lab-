import { useEffect, useMemo, useState } from "react";
import type { Experiment, Interaction } from "../../../engine/types";
import type { SimulationState } from "../../../engine/simulation";
import type { ExperimentTheme } from "../../../engine/theme";
import { BL_SIM } from "../../../engine/beerLambert";
import {
  BL_ANIMATION_MS,
  BL_STANDARD_OBS,
  BL_UNKNOWN_OBS,
  beerLambertBlockReason,
} from "../../../engine/beerLambertLab";
import { BEER_LAMBERT_DEFINITION } from "../../../data/beerLambert";
import BeerLambertGraph, { type CalibrationPoint } from "./BeerLambertGraph";

type Props = {
  experiment: Experiment;
  state: SimulationState;
  theme: ExperimentTheme;
  onInteract: (interaction: Interaction, value?: number) => void;
  /** Ends the instrument's animation (simulation state only). */
  onSettle: () => void;
  onRestart: () => void;
  onContinue: () => void;
  canContinue: boolean;
};

const TOUCH = "min-h-[44px] min-w-[44px]";

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The Beer–Lambert bench: equipment, instruction and readout on one screen. Every
 * control dispatches a real engine interaction. Animation is driven by the engine's
 * running flag; the timer below only ends it, and is cleared on reset or unmount.
 */
export default function BeerLambertLab({
  experiment,
  state,
  theme,
  onInteract,
  onSettle,
  onRestart,
  onContinue,
  canContinue,
}: Props) {
  const interactions = useMemo(() => experiment.steps.flatMap((s) => s.interactions), [experiment.steps]);
  const step = experiment.steps.find((s) => s.index === state.currentStepIndex) ?? experiment.steps[0];
  const [notice, setNotice] = useState<string | null>(null);

  /* Animation: the engine sets `running`; this timer clears it. Cleared when running
     ends (including on reset, which clears the flag) and on unmount. */
  useEffect(() => {
    if (!state.running) return;
    const t = window.setTimeout(onSettle, reducedMotion() ? 0 : BL_ANIMATION_MS);
    return () => window.clearTimeout(t);
  }, [state.running, onSettle]);

  const readings: CalibrationPoint[] = BL_SIM.standardsMgPerL.flatMap((mgPerL, i) => {
    const o = state.observations.find((x) => x.id === BL_STANDARD_OBS(i));
    return o && typeof o.value === "number" ? [{ x: mgPerL, y: o.value }] : [];
  });
  const unknownObs = state.observations.find((x) => x.id === BL_UNKNOWN_OBS);
  const unknownAbs = unknownObs && typeof unknownObs.value === "number" ? unknownObs.value : null;
  const lastReading = [...state.observations]
    .filter((o) => o.id.startsWith("obs-bl-") && typeof o.value === "number")
    .pop();
  const zeroed = state.flags["bl-zeroed"] === true;

  const press = (id: string) => {
    const interaction = interactions.find((i) => i.id === id);
    if (!interaction) return;
    const reason = beerLambertBlockReason(interaction, state, BEER_LAMBERT_DEFINITION);
    if (reason) {
      setNotice(reason);
      return;
    }
    setNotice(null);
    onInteract(interaction);
  };

  const done = (id: string) => state.completedActions.includes(id);
  const standardIds = BL_SIM.standardsMgPerL.map((_, i) => `int-bl-read-${i}`);
  const pickIds = [
    ["int-bl-pick-spectrophotometer", "Spectrophotometer"],
    ["int-bl-pick-cuvette", "Cuvette"],
    ["int-bl-pick-standards", "Standards"],
    ["int-bl-pick-blank", "Blank"],
    ["int-bl-pick-unknown", "Unknown"],
  ] as const;

  const btn = (active: boolean) =>
    `${TOUCH} rounded-xl border px-3 py-2 text-left text-[13px] font-medium transition-colors disabled:opacity-45 ${
      active ? "border-ember bg-ember/15" : "border-white/15 bg-white/[0.04]"
    }`;

  return (
    <div className="min-w-0 max-w-full" data-bl-lab>
      <p className="font-mono text-[10px] uppercase tracking-[0.22em]" style={{ color: theme.panel.dim }}>
        Simulation · Beer–Lambert calibration
      </p>
      <p className="mt-1 text-[11px] leading-relaxed" style={{ color: theme.panel.muted }}>
        Path length {BL_SIM.pathLengthCm.toFixed(2)} cm, the standards and the noise are simulation parameters, not instrument
        specifications.
      </p>

      {/* Instruction */}
      <section
        aria-label="Current step"
        className="mt-4 rounded-2xl border p-4"
        style={{ background: theme.panel.background, borderColor: theme.panel.border }}
      >
        <p className="font-mono text-[9px] uppercase tracking-[0.2em]" style={{ color: theme.panel.dim }}>
          {step?.phase === "perform" ? "Perform" : "Prepare"} · {step?.title}
        </p>
        <p className="mt-2 text-[14px] leading-snug" style={{ color: theme.panel.text }}>
          {step?.instruction}
        </p>
        {step?.why && (
          <details className="mt-2">
            <summary className={`${TOUCH} inline-flex cursor-pointer items-center text-[12px] underline`} style={{ color: theme.panel.muted }}>
              Why?
            </summary>
            <p className="pb-2 text-[12px] leading-relaxed" style={{ color: theme.panel.muted }}>
              {step.why}
            </p>
          </details>
        )}
        {notice && (
          <p role="status" aria-live="polite" className="mt-2 text-[12px] leading-relaxed text-ember">
            {notice}
          </p>
        )}
      </section>

      {/* Equipment + readout */}
      <section
        aria-label="Spectrophotometer"
        className="mt-4 rounded-2xl border p-4"
        style={{ background: theme.panel.background, borderColor: theme.panel.border }}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] font-medium" style={{ color: theme.panel.text }}>
            Spectrophotometer
          </p>
          <span
            className="rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em]"
            style={{ borderColor: theme.panel.border, color: zeroed ? theme.panel.text : theme.panel.muted }}
          >
            {zeroed ? "Zeroed on blank" : "Not zeroed"}
          </span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-[0.2em]" style={{ color: theme.panel.dim }}>
              Last reading
            </p>
            <p
              data-bl-readout
              aria-live="polite"
              className="mt-1 font-mono text-3xl font-semibold tabular-nums"
              style={{ color: theme.panel.text }}
            >
              {state.running ? "…" : lastReading && typeof lastReading.value === "number" ? lastReading.value.toFixed(3) : "—"}
              <span className="ml-1 text-[11px]" style={{ color: theme.panel.dim }}>AU</span>
            </p>
          </div>
          <div className="h-2 w-28 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
            <div
              className="h-full bg-ember transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{
                width: `${Math.min(100, ((lastReading && typeof lastReading.value === "number" ? lastReading.value : 0) / 0.6) * 100)}%`,
              }}
            />
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed" style={{ color: theme.panel.muted }}>
          {state.running ? "Reading in progress. Controls are paused until it finishes." : "Readings are taken with the instrument's current zero."}
        </p>
      </section>

      {/* Graph */}
      <section
        aria-label="Calibration graph"
        className="mt-4 rounded-2xl border p-3"
        style={{ background: theme.panel.background, borderColor: theme.panel.border }}
      >
        <BeerLambertGraph points={readings} unknownAbsorbance={unknownAbs} tone="dark" compact />
      </section>

      {/* Targets */}
      <section className="mt-4 grid grid-cols-2 gap-2 min-w-0" aria-label="Bench controls">
        {pickIds.map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-bl-control={id}
            onClick={() => press(id)}
            disabled={state.running}
            aria-pressed={done(id)}
            className={btn(done(id))}
            style={{ color: theme.panel.text }}
          >
            {done(id) ? "✓ " : ""}Select {label.toLowerCase()}
          </button>
        ))}
        <button
          type="button"
          data-bl-control="int-bl-blank"
          onClick={() => press("int-bl-blank")}
          disabled={state.running}
          aria-pressed={done("int-bl-blank")}
          className={btn(done("int-bl-blank"))}
          style={{ color: theme.panel.text }}
        >
          {done("int-bl-blank") ? "✓ " : ""}Zero on blank
        </button>
        {BL_SIM.standardsMgPerL.map((c, i) => (
          <button
            key={standardIds[i]}
            type="button"
            data-bl-control={standardIds[i]}
            onClick={() => press(standardIds[i])}
            disabled={state.running}
            aria-pressed={done(standardIds[i])}
            className={btn(done(standardIds[i]))}
            style={{ color: theme.panel.text }}
          >
            {done(standardIds[i]) ? "✓ " : ""}Read {c} mg/L
          </button>
        ))}
        <button
          type="button"
          data-bl-control="int-bl-read-unknown"
          onClick={() => press("int-bl-read-unknown")}
          disabled={state.running}
          aria-pressed={done("int-bl-read-unknown")}
          className={`${btn(done("int-bl-read-unknown"))} col-span-2`}
          style={{ color: theme.panel.text }}
        >
          {done("int-bl-read-unknown") ? "✓ " : ""}Read the unknown sample
        </button>
      </section>

      {/* Measurement record */}
      <section className="mt-4 rounded-2xl border p-4" style={{ background: theme.panel.background, borderColor: theme.panel.border }}>
        <p className="font-mono text-[9px] uppercase tracking-[0.2em]" style={{ color: theme.panel.dim }}>
          Recorded ({readings.length}/{BL_SIM.standardsMgPerL.length} standards{unknownAbs !== null ? ", unknown" : ""})
        </p>
        <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] tabular-nums" style={{ color: theme.panel.text }}>
          {readings.map((r) => (
            <li key={r.x}>
              {r.x} mg/L → {r.y.toFixed(3)} AU
            </li>
          ))}
          {unknownAbs !== null && <li>Unknown → {unknownAbs.toFixed(3)} AU</li>}
        </ul>
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onRestart}
          className={`${TOUCH} rounded-full border px-5 py-2 text-[13px] font-medium`}
          style={{ borderColor: theme.panel.border, color: theme.panel.text }}
        >
          Restart
        </button>
        <button
          type="button"
          onClick={onContinue}
          disabled={!canContinue}
          className={`${TOUCH} rounded-full bg-ember px-6 py-2 text-[13px] font-semibold text-white disabled:opacity-45`}
        >
          Continue to Observe →
        </button>
      </div>
      {!canContinue && (
        <p className="mt-2 text-[11.5px]" style={{ color: theme.panel.muted }}>
          Continue unlocks when every bench control has been used.
        </p>
      )}
    </div>
  );
}
