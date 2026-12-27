import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { presentationOf } from "../../data/presentation";
import type { Experiment, ExperimentStageId, Interaction } from "../../engine/types";
import { EXPERIMENT_STAGES } from "../../engine/types";
import {
  bindReset,
  createSimulationState,
  reachableStages,
  simulationReducer,
  type SimulationAction,
} from "../../engine/simulation";
import {
  evaluateAll,
  evaluateCalculation,
  type CalculationResult,
  type CalculationInput,
} from "../../engine/calculations";
import {
  deriveTitration,
  repeatTitrationActions,
  titrationActions,
} from "../../engine/titration";
import { themeFor } from "../../engine/theme";
import { pkActions, PK_KEYS } from "../../engine/pharmacokinetics";
import {
  assessDilution,
  deriveDilution,
  dilutionActions,
  dilutionStateFrom,
  type DilutionAssessment,
} from "../../engine/dilution";
import { recordDoseResponse } from "../../engine/pharmacology";
import {
  PKD_KEYS,
  PKD_TIME_MAX,
  derivePKDynamics as derivePKD,
  halfLifeFrom,
} from "../../engine/pkDynamics";
import PKLab from "./lab/PKLab";
import DoseResponseLab from "../simulation/DoseResponseLab";
import PKDynamicsLab from "../simulation/PKDynamicsLab";
import ClinicalLab from "../simulation/ClinicalLab";
import ActivityRunner from "../clinical/ActivityRunner";
import { ACTIVITY_BY_EXPERIMENT_ID } from "../../data/clinicalActivities";
import DilutionLab from "./lab/DilutionLab";
import DilutionCalculate, { STUDENT_ALIQUOT_ID } from "./dilution/DilutionCalculate";
import DilutionResult from "./dilution/DilutionResult";
import BeerLambertLab from "./beerLambert/BeerLambertLab";
import BeerLambertCalculate, { BL_CONCEPT_ID, BL_SLOPE_ID, BL_UNKNOWN_ID } from "./beerLambert/BeerLambertCalculate";
import BeerLambertResult from "./beerLambert/BeerLambertResult";
import BeerLambertGraph from "./beerLambert/BeerLambertGraph";
import {
  beerLambertActions,
  beerLambertLearnerRecord,
  beerLambertPoints,
  beerLambertUnknownAbsorbance,
} from "../../engine/beerLambertLab";
import { BEER_LAMBERT_DEFINITION } from "../../data/beerLambert";
import { beerLambertEvidence, dilutionEvidence, titrationEvidence } from "../../progress/practical";
import { LabCalculate, LabInterpret, LabObserve, LabResult } from "./lab/StagePanels";
import VivaEngine from "../viva/VivaEngine";
import { vivaBankFor } from "../../data/viva";
import {
  clearAttempt,
  recordEvent,
  recordPracticalEvidence,
  recordProcedureCompleted,
  recordStage,
  recordViva,
  useProgress,
} from "../../progress/store";
import { isPracticalExperiment } from "../../progress/practical";
import { scopedHref, type ProgressScope } from "../../progress/scope";
import EvidencePanel from "../evidence/EvidencePanel";
import { referencesForExperiment } from "../../data/references";
import type { VivaScore } from "../../engine/viva";
import StageIntroduction from "./StageIntroduction";
import StageBench from "./StageBench";
import TeachBackPanel from "../teachback/TeachBackPanel";
import {
  StageAssessment,
  StageCalculate,
  StageInterpret,
  StageObserve,
  StageResult,
} from "./StageSummary";
import TitrationLab from "./lab/TitrationLab";
import TitrationCalculate from "./titration/TitrationCalculate";
import {
  TitrationInterpret,
  TitrationObserve,
  TitrationResult,
} from "./titration/TitrationOutcome";

/* ------------------------------------------------------------- Feedback */

function FeedbackPill({
  message,
  kind,
  seq,
}: {
  message: string;
  kind: string;
  seq: number;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2200);
    return () => clearTimeout(t);
  }, [seq]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-6"
    >
      <p
        className={`flex items-center gap-2.5 rounded-full bg-ink px-5 py-3 text-[13px] font-medium text-bone shadow-xl transition-all duration-300 ${
          visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        <span
          aria-hidden="true"
          className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
            kind === "attention" ? "bg-clay text-ink" : "bg-ember text-white"
          }`}
        >
          {kind === "attention" ? "!" : "✓"}
        </span>
        {message}
      </p>
    </div>
  );
}

/** Visual feedback per interaction type — never the only channel. */
const FEEDBACK_BY_TYPE: Record<
  Interaction["type"],
  { kind: "success" | "info" | "attention"; message: string }
> = {
  select: { kind: "success", message: "Selected" },
  adjust: { kind: "success", message: "Parameter set" },
  add: { kind: "success", message: "Reagent added" },
  press: { kind: "info", message: "Pressed" },
  toggle: { kind: "info", message: "Toggled" },
  start: { kind: "success", message: "Action started" },
  stop: { kind: "info", message: "Stopped" },
};

/* ------------------------------------------------------------ Stage rail */

function StageRail({
  active,
  reached,
  onSelect,
}: {
  active: ExperimentStageId;
  reached: Set<ExperimentStageId>;
  onSelect: (id: ExperimentStageId) => void;
}) {
  const activeIndex = EXPERIMENT_STAGES.findIndex((s) => s.id === active);
  const railRef = useRef<HTMLOListElement | null>(null);

  /* Keep the current stage visible inside the rail. Scrolls only the rail, never the page. */
  useEffect(() => {
    const rail = railRef.current;
    const current = rail?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!rail || !current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const railBox = rail.getBoundingClientRect();
    const btnBox = current.getBoundingClientRect();
    const left = rail.scrollLeft + (btnBox.left - railBox.left) - (railBox.width - btnBox.width) / 2;
    rail.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
  }, [active]);

  return (
    <div className="sticky top-[75px] z-40 border-y border-clay/70 bg-bone/85 backdrop-blur-xl">
      <div className="container relative">
        <ol
          ref={railRef}
          className="-mx-1 flex gap-1 overflow-x-auto px-1 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Experiment stages"
        >
          {EXPERIMENT_STAGES.map((stage, i) => {
            const isActive = stage.id === active;
            const isReached = reached.has(stage.id);
            const isPast = i < activeIndex;

            return (
              <li key={stage.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onSelect(stage.id)}
                  disabled={!isReached}
                  aria-current={isActive ? "step" : undefined}
                  className={`group flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-full px-3 py-2 transition-colors duration-300 disabled:cursor-not-allowed sm:min-h-0 ${
                    isActive ? "bg-ink" : "hover:bg-white/70"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[9px] transition-colors duration-300 ${
                      isActive
                        ? "bg-ember text-white"
                        : isPast
                          ? "bg-ember/25 text-ember-deep"
                          : isReached
                            ? "border border-clay bg-white text-smoke"
                            : "border border-clay/70 bg-transparent text-smoke/50"
                    }`}
                  >
                    {isPast ? "✓" : String(i + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={`whitespace-nowrap text-[12px] transition-colors duration-300 ${
                      isActive
                        ? "font-medium text-bone"
                        : isReached
                          ? "text-smoke group-hover:text-ink"
                          : "text-smoke/50"
                    }`}
                  >
                    <span className="hidden sm:inline">{stage.label}</span>
                    <span className="sm:hidden">{stage.short}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {/* Scroll cue: a soft fade on the trailing edge while more stages sit off-screen. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 sm:hidden"
          style={{ background: "linear-gradient(to left, rgba(244,240,236,0.95), rgba(244,240,236,0))" }}
        />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Shell */

export default function ExperimentShell({
  experiment,
  scope,
}: {
  experiment: Experiment;
  /** Launch context: the programme (or general practice) this attempt belongs to. */
  scope: ProgressScope;
}) {
  bindReset(experiment);

  const [state, dispatch] = useReducer(
    simulationReducer,
    experiment,
    createSimulationState
  );
  const [stage, setStage] = useState<ExperimentStageId>("introduction");

  /** Learner-entered calculation values, keyed by calculation input id. */
  const [calcValues, setCalcValues] = useState<Record<string, string>>({});

  /** Session-only viva result, shown on the summary stage. */
  const [vivaResult, setVivaResult] = useState<VivaScore | null>(null);

  const vivaBank = vivaBankFor(experiment.id);

  const labels = presentationOf(
    experiment.id,
    experiment.status,
    experiment.source.status
  );

  const titration =
    experiment.simulation.kind === "titration"
      ? experiment.simulation.model
      : null;
  const pk =
    experiment.simulation.kind === "pharmacokinetics"
      ? experiment.simulation.model
      : null;
  const dilution =
    experiment.simulation.kind === "dilution" ? experiment.simulation.model : null;
  const doseResponse = experiment.simulation.kind === "doseResponse";
  const pkDynamics = experiment.simulation.kind === "pkDynamics";
  const clinicalCase = experiment.simulation.kind === "clinicalCase";
  const clinicalActivity = experiment.simulation.kind === "clinicalActivity";
  const beerLambert = experiment.simulation.kind === "beerLambert";
  const activityData = clinicalActivity
    ? ACTIVITY_BY_EXPERIMENT_ID[experiment.id]
    : null;
  const immersiveLab =
    titration || pk || dilution || doseResponse || pkDynamics || clinicalCase || clinicalActivity || beerLambert;

  const titrationView = useMemo(
    () => (titration ? deriveTitration(titration, state) : null),
    [titration, pk, dilution, state]
  );

  /** True while the learner is inside the laboratory itself. */
  const immersive =
    (stage === "prepare" || stage === "perform") && Boolean(immersiveLab);

  const reached = useMemo(
    () => reachableStages(state, experiment),
    [state, experiment]
  );

  /* Auto-advance within a phase once the current step is complete. */
  useEffect(() => {
    const current = experiment.steps.find(
      (s) => s.index === state.currentStepIndex
    );
    if (!current) return;
    const complete = current.interactions.every((i) =>
      state.completedActions.includes(i.id)
    );
    if (!complete) return;
    /* Only advance to a step in the same phase — crossing from Prepare into
       Perform stays a deliberate choice made in the stage rail. */
    const next = experiment.steps.find(
      (s) => s.index > state.currentStepIndex && s.phase === current.phase
    );
    if (next) dispatch({ type: "SET_STEP", index: next.index });
  }, [state.completedActions, state.currentStepIndex, experiment.steps]);

  const heroVisual = experiment.visuals.find((v) => v.role === "heroVisual");

  /** Evidence for this experiment, resolved from the reference registry. */
  const evidence = useMemo(
    () => referencesForExperiment(experiment.id),
    [experiment.id]
  );

  /** The laboratory is themed to its subject, not to the website. */
  const theme = useMemo(() => themeFor(experiment.themeId), [experiment.themeId]);

  /* Every stage reached becomes part of the student's learning record. */
  useEffect(() => {
    recordStage(scope, experiment.id, stage);
    if (stage === "prepare" || stage === "perform") {
      recordEvent({
            scope,
        type: "experimentStarted",
        experimentId: experiment.id,
        subjectId: experiment.subjectId,
        label: `Started ${experiment.title}`,
      });
    }
    /* Reaching Result is navigation only. Completion is decided from recorded
       procedure and assessment evidence (see progress/assessment.ts). */
  }, [scope, stage, experiment.id, experiment.subjectId, experiment.title]);

  /* Procedure completion: every required step's interactions done. Recorded
     once; the Result screen never counts as completion. */
  const procedureDone = useMemo(
    () =>
      !clinicalActivity &&
      !clinicalCase &&
      experiment.steps.length > 0 &&
      experiment.steps.every((step) =>
        step.interactions.every((i) => state.completedActions.includes(i.id))
      ),
    [experiment.steps, state.completedActions, clinicalActivity, clinicalCase]
  );
  useEffect(() => {
    if (procedureDone) recordProcedureCompleted(scope, experiment.id);
  }, [procedureDone, experiment.id, scope]);

  /* Practical evidence mirrors the attempt on screen. It is re-derived from the live
     state on every change, so it always describes the current attempt, and is credited
     only when the simulated measurement AND the learner's typed calculation are both
     validated. Automatic working and visiting Result never count. */
  /* Shown on the viva summary: a practical run is not counted until the attempt's
     measurement and typed calculation are both validated. */
  const progressNow = useProgress(scope);
  const practicalNotCredited =
    isPracticalExperiment(experiment.id) &&
    progressNow.practicalEvidence[experiment.id]?.creditable !== true;

  useEffect(() => {
    if (!titration && !dilution) return;
    if (titration) {
      recordPracticalEvidence(
        scope,
        titrationEvidence({
          experimentId: experiment.id,
          now: Date.now(),
          procedureComplete: procedureDone,
          model: titration,
          observations: state.observations,
          typedAnswer: calcValues["student-answer"] ?? "",
          titrantConcentrationEntered: calcValues["in-titrant-concentration"] ?? "",
        })
      );
    }
  }, [titration, dilution, experiment.id, procedureDone, state.observations, calcValues]);


  /** Full restart — simulation, apparatus, measurements, guidance, stage. */
  const restartExperiment = useCallback(() => {
    /* Restart clears this attempt's practical evidence and incomplete viva, but
       keeps completed history and mastery. */
    clearAttempt(scope, experiment.id);
    dispatch({ type: "RESET" });
    setCalcValues({});
    setVivaResult(null);
    setStage("introduction");
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }, [experiment.id]);

  /** Can the learner leave the bench for the next stage? */
  const canContinue = useMemo(() => {
    if (!immersiveLab) return false;
    const phase = stage === "prepare" ? "prepare" : "perform";
    const phaseSteps = experiment.steps.filter((st) => st.phase === phase);
    return (
      phaseSteps.length > 0 &&
      phaseSteps.every((st) =>
        st.interactions.every((i) => state.completedActions.includes(i.id))
      )
    );
  }, [stage, state.completedActions, experiment.steps, immersiveLab]);

  /**
   * Move on from the bench once a phase is finished, so the learner is never
   * left waiting on a step list that has nothing left to do.
   */
  useEffect(() => {
    if (!titration) return;
    if (stage !== "prepare" && stage !== "perform") return;

    const phase = stage === "prepare" ? "prepare" : "perform";
    const phaseSteps = experiment.steps.filter((s) => s.phase === phase);
    if (phaseSteps.length === 0) return;
    const finished = phaseSteps.every((s) =>
      s.interactions.every((i) => state.completedActions.includes(i.id))
    );
    if (!finished) return;

    const next = stage === "prepare" ? "perform" : "observe";
    const t = window.setTimeout(() => {
      /* Advance the step index too, so the view matches the new phase. */
      if (stage === "prepare") {
        const firstPerform = experiment.steps.find(
          (s) => s.phase === "perform"
        );
        if (firstPerform) dispatch({ type: "SET_STEP", index: firstPerform.index });
      }
      setStage(next);
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }, 1000);
    return () => window.clearTimeout(t);
  }, [stage, state.completedActions, experiment.steps, titration]);

  /* Titration result, computed from the learner's entered values. */
  /** Values for the generic result stage. */
  const labCalculated = useMemo(() => {
    if (!immersiveLab) return [];
    return experiment.calculations.map((def) => {
      const inputs: CalculationInput[] = def.inputs.map((input) => {
        const raw = calcValues[input.id];
        const parsed = raw !== undefined && raw !== "" ? Number(raw) : NaN;
        return {
          id: input.id,
          label: input.label,
          value: Number.isFinite(parsed) ? parsed : null,
          unit: input.unit,
          origin: input.fromObservationId ? ("simulation" as const) : ("manual" as const),
        };
      });
      const res = evaluateCalculation(def, inputs);
      return {
        label: def.output.label,
        value:
          res.computed && res.value !== null ? String(res.value) : "—",
      };
    });
  }, [immersiveLab, experiment.calculations, calcValues]);

  /* The result is the student's OWN typed answer. The automatic working is
     never used as the answer, so it cannot earn calculation credit. */
  const titrationResult = useMemo((): CalculationResult | null => {
    if (!titration || experiment.calculations.length === 0) return null;
    const def = experiment.calculations[0];
    const raw = calcValues["student-answer"];
    const parsed = raw !== undefined && raw.trim() !== "" ? Number(raw) : NaN;
    const valid = Number.isFinite(parsed) && parsed >= 0;
    return {
      id: def.id,
      label: def.output.label,
      value: valid ? parsed : null,
      unit: def.output.unit,
      expression: def.expression,
      computed: valid,
      note: "Student's own answer",
    };
  }, [titration, experiment.calculations, calcValues]);

  /* Dilution: the learner's typed aliquot is assessed against an independent reference
     derived from the target only. The automatic working is never the answer. */
  const dilutionAssessment = useMemo((): DilutionAssessment | null => {
    if (!dilution) return null;
    const dstate = dilutionStateFrom(dilution, state.values, state.flags);
    const derived = deriveDilution(dilution, dstate);
    return assessDilution(
      dilution,
      { targetConcentration: dstate.targetConcentration, finalVolume: dstate.targetVolume },
      calcValues[STUDENT_ALIQUOT_ID] ?? "",
      {
        transferred: dstate.transferred,
        madeUp: dstate.madeUpToVolume,
        achievedConcentration: derived.achievedConcentration,
      }
    );
  }, [dilution, state.values, state.flags, calcValues]);

  useEffect(() => {
    if (!dilution || !dilutionAssessment) return;
    recordPracticalEvidence(
        scope,
      dilutionEvidence(experiment.id, Date.now(), procedureDone, dilutionAssessment)
    );
  }, [dilution, dilutionAssessment, experiment.id, procedureDone]);

  /* Beer–Lambert: evidence from what was read and typed. Credit goes through the gate. */
  useEffect(() => {
    if (!beerLambert) return;
    recordPracticalEvidence(
      scope,
      beerLambertEvidence(
        experiment.id,
        Date.now(),
        procedureDone,
        beerLambertLearnerRecord(state, {
          slope: calcValues[BL_SLOPE_ID] ?? "",
          unknown: calcValues[BL_UNKNOWN_ID] ?? "",
          concept: calcValues[BL_CONCEPT_ID] ?? null,
        })
      )
    );
  }, [beerLambert, experiment.id, procedureDone, state, calcValues, scope]);

  /* Latest simulation values for interactions. The interaction callback is not re-created
     * on every slider move, so it reads values through this ref to avoid stale parameters. */
  const drValuesRef = useRef(state.values);
  drValuesRef.current = state.values;
  /* Titration reads the whole latest state the same way, so a reading can
     never be taken from a stale closure after a burette move. */
  const titrationStateRef = useRef(state);
  titrationStateRef.current = state;
  /* Dilution reads the latest state the same way: a stale `values` or `flags` object
     from an earlier render must never decide what a recorded reading contains. */
  const dilutionStateRef = useRef(state);
  dilutionStateRef.current = state;
  /* Beer–Lambert reads the latest state for the same reason. */
  const beerLambertStateRef = useRef(state);
  beerLambertStateRef.current = state;
  /* Ends the instrument animation. Simulation state only. */
  const settleBeerLambert = useCallback(() => dispatch({ type: "SET_RUNNING", running: false }), []);
  /* Pharmacokinetics read the latest state the same way. Recording a reading uses the
     parameters on screen at the moment of the press, never a closure from an earlier render. */
  const pkStateRef = useRef(state);
  pkStateRef.current = state;
  const pkdStateRef = useRef(state);
  pkdStateRef.current = state;

  /* One place defines what every interaction type does. */
  const runInteraction = useCallback(
    (interaction: Interaction, value?: number) => {
      /* A titration defers all chemistry to the pure titration model. */
      if (titration) {
        titrationActions(interaction, value, titrationStateRef.current, titration).forEach(dispatch);
        return;
      }

      /* Pharmacokinetics: sliders write parameters, buttons confirm readings. */
      if (pk) {
        if (interaction.id === "pk-param" && value !== undefined) {
          const keyMap: Record<string, string> = {
            "pk-dose": PK_KEYS.dose,
            "pk-volume": PK_KEYS.volume,
            "pk-clearance": PK_KEYS.clearance,
            "pk-reference": PK_KEYS.reference,
          };
          const key = keyMap[interaction.targetId];
          if (key) dispatch({ type: "SET_VALUE", key, value });
          return;
        }
        pkActions(interaction, value, pkStateRef.current, pk).forEach(dispatch);
        return;
      }

      /* Dose–response: sliders write the model parameters. Confirm buttons only
         complete their step. Record Response writes every observation from one
         snapshot of the current state, so the observations always describe the
         same experimental state. The ref gives the latest values, not a stale
         closure. */
      if (doseResponse) {
        if (interaction.id === "dr-param" && value !== undefined) {
          dispatch({ type: "SET_VALUE", key: interaction.targetId, value });
          return;
        }
        if (interaction.id === "dr-record-response") {
          const records = recordDoseResponse(drValuesRef.current);
          if (!records) return; /* invalid state: nothing is recorded */
          const actions: SimulationAction[] = [];
          if (!state.completedActions.includes(interaction.id)) {
            actions.push({
              type: "COMPLETE_ACTION",
              interactionId: interaction.id,
              feedback: { kind: "success", message: "Recorded" },
            });
          }
          for (const r of records) {
            actions.push({
              type: "RECORD_OBSERVATION",
              record: { id: r.id, label: r.label, value: r.value, unit: r.unit, kind: "quantitative", origin: "simulation" },
            });
          }
          actions.forEach(dispatch);
          return;
        }
        if (!state.completedActions.includes(interaction.id)) {
          dispatch({
            type: "COMPLETE_ACTION",
            interactionId: interaction.id,
            feedback: { kind: "success", message: "Recorded" },
          });
        }
        return;
      }

      /* PK dynamics: route, parameters and running the clock. */
      if (pkDynamics) {
        if (interaction.id === "pkd-param" && value !== undefined) {
          dispatch({ type: "SET_VALUE", key: interaction.targetId, value });
          return;
        }
        if (interaction.id === "pkd-route") {
          dispatch({ type: "SET_VALUE", key: "pkd-route", value: value ?? 1 });
          return;
        }
        /* Latest parameters, read from the ref so a reading always matches the screen. */
        const liveState = pkdStateRef.current;
        const pkdLive = {
          route: ((liveState.values["pkd-route"] ?? 1) === 0 ? "IV_BOLUS" : "ORAL") as "IV_BOLUS" | "ORAL",
          dose: liveState.values[PKD_KEYS.dose] ?? 500,
          volume: liveState.values[PKD_KEYS.volume] ?? 25,
          ka: liveState.values[PKD_KEYS.ka] ?? 1,
          ke: liveState.values[PKD_KEYS.ke] ?? 0.15,
        };
        const actions: SimulationAction[] = [];
        if (!liveState.completedActions.includes(interaction.id)) {
          actions.push({
            type: "COMPLETE_ACTION",
            interactionId: interaction.id,
            feedback: { kind: "success", message: "Recorded" },
          });
        }
        const record = (id: string, label: string, v: number | string, unit?: string) =>
          actions.push({
            type: "RECORD_OBSERVATION",
            record: { id, label, value: v, unit, kind: "quantitative", origin: "simulation" },
          });
        switch (interaction.id) {
          case "pkd-confirm-route":
            record("obs-pkd-route", "Route", (state.values["pkd-route"] ?? 1) === 0 ? "IV bolus" : "Oral");
            break;
          case "pkd-confirm-dose":
            record("obs-pkd-dose", "Dose", pkdLive.dose, "mg");
            record("obs-pkd-volume", "Volume of distribution", pkdLive.volume, "L");
            break;
          case "pkd-confirm-rates":
            record("obs-pkd-ke", "Elimination rate constant", pkdLive.ke, "1/h");
            record("obs-pkd-half-life", "Half-life", halfLifeFrom(pkdLive.ke), "h");
            break;
          case "pkd-run":
          case "pkd-record": {
            const p = {
              route: pkdLive.route,
              dose: pkdLive.dose,
              volume: pkdLive.volume,
              ka: pkdLive.ka,
              ke: pkdLive.ke,
            };
            const derived = derivePKD(p, PKD_TIME_MAX);
            record("obs-pkd-cmax", "Cmax", derived.cmax, "mg/L");
            record("obs-pkd-half-life", "Half-life", derived.halfLife, "h");
            break;
          }
          default:
            break;
        }
        actions.forEach(dispatch);
        return;
      }

      /* Beer–Lambert defers every rule (gating, busy blocking, readings) to the pure engine. */
      if (beerLambert) {
        beerLambertActions(interaction, beerLambertStateRef.current, BEER_LAMBERT_DEFINITION).forEach(dispatch);
        return;
      }

      /* Dilution defers all rules to the pure dilution model, on the latest state. */
      if (dilution) {
        dilutionActions(interaction, value, dilutionStateRef.current, dilution).forEach(dispatch);
        return;
      }

      const alreadyDone = state.completedActions.includes(interaction.id);

      if (!alreadyDone) {
        dispatch({
          type: "COMPLETE_ACTION",
          interactionId: interaction.id,
          feedback: FEEDBACK_BY_TYPE[interaction.type],
        });
      }

      switch (interaction.type) {
        case "select":
          dispatch({ type: "SELECT_OBJECT", id: interaction.targetId });
          break;

        case "adjust": {
          const v = value ?? interaction.range?.initial ?? 0;
          dispatch({
            type: "SET_PARAMETER",
            interactionId: interaction.id,
            value: v,
          });
          dispatch({ type: "ADJUST_FILL", itemId: interaction.targetId, fill: v });
          dispatch({
            type: "RECORD_OBSERVATION",
            record: {
              id: "obs-level",
              label: "Delivery level",
              value: v,
              unit: "%",
              kind: "quantitative",
              origin: "simulation",
            },
          });
          break;
        }

        case "add": {
          /* Fill the first other vessel on the bench that already holds liquid. */
          const vessel = experiment.apparatus.find(
            (a) => a.id !== interaction.targetId && typeof a.fill === "number"
          );
          if (vessel) {
            const current = state.fillLevels[vessel.id] ?? vessel.fill ?? 0;
            dispatch({
              type: "ADJUST_FILL",
              itemId: vessel.id,
              fill: Math.min(100, current + 30),
            });
          }
          dispatch({ type: "SELECT_OBJECT", id: interaction.targetId });
          break;
        }

        case "start":
        case "toggle":
        case "press":
        case "stop": {
          dispatch({ type: "SELECT_OBJECT", id: interaction.targetId });
          dispatch({ type: "SET_RUNNING", running: true });
          window.setTimeout(() => {
            dispatch({ type: "SET_RUNNING", running: false });
            dispatch({
              type: "RECORD_OBSERVATION",
              record: {
                id: "obs-appearance",
                label: "Appearance",
                value: "Observed in simulation",
                kind: "qualitative",
                origin: "simulation",
              },
            });
          }, 1200);
          break;
        }
      }
    },
    [state.completedActions, state.fillLevels, dilution, beerLambert]
  );

  const handleSelectObject = useCallback(
    (itemId: string) => {
      dispatch({ type: "SELECT_OBJECT", id: itemId });

      /* Selecting a step's target on the bench completes that interaction. */
      const step = experiment.steps.find((s) => s.index === state.currentStepIndex);
      const match = step?.interactions.find(
        (i) => i.targetId === itemId && i.type === "select"
      );
      if (match && !state.completedActions.includes(match.id)) {
        dispatch({
          type: "COMPLETE_ACTION",
          interactionId: match.id,
          feedback: { kind: "success", message: "Selected" },
        });
      }
    },
    [experiment.steps, state.currentStepIndex, state.completedActions]
  );

  const calculationInputs: CalculationInput[] = useMemo(() => {
    const inputs: CalculationInput[] = [];
    for (const [interactionId, value] of Object.entries(state.parameterValues)) {
      const interaction = experiment.steps
        .flatMap((s) => s.interactions)
        .find((i) => i.id === interactionId);
      if (interaction?.range) {
        inputs.push({
          id: interactionId,
          label: interaction.label,
          value,
          unit: interaction.range.unit,
          origin: "simulation",
        });
      }
    }
    return inputs;
  }, [state.parameterValues, experiment.steps]);

  const calculationResults = useMemo(
    () => evaluateAll(experiment.calculations, calculationInputs),
    [experiment.calculations, calculationInputs]
  );

  const goStage = (id: ExperimentStageId) => {
    setStage(id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <>
      {/* Experiment header — hidden inside the laboratory */}
      {!immersive && (
      <header className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(55% 45% at 70% 10%, rgba(242,106,33,0.06), transparent 70%)",
          }}
          aria-hidden="true"
        />
        <div className="container relative pb-10 pt-12 lg:pt-16">
          <a
            href="#/lab"
            className="group inline-flex min-h-[44px] items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.24em] text-smoke transition-colors duration-300 hover:text-ink"
          >
            <span
              className="transition-transform duration-300 group-hover:-translate-x-1"
              aria-hidden="true"
            >
              ←
            </span>
            Virtual Lab
          </a>

          <p className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.28em] text-ember-deep">
              {experiment.domain}
            </span>
            <span className="h-3 w-px bg-clay" aria-hidden="true" />
            <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-smoke">
              {experiment.yearNumber > 0 ? `Year ${String(experiment.yearNumber).padStart(2, "0")}` : "General laboratory"}
            </span>
          </p>

          <h1 className="mt-5 max-w-3xl text-[32px] font-semibold leading-[1.06] tracking-[-0.035em] text-ink [text-wrap:balance] sm:text-5xl">
            {experiment.title}
            <span className="text-ember">.</span>
          </h1>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2.5 rounded-full bg-ink px-3.5 py-1.5">
              <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                <span className="absolute h-full w-full animate-pulse-soft rounded-full bg-ember" />
                <span className="relative h-1.5 w-1.5 rounded-full bg-ember" />
              </span>
              <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-bone">
                {labels.kind}
              </span>
            </span>
            <span className="rounded-full border border-clay bg-white/60 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-smoke">
              {labels.verification}
            </span>
            {labels.related && (
              <a
                href={scopedHref(`/lab/experiment/${labels.related.slug}`, scope)}
                className="rounded-full border border-clay bg-white/60 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-ink underline-offset-4 hover:underline"
              >
                {labels.related.label} →
              </a>
            )}
            <EvidencePanel
              references={evidence}
              contextLabel={experiment.title}
              data-experiment-evidence
            />
            <button
              type="button"
              onClick={restartExperiment}
              data-restart-button
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-clay bg-white/60 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-smoke transition-colors duration-300 hover:border-ink/35 hover:text-ink"
            >
              ↻ Restart
            </button>
          </div>
        </div>
      </header>
      )}

      {/* The viva takes over the viewport, keeping the experiment's theme. */}
      {stage === "viva" && vivaBank ? (
        <VivaEngine
          experiment={experiment}
          bank={vivaBank}
          state={state}
          theme={theme}
          practicalNotCredited={practicalNotCredited}
          labelNote={
            beerLambert
              ? "Self-attested mastery, recorded on this device only. Not verified by a teacher or institution."
              : undefined
          }
          onExit={() => {
            setStage("result");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onReview={(concept) => {
            recordEvent({
            scope,
              type: "conceptReviewed",
              experimentId: experiment.id,
              subjectId: experiment.subjectId,
              topicId: concept,
              label: `Reviewed ${concept}`,
            });
            setStage("introduction");
            const reduce = window.matchMedia(
              "(prefers-reduced-motion: reduce)"
            ).matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          onRun={({ runId, score, wrongQuestionIds }) => {
            setVivaResult(score);
            recordViva({ scope, experimentId: experiment.id, runId, score, wrongQuestionIds });
          }}
        />
      ) : stage === "assessment" && vivaBank ? (
        /* Session summary — the mastery outcome of this viva attempt. */
        <div
          className="flex h-[calc(100dvh-76px)] min-h-[440px] w-full flex-col items-center justify-center overflow-hidden px-6 text-center"
          style={{ background: theme.environment.background }}
        >
          <p
            className="font-mono text-[9.5px] uppercase tracking-[0.24em]"
            style={{ color: theme.panel.dim }}
          >
            Session summary
          </p>
          {vivaResult ? (
            <>
              <p
                className="mt-5 font-mono text-3xl font-semibold uppercase tracking-[0.05em] sm:text-4xl"
                style={{ color: theme.panel.text }}
              >
                {vivaResult.mastery}
              </p>
              <p
                className="mt-3 font-mono text-[12px] tabular-nums"
                style={{ color: theme.panel.muted }}
              >
                {vivaResult.answered} of {vivaResult.assigned} answered · first-try accuracy{" "}
                {vivaResult.accuracy.toFixed(0)}%
              </p>
              {practicalNotCredited ? (
                <p
                  className="mt-3 max-w-sm text-[11.5px] leading-relaxed"
                  style={{ color: theme.panel.dim }}
                >
                  Not counted toward completion: this attempt's measurement and
                  calculation are not both validated yet. Repeat the practical and take the viva again.
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => setStage("viva")}
                className="mt-8 cursor-pointer rounded-full px-5 py-2.5 text-[12.5px] font-semibold"
                style={{ background: theme.accent, color: "#fff" }}
              >
                ↻ Take the viva again
              </button>
            </>
          ) : (
            <>
              <p
                className="mt-5 max-w-sm text-sm leading-relaxed"
                style={{ color: theme.panel.muted }}
              >
                Take the viva to see how your understanding of this experiment
                is developing.
              </p>
              <button
                type="button"
                onClick={() => setStage("viva")}
                className="mt-8 cursor-pointer rounded-full px-5 py-2.5 text-[12.5px] font-semibold"
                style={{ background: theme.accent, color: "#fff" }}
              >
                Start the viva →
              </button>
            </>
          )}
          <p
            className="mt-8 max-w-sm text-[10.5px] leading-relaxed"
            style={{ color: theme.panel.dim }}
          >
            Current session result only — nothing is saved.
          </p>
        </div>
      ) : null}

      {/* The laboratory takes over the whole viewport — no page chrome. */}
      {immersive && titration && titrationView ? (
        <TitrationLab
          experiment={experiment}
          model={titration}
          state={state}
          view={titrationView}
          theme={theme}
          onInteract={runInteraction}
          onRepeat={() => {
            /* A repeat starts a new bench run: the typed calculation evidence from
               the overshot run must not carry over. */
            repeatTitrationActions().forEach(dispatch);
            setCalcValues({});
          }}
          onRestart={restartExperiment}
          onContinue={() => {
            if (stage === "prepare") {
              const firstPerform = experiment.steps.find(
                (st) => st.phase === "perform"
              );
              if (firstPerform) {
                dispatch({ type: "SET_STEP", index: firstPerform.index });
              }
              setStage("perform");
            } else {
              setStage("observe");
            }
            const reduce = window.matchMedia(
              "(prefers-reduced-motion: reduce)"
            ).matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          canContinue={canContinue}
        />
      ) : immersive && pk ? (
        <PKLab
          experiment={experiment}
          model={pk}
          state={state}
          theme={theme}
          onInteract={runInteraction}
          onRestart={restartExperiment}
          onContinue={() => {
            setStage("observe");
            const reduce = window.matchMedia(
              "(prefers-reduced-motion: reduce)"
            ).matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          canContinue={canContinue}
        />
      ) : immersive && doseResponse ? (
        <DoseResponseLab
          experiment={experiment}
          state={state}
          theme={theme}
          onInteract={runInteraction}
          onRestart={restartExperiment}
          onContinue={() => {
            setStage("observe");
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          canContinue={canContinue}
        />
      ) : immersive && pkDynamics ? (
        <PKDynamicsLab
          experiment={experiment}
          state={state}
          theme={theme}
          onInteract={runInteraction}
          onRestart={restartExperiment}
          onContinue={() => {
            setStage("observe");
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          canContinue={canContinue}
        />
      ) : immersive && clinicalCase ? (
        <ClinicalLab
          experiment={experiment}
          theme={theme}
          onRestart={restartExperiment}
          onContinue={() => {
            setStage("result");
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          onComplete={({ procedureComplete }) => {
            if (procedureComplete) {
              recordProcedureCompleted(scope, experiment.id);
              recordEvent({
            scope,
                type: "simulationCompleted",
                experimentId: experiment.id,
                subjectId: experiment.subjectId,
                label: `Completed procedure — ${experiment.title}`,
              });
            }
          }}
        />
      ) : immersive && clinicalActivity && activityData ? (
        <ActivityRunner
          key={experiment.id}
          experiment={experiment}
          activity={activityData}
          theme={theme}
          onRestart={restartExperiment}
          onContinue={() => {
            setStage("result");
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          onComplete={({ procedureComplete }) => {
            /* Decisions establish procedure completion only. Mastery is
               awarded from a complete viva, never from these choices. */
            if (!procedureComplete) return;
            recordProcedureCompleted(scope, experiment.id);
            recordEvent({
            scope,
              type:
                activityData.kind === "MEDICATION_REVIEW"
                  ? "medicationReviewCompleted"
                  : activityData.kind === "COUNSELLING"
                    ? "counsellingCompleted"
                    : "hospitalSimulationCompleted",
              experimentId: experiment.id,
              subjectId: experiment.subjectId,
              label: `Completed procedure — ${experiment.title}`,
            });
          }}
        />
      ) : immersive && beerLambert ? (
        <BeerLambertLab
          experiment={experiment}
          state={state}
          theme={theme}
          onInteract={runInteraction}
          onSettle={settleBeerLambert}
          onRestart={restartExperiment}
          onContinue={() => {
            setStage("observe");
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          canContinue={procedureDone}
        />
      ) : immersive && dilution ? (
        <DilutionLab
          experiment={experiment}
          model={dilution}
          state={state}
          theme={theme}
          onInteract={runInteraction}
          onRestart={restartExperiment}
          onContinue={() => {
            /* Prepare → Perform → Observe. Perform must not be skipped. */
            if (stage === "prepare") {
              const firstPerform = experiment.steps.find(
                (st) => st.phase === "perform"
              );
              if (firstPerform) {
                dispatch({ type: "SET_STEP", index: firstPerform.index });
              }
              setStage("perform");
            } else {
              setStage("observe");
            }
            const reduce = window.matchMedia(
              "(prefers-reduced-motion: reduce)"
            ).matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
          canContinue={canContinue}
        />
      ) : (
        <>
      <StageRail active={stage} reached={reached} onSelect={goStage} />

      <div className="container py-12 lg:py-16">
        {stage === "introduction" && (
          <StageIntroduction
            experiment={experiment}
            heroSrc={heroVisual?.src}
            heroAlt={heroVisual?.alt ?? experiment.title}
            heroCaption={heroVisual?.caption}
            onBegin={() => {
              dispatch({ type: "SET_STEP", index: 0 });
              goStage("prepare");
            }}
          />
        )}

        {/* Non-titration experiments keep the generic framework bench. */}
        {stage === "prepare" &&
          !(titration && titrationView) && (
            <StageBench
              experiment={experiment}
              phase="prepare"
              currentStepIndex={state.currentStepIndex}
              selectedObjectId={state.selectedObjectId}
              completedActions={state.completedActions}
              parameterValues={state.parameterValues}
              fillLevels={state.fillLevels}
              running={state.running}
              onSelectObject={handleSelectObject}
              onInteract={runInteraction}
              onStepChange={(index) => dispatch({ type: "SET_STEP", index })}
            />
          )}

        {stage === "perform" &&
          !(titration && titrationView) && (
            <StageBench
              experiment={experiment}
              phase="perform"
              currentStepIndex={state.currentStepIndex}
              selectedObjectId={state.selectedObjectId}
              completedActions={state.completedActions}
              parameterValues={state.parameterValues}
              fillLevels={state.fillLevels}
              running={state.running}
              onSelectObject={handleSelectObject}
              onInteract={runInteraction}
              onStepChange={(index) => dispatch({ type: "SET_STEP", index })}
            />
          )}

        {stage === "observe" &&
          (titration && titrationView ? (
            <TitrationObserve state={state} view={titrationView} />
          ) : immersiveLab ? (
            <LabObserve state={state} theme={theme} />
          ) : (
            <StageObserve state={state} />
          ))}

        {stage === "observe" && beerLambert && (
          <div className="mt-6 max-w-2xl rounded-[24px] border p-4 sm:p-6" style={{ background: theme.panel.background, borderColor: theme.panel.border }}>
            <BeerLambertGraph
              points={beerLambertPoints(state)}
              unknownAbsorbance={beerLambertUnknownAbsorbance(state)}
              tone="dark"
            />
          </div>
        )}

        {stage === "observe" && state.observations.length > 0 && (
          <div className="mt-8">
            <button
              type="button"
              data-observe-continue
              onClick={() => {
                setStage("calculate");
                const reduce = window.matchMedia(
                  "(prefers-reduced-motion: reduce)"
                ).matches;
                window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
              }}
              className="group inline-flex min-h-[44px] cursor-pointer items-center gap-3 rounded-full bg-ink px-8 py-4 text-sm font-semibold text-bone transition-all duration-300 hover:bg-ember-deep active:scale-[0.98]"
            >
              Continue to Calculate
              <span
                className="transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              >
                →
              </span>
            </button>
          </div>
        )}

        {stage === "calculate" &&
          (beerLambert ? (
            <>
              <BeerLambertCalculate
                state={state}
                values={calcValues}
                onChange={(id, value) => setCalcValues((prev) => ({ ...prev, [id]: value }))}
              />
              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => {
                    setStage("interpret");
                    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
                  }}
                  className="min-h-[44px] cursor-pointer rounded-full bg-ink px-8 py-4 text-sm font-semibold text-bone"
                >
                  Continue to Interpret →
                </button>
              </div>
            </>
          ) : dilution ? (
            <DilutionCalculate
              experiment={experiment}
              model={dilution}
              state={state}
              values={calcValues}
              onChange={(id, value) =>
                setCalcValues((prev) => ({ ...prev, [id]: value }))
              }
            />
          ) : titration ? (
            <TitrationCalculate
              experiment={experiment}
              state={state}
              values={calcValues}
              onChange={(id, value) =>
                setCalcValues((prev) => ({ ...prev, [id]: value }))
              }
            />
          ) : (
            immersiveLab ? (
              <LabCalculate
                experiment={experiment}
                state={state}
                theme={theme}
                values={calcValues}
                onChange={(id, value) =>
                  setCalcValues((prev) => ({ ...prev, [id]: value }))
                }
              />
            ) : (
              <StageCalculate
                results={calculationResults}
                inputs={calculationInputs}
              />
            )
          ))}

        {stage === "interpret" &&
          (titration ? (
            <TitrationInterpret result={titrationResult} />
          ) : immersiveLab ? (
            <LabInterpret
              experiment={experiment}
              theme={theme}
              hasEnteredValues={experiment.calculations.some((def) =>
                def.inputs.some((input) => (calcValues[input.id] ?? "").trim() !== "")
              )}
            />
          ) : (
            <StageInterpret />
          ))}

        {stage === "interpret" && beerLambert && (
          <div className="mt-8">
            <button
              type="button"
              onClick={() => {
                setStage("result");
                const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
              }}
              className="min-h-[44px] cursor-pointer rounded-full bg-ink px-8 py-4 text-sm font-semibold text-bone"
            >
              Continue to Result →
            </button>
          </div>
        )}

        {stage === "result" &&
          (titration ? (
            <TitrationResult
              experiment={experiment}
              model={titration}
              state={state}
              result={titrationResult}
              values={calcValues}
              onStartViva={() => {
              setStage("viva");
              const reduce = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
              ).matches;
              window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
            }}
            />
          ) : beerLambert ? (
            <>
              <BeerLambertResult state={state} values={calcValues} />
              <LabResult
                experiment={experiment}
                state={state}
                theme={theme}
                calculated={[
                  { label: "Your slope (typed)", value: calcValues[BL_SLOPE_ID] ? `${calcValues[BL_SLOPE_ID]} AU per mg/L` : "—" },
                  { label: "Your unknown (typed)", value: calcValues[BL_UNKNOWN_ID] ? `${calcValues[BL_UNKNOWN_ID]} mg/L` : "—" },
                ]}
                onStartViva={() => {
                  setStage("viva");
                  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
                }}
              />
              <TeachBackPanel scope={scope} experimentId={experiment.id} />
            </>
          ) : dilution && dilutionAssessment ? (
            <>
              <DilutionResult
                experiment={experiment}
                model={dilution}
                state={state}
                assessment={dilutionAssessment}
              />
              <LabResult
                experiment={experiment}
                state={state}
                theme={theme}
                calculated={[
                  {
                    label: "Your aliquot (typed, self-checked)",
                    value:
                      dilutionAssessment.studentAliquot !== null
                        ? `${dilutionAssessment.studentAliquot} mL`
                        : "—",
                  },
                ]}
                onStartViva={() => {
                  setStage("viva");
                  const reduce = window.matchMedia(
                    "(prefers-reduced-motion: reduce)"
                  ).matches;
                  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
                }}
              />
              <TeachBackPanel scope={scope} experimentId={experiment.id} />
            </>
          ) : immersiveLab ? (
            <LabResult
              experiment={experiment}
              state={state}
              theme={theme}
              calculated={labCalculated}
              onStartViva={() => {
              setStage("viva");
              const reduce = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
              ).matches;
              window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
            }}
            />
          ) : (
            <StageResult experiment={experiment} state={state} />
          ))}
        {stage === "assessment" && (
          <StageAssessment assessment={experiment.assessment} />
        )}
      </div>
      </>
      )}

      {state.feedback && (
        <FeedbackPill
          message={state.feedback.message}
          kind={state.feedback.kind}
          seq={state.feedback.seq}
        />
      )}
    </>
  );
}
