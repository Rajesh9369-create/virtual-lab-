import { useMemo } from "react";
import type { SimulationState } from "../../../engine/simulation";
import {
  checkArithmetic,
  checkConceptual,
  checkMeasurement,
  type CheckCode,
} from "../../../engine/beerLambert";
import { beerLambertLearnerRecord } from "../../../engine/beerLambertLab";
import { beerLambertHints, type BeerLambertHint } from "../../../engine/beerLambert";

/** Joins the hints for the named checks into one line of text. */
export function hintText(hints: BeerLambertHint[], ...checks: BeerLambertHint["check"][]): string {
  return hints
    .filter((h) => checks.includes(h.check))
    .map((h) => (h.formula ? `${h.message} Formula: ${h.formula}.` : h.message))
    .join(" ");
}
import { beerLambertEvidence } from "../../../progress/practical";
import { BEER_LAMBERT_EXPERIMENT_ID } from "../../../engine/beerLambert";
import { BL_CONCEPT_ID, BL_SLOPE_ID, BL_UNKNOWN_ID } from "./BeerLambertCalculate";

const CONCEPT_NOTE = {
  correct:
    "Matches the opened source: at higher concentration, particle interaction can change the absorptivity (LibreTexts 13.2).",
  wrong:
    "Does not match the opened source. The source attributes departures at higher concentration to particle interaction (and, for negative deviation, to stray radiation).",
};

type Props = {
  state: SimulationState;
  values: Record<string, string>;
};

const REASON: Partial<Record<CheckCode, string>> = {
  incomplete: "Not every standard, the unknown or a typed answer is present yet.",
  "invalid-input": "A typed answer is not a number.",
  "calculation-error": "The typed slope or unknown does not match the least-squares fit of your own readings.",
  "conceptual-error": "The conceptual choice does not match the source.",
  "no-blank": "The first reading was taken without zeroing the instrument on the blank.",
};

function Row({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <li className="grid gap-1 border-b border-clay/70 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-6">
      <p className="text-[12.5px] font-medium text-ink">
        <span className={ok ? "text-ember" : "text-smoke"} aria-hidden="true">{ok ? "✓ " : "○ "}</span>
        {label}
      </p>
      <p className="text-[12.5px] leading-relaxed text-smoke">{detail}</p>
    </li>
  );
}

/**
 * RESULT — three separate checks (measurement, arithmetic, conceptual) and the credit
 * decision, which comes from the existing practical-evidence gate. A correct
 * calculation with no blank is shown as a measurement reason, not an arithmetic one.
 */
export default function BeerLambertResult({ state, values }: Props) {
  const record = useMemo(
    () =>
      beerLambertLearnerRecord(state, {
        slope: values[BL_SLOPE_ID] ?? "",
        unknown: values[BL_UNKNOWN_ID] ?? "",
        concept: values[BL_CONCEPT_ID] ?? null,
      }),
    [state, values]
  );
  const measurement = checkMeasurement(record);
  const arithmetic = checkArithmetic(record);
  const conceptual = checkConceptual(record.conceptOption);
  const evidence = beerLambertEvidence(BEER_LAMBERT_EXPERIMENT_ID, 0, true, record);
  const hints = useMemo(() => beerLambertHints(record), [record]);
  const reasons = [measurement, arithmetic, conceptual]
    .filter((c) => !c.validated)
    .map((c) => REASON[c.code])
    .filter((r): r is string => Boolean(r));

  return (
    <div className="animate-swap min-w-0 max-w-full">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="text-sm font-medium text-ink">Result</h2>
        <span className="font-mono text-[10px] tracking-[0.24em] text-smoke/70">STAGE 07</span>
      </div>

      <div
        className={`mt-6 rounded-[22px] border px-6 py-6 ${
          evidence.creditable ? "border-ember bg-ember/5" : "border-clay bg-white/70"
        }`}
        data-bl-credit={evidence.creditable ? "credited" : "not-credited"}
      >
        <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-smoke">
          {evidence.creditable ? "Practical evidence credited" : "Not credited"} · General practice
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink">
          {evidence.creditable
            ? "This attempt has creditable practical evidence. Mastery still depends on the viva, and is self-attested and stored on this device."
            : reasons.length
              ? `Not credited: ${reasons.join(" ")}`
              : "Not credited yet."}
        </p>
      </div>

      <ul className="mt-6 border-t border-clay">
        <Row
          label="Measurement"
          ok={measurement.validated}
          detail={
            measurement.code === "correct"
              ? "The instrument was zeroed on the blank before the first reading."
              : measurement.code === "no-blank"
                ? "The first reading was taken without zeroing on the blank. Its background offset is part of the readings, so this is a measurement error, not an arithmetic one."
                : "Read every standard and the unknown to check the measurement."
          }
        />
        <Row
          label="Arithmetic"
          ok={arithmetic.validated}
          detail={
            arithmetic.code === "correct"
              ? "Your slope and unknown match the fit of your own readings (within the simulation tolerance)."
              : hintText(hints, "arithmetic", "input") || "Type the slope and the unknown in Calculate."
          }
        />
        <Row
          label="Conceptual"
          ok={conceptual.validated}
          detail={
            conceptual.code === "correct"
              ? CONCEPT_NOTE.correct
              : hintText(hints, "conceptual") || "Choose an explanation in Calculate."
          }
        />
      </ul>
      <p className="mt-4 text-[11px] leading-relaxed text-smoke">
        The three checks are separate: a measurement error does not change the arithmetic check. The 1 % arithmetic
        tolerance is a simulation parameter for this educational check, not an acceptance limit.
      </p>
    </div>
  );
}
