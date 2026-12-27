import { useMemo } from "react";
import type { SimulationState } from "../../../engine/simulation";
import { BL_CONCEPT_OPTIONS } from "../../../engine/beerLambert";
import { BL_STANDARD_OBS, BL_UNKNOWN_OBS } from "../../../engine/beerLambertLab";
import { BL_SIM, beerLambertHints } from "../../../engine/beerLambert";
import { beerLambertLearnerRecord } from "../../../engine/beerLambertLab";
import BeerLambertGraph, { type CalibrationPoint } from "./BeerLambertGraph";

export const BL_SLOPE_ID = "bl-slope";
export const BL_UNKNOWN_ID = "bl-unknown";
export const BL_CONCEPT_ID = "bl-concept";

/** Conceptual-check wording. Each option is checked against the opened LibreTexts 13.2 page. */
const CONCEPT_CHOICES: { id: string; text: string }[] = [
  { id: BL_CONCEPT_OPTIONS.interaction, text: "Analyte particles interact at higher concentration, which can change the absorptivity" },
  { id: BL_CONCEPT_OPTIONS.alwaysLinear, text: "Beer's law is linear at every concentration" },
  { id: BL_CONCEPT_OPTIONS.pathChange, text: "The cell path length changes with concentration" },
  { id: BL_CONCEPT_OPTIONS.unitsBlock, text: "Absorbance has no units, so it cannot be plotted" },
];

type Props = {
  state: SimulationState;
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
};

function parseTyped(raw: string | undefined): { value: number | null; error: string | null } {
  const t = (raw ?? "").trim();
  if (t === "") return { value: null, error: null };
  const n = Number(t);
  return Number.isFinite(n) ? { value: n, error: null } : { value: null, error: "Type a number." };
}

/** CALCULATE — the learner types the slope and the unknown. Nothing automatic is shown as the answer. */
export default function BeerLambertCalculate({ state, values, onChange }: Props) {
  const points: CalibrationPoint[] = useMemo(
    () =>
      BL_SIM.standardsMgPerL.flatMap((mgPerL, i) => {
        const o = state.observations.find((x) => x.id === BL_STANDARD_OBS(i));
        return o && typeof o.value === "number" ? [{ x: mgPerL, y: o.value }] : [];
      }),
    [state.observations]
  );
  const unknownObs = state.observations.find((x) => x.id === BL_UNKNOWN_OBS);
  const unknownAbs = unknownObs && typeof unknownObs.value === "number" ? unknownObs.value : null;
  /* Feedback shows only once something is typed or chosen, and never prints the correct values. */
  const hints = useMemo(() => {
    const typed = [values[BL_SLOPE_ID], values[BL_UNKNOWN_ID], values[BL_CONCEPT_ID]].some((v) => (v ?? "").trim() !== "");
    if (!typed) return [];
    return beerLambertHints(
      beerLambertLearnerRecord(state, {
        slope: values[BL_SLOPE_ID] ?? "",
        unknown: values[BL_UNKNOWN_ID] ?? "",
        concept: values[BL_CONCEPT_ID] ?? null,
      })
    );
  }, [state, values]);
  const slope = parseTyped(values[BL_SLOPE_ID]);
  const unknown = parseTyped(values[BL_UNKNOWN_ID]);

  return (
    <div className="animate-swap min-w-0 max-w-full">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="text-sm font-medium text-ink">Calculate</h2>
        <span className="font-mono text-[10px] tracking-[0.24em] text-smoke/70">STAGE 05</span>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1fr] lg:gap-12">
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-smoke">Your calculation</p>

          <div className="mt-4">
            <label htmlFor={BL_SLOPE_ID} className="block text-[12.5px] font-medium text-ink">
              Calibration slope
              <span className="ml-1.5 font-mono text-[11px] font-normal text-smoke">(AU per mg/L)</span>
            </label>
            <input
              id={BL_SLOPE_ID}
              type="text"
              inputMode="decimal"
              value={values[BL_SLOPE_ID] ?? ""}
              onChange={(e) => onChange(BL_SLOPE_ID, e.target.value)}
              aria-invalid={slope.error ? "true" : undefined}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-clay bg-white px-4 py-2.5 font-mono text-sm tabular-nums text-ink focus:outline-none"
              placeholder="—"
            />
            {slope.error && <p className="mt-1 text-[11px] text-ember-deep">{slope.error}</p>}
          </div>

          <div className="mt-5">
            <label htmlFor={BL_UNKNOWN_ID} className="block text-[12.5px] font-medium text-ink">
              Unknown concentration
              <span className="ml-1.5 font-mono text-[11px] font-normal text-smoke">(mg/L)</span>
            </label>
            <input
              id={BL_UNKNOWN_ID}
              type="text"
              inputMode="decimal"
              value={values[BL_UNKNOWN_ID] ?? ""}
              onChange={(e) => onChange(BL_UNKNOWN_ID, e.target.value)}
              aria-invalid={unknown.error ? "true" : undefined}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-clay bg-white px-4 py-2.5 font-mono text-sm tabular-nums text-ink focus:outline-none"
              placeholder="—"
            />
            {unknown.error && <p className="mt-1 text-[11px] text-ember-deep">{unknown.error}</p>}
          </div>

          <fieldset className="mt-7 min-w-0">
            <legend className="text-[12.5px] font-medium text-ink">
              Conceptual check: why can a high-concentration standard depart from the straight line?
            </legend>
            <div className="mt-3 grid gap-2">
              {CONCEPT_CHOICES.map((c) => (
                <label
                  key={c.id}
                  className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-clay bg-white/80 px-4 py-3 text-[13px] leading-snug text-ink"
                >
                  <input
                    type="radio"
                    name={BL_CONCEPT_ID}
                    value={c.id}
                    checked={values[BL_CONCEPT_ID] === c.id}
                    onChange={() => onChange(BL_CONCEPT_ID, c.id)}
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <span>{c.text}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {hints.length > 0 && (
            <ul className="mt-5 grid gap-2" aria-label="Feedback on your entries" data-bl-hints>
              {hints.map((h, i) => (
                <li key={i} className="rounded-xl border border-clay bg-white/80 px-4 py-3 text-[12.5px] leading-relaxed text-ink">
                  {h.message}
                  {h.formula ? <span className="mt-1 block font-mono text-[11.5px] text-smoke">Formula: {h.formula}</span> : null}
                </li>
              ))}
            </ul>
          )}

          <p className="mt-6 text-[11.5px] leading-relaxed text-smoke">
            Work out the slope and the unknown from your own readings. Your typed answers are the only values assessed. Results appear in the Result stage.
          </p>
          {(state.observations.filter((o) => o.id.startsWith("obs-bl-") && o.value !== null).length < BL_SIM.standardsMgPerL.length + 1) && (
            <p className="mt-2 text-[11.5px] text-ember-deep">
              Not every standard or the unknown has been read yet. Complete the Perform stage first.
            </p>
          )}
        </div>

        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-smoke">Calibration graph</p>
          <div className="mt-4 rounded-[22px] border border-clay bg-white/70 p-4">
            <BeerLambertGraph points={points} unknownAbsorbance={unknownAbs} tone="light" />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-smoke">
            The line is drawn from your recorded readings. The unknown is marked at its absorbance. Its concentration is not shown; you read it from the line.
          </p>
        </div>
      </div>
    </div>
  );
}
