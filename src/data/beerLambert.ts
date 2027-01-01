/**
 * BEER–LAMBERT CALIBRATION — declarative definition (data only)
 * --------------------------------------------------------------
 * NON_IP_EDUCATIONAL educational calibration. Lab library only. Not linked to
 * any B.Pharm or Pharm.D course. Not a prescribed practical.
 *
 * Sources: only the two pages recorded in docs/references/beer-lambert-sources.md.
 */
import type { ExperimentDefinition } from "../engine/framework/types";
import { BEER_LAMBERT_EXPERIMENT_ID } from "../engine/beerLambert";
import type { VivaQuestion } from "../engine/viva";
import type { Experiment, ObservationDef } from "../engine/types";
import { BL_STEP_INTERACTIONS, BL_UNKNOWN_OBS, BL_STANDARD_OBS } from "../engine/beerLambertLab";
import { BL_SIM } from "../engine/beerLambert";

/** Non-curriculum subject id. It must never match a Pharm.D or B.Pharm subject, so the
 *  experiment cannot appear on a course page or count toward curriculum progress. */
export const BEER_LAMBERT_SUBJECT_ID = "general-laboratory";

export const BL_SOURCE_LT_BEER =
  "https://chem.libretexts.org/Bookshelves/Analytical_Chemistry/Instrumental_Analysis_(LibreTexts)/13:_Introduction_to_Ultraviolet_Visible_Absorption_Spectrometry/13.02:_Beer's_Law";
export const BL_SOURCE_HARVEY_REG =
  "https://chem.libretexts.org/Bookshelves/Analytical_Chemistry/Analytical_Chemistry_2.1_by_David_Harvey/Analytical_Chemistry_2.1_(Harvey)/05:_Standardizing_Analytical_Methods/5.04:_Linear_Regression_and_Calibration_Curves";

const q = (x: Omit<VivaQuestion, "status" | "sourceStatus">): VivaQuestion => ({
  ...x,
  status: "AVAILABLE",
  sourceStatus: "ACADEMIC_REFERENCE",
});

/** Viva questions. Each is derived only from the sources named in `viva[].sourceIds`. */
const VIVA: { question: VivaQuestion; sourceIds: string[] }[] = [
  {
    question: q({
      id: "viv-bl-concept",
      type: "MULTIPLE_CHOICE",
      difficulty: "UNDERSTANDING",
      prompt: "Why can a high-concentration standard fall off the straight calibration line?",
      concept: "Limits of Beer's law",
      explanation:
        "At higher concentrations the particles of analyte are no longer independent; their interaction may change the absorptivity, and the refractive index can also change.",
      visual: "graph",
      options: [
        { id: "c-interaction", text: "Analyte particles interact at higher concentration, which can change the absorptivity", correct: true },
        { id: "c-always-linear", text: "Beer's law is linear at every concentration" },
        { id: "c-path-change", text: "The cell path length changes with concentration" },
        { id: "c-units-block", text: "Absorbance has no units, so it cannot be plotted" },
      ],
    }),
    sourceIds: ["src-lt-beer"],
  },
  {
    question: q({
      id: "viv-bl-line",
      type: "TRUE_FALSE",
      difficulty: "FOUNDATION",
      prompt: "In an ideal Beer's law plot, the line passes through the origin with slope εb.",
      concept: "Beer's law plot",
      explanation: "The source describes a straight line with y-intercept zero and slope εb (A = εbC).",
      visual: "graph",
      options: [
        { id: "t", text: "True", correct: true },
        { id: "f", text: "False" },
      ],
    }),
    sourceIds: ["src-lt-beer"],
  },
  {
    question: q({
      id: "viv-bl-limit",
      type: "TRUE_FALSE",
      difficulty: "FOUNDATION",
      prompt: "Beer's law is a limiting law that is valid only for low analyte concentrations.",
      concept: "Beer's law limits",
      explanation: "The source states that Beer's law is valid only for low concentrations of analyte.",
      visual: "none",
      options: [
        { id: "t", text: "True", correct: true },
        { id: "f", text: "False" },
      ],
    }),
    sourceIds: ["src-lt-beer"],
  },
  {
    question: q({
      id: "viv-bl-intercept",
      type: "MULTIPLE_CHOICE",
      difficulty: "UNDERSTANDING",
      prompt: "In y = b0 + b1x for a straight-line calibration, what is b0?",
      concept: "Least-squares intercept",
      explanation: "b0 is the estimated y-intercept and b1 the estimated slope of the calibration line.",
      visual: "graph",
      options: [
        { id: "o1", text: "The estimated y-intercept", correct: true },
        { id: "o2", text: "The estimated slope" },
        { id: "o3", text: "The standard deviation about the line" },
        { id: "o4", text: "The unknown concentration" },
      ],
    }),
    sourceIds: ["src-harvey-reg"],
  },
  {
    question: q({
      id: "viv-bl-constant",
      type: "MULTIPLE_CHOICE",
      difficulty: "APPLICATION",
      prompt: "What does an uncorrected constant error in the signal do to a calibration?",
      concept: "Constant determinate error",
      explanation:
        "The source shows that an uncorrected constant error makes the apparent calibration value differ from the true value.",
      visual: "graph",
      options: [
        { id: "o1", text: "It makes the apparent calibration value differ from the true value", correct: true },
        { id: "o2", text: "It has no effect on any calibration" },
        { id: "o3", text: "It only changes the units of the result" },
        { id: "o4", text: "It always makes the slope exactly zero" },
      ],
    }),
    sourceIds: ["src-harvey-reg"],
  },
  {
    question: q({
      id: "viv-bl-stray",
      type: "MULTIPLE_CHOICE",
      difficulty: "UNDERSTANDING",
      prompt: "At higher analyte concentration, how does stray radiation change the measured absorbance?",
      concept: "Stray radiation",
      explanation:
        "The source states that at higher concentration less light passes the sample, so stray radiation makes the absorbance smaller than expected: a negative deviation from Beer's law.",
      visual: "graph",
      options: [
        { id: "o1", text: "It makes the absorbance smaller than expected", correct: true },
        { id: "o2", text: "It makes the absorbance larger than expected" },
        { id: "o3", text: "It has no effect at any concentration" },
        { id: "o4", text: "It makes the absorbance exactly zero" },
      ],
    }),
    sourceIds: ["src-lt-beer"],
  },
  {
    question: q({
      id: "viv-bl-unknown",
      type: "MULTIPLE_CHOICE",
      difficulty: "APPLICATION",
      prompt: "Using the calibration form y = b0 + b1x, how is the unknown concentration x found from a measured signal y?",
      concept: "Unknown from the calibration line",
      explanation: "Rearranging the calibration form y = b0 + b1x (source 2, eq. 5.4.2) gives x = (y − b0)/b1. This is algebra on the source's form; the source does not state this formula directly.",
      visual: "graph",
      options: [
        { id: "o1", text: "x = (y − b0) / b1", correct: true },
        { id: "o2", text: "x = y × b1 + b0" },
        { id: "o3", text: "x = y / b0" },
        { id: "o4", text: "x = b1 / y" },
      ],
    }),
    sourceIds: ["src-harvey-reg"],
  },
];

export const BEER_LAMBERT_DEFINITION: ExperimentDefinition = {
  id: BEER_LAMBERT_EXPERIMENT_ID,
  title: "Beer–Lambert calibration",
  status: "AVAILABLE",
  source: {
    status: "NON_IP_EDUCATIONAL",
    note: "Educational calibration model. Not a prescribed practical, not linked to any course, not an official procedure. Path length and concentrations are simulation parameters.",
  },
  presentationId: BEER_LAMBERT_EXPERIMENT_ID,
  launch: { scope: "general-lab", courseLinks: [] },
  apparatus: [
    { id: "app-spectrophotometer", name: "Spectrophotometer", states: ["not-blanked", "blanked"] },
    { id: "app-cuvette", name: "Cuvette (simulation path length)", states: ["empty", "filled"] },
    { id: "mat-standards", name: "Standard solutions", states: ["unread", "read"] },
    { id: "mat-blank", name: "Blank (solvent)", states: ["stored", "in-cuvette"] },
    { id: "mat-unknown", name: "Unknown sample", states: ["stored", "in-cuvette"] },
  ],
  steps: [
    {
      id: "bl-select",
      title: "Select the apparatus",
      instruction: "Select the spectrophotometer, cuvette, standards, blank and unknown.",
      actionId: "select-apparatus",
      gating: { prerequisites: [], blockWhileAnimating: false },
    },
    {
      id: "bl-blank",
      title: "Blank the instrument",
      instruction: "Place the blank in the cuvette and zero the instrument on it.",
      actionId: "blank-instrument",
      gating: { prerequisites: ["bl-select"], blockWhileAnimating: true },
    },
    {
      id: "bl-read-standards",
      title: "Read the standards",
      instruction: "Read the absorbance of each standard.",
      actionId: "read-standard",
      gating: { prerequisites: ["bl-select"], blockWhileAnimating: true },
    },
    {
      id: "bl-read-unknown",
      title: "Read the unknown",
      instruction: "Read the absorbance of the unknown sample.",
      actionId: "read-unknown",
      gating: { prerequisites: ["bl-read-standards"], blockWhileAnimating: true },
    },
    {
      id: "bl-fit",
      title: "Enter the calibration slope",
      instruction: "Calculate the least-squares slope of your standards and type it.",
      actionId: "enter-slope",
      gating: { prerequisites: ["bl-read-unknown"], blockWhileAnimating: false },
    },
    {
      id: "bl-unknown",
      title: "Enter the unknown concentration",
      instruction: "Use your line to find the unknown concentration and type it.",
      actionId: "enter-unknown",
      gating: { prerequisites: ["bl-fit"], blockWhileAnimating: false },
    },
    {
      id: "bl-concept",
      title: "Answer the conceptual check",
      instruction: "Choose the option that explains a high-concentration departure from linearity.",
      actionId: "answer-concept",
      gating: { prerequisites: ["bl-unknown"], blockWhileAnimating: false },
    },
  ],
  observations: [
    { id: "obs-abs-standards", label: "Standard absorbance", kind: "quantitative", unit: "AU", capturedIn: "bl-read-standards" },
    { id: "obs-abs-unknown", label: "Unknown absorbance", kind: "quantitative", unit: "AU", capturedIn: "bl-read-unknown" },
  ],
  calculations: [
    {
      id: "calc-slope",
      label: "Calibration slope",
      unit: "AU per mg/L",
      inputs: ["obs-abs-standards"],
      arithmetic: { check: "least-squares-slope" },
      conceptualQuestionId: "viv-bl-concept",
    },
    {
      id: "calc-unknown",
      label: "Unknown concentration",
      unit: "mg/L",
      inputs: ["obs-abs-unknown"],
      arithmetic: { check: "unknown-from-line" },
      conceptualQuestionId: "viv-bl-concept",
    },
  ],
  measurementChecks: [{ id: "meas-blank", label: "Blank before reading", check: "blank-before-reading" }],
  resultClasses: [
    { id: "validated", label: "Validated practical evidence" },
    { id: "incomplete", label: "Incomplete" },
    { id: "measurement-error", label: "Measurement error (reading without blank)" },
    { id: "arithmetic-error", label: "Arithmetic error" },
    { id: "conceptual-error", label: "Conceptual error" },
  ],
  credit: {
    gate: "practical-evidence",
    typedAnswersRequired: true,
    requires: ["procedureComplete", "measurementValidated", "calculationValidated"],
  },
  viva: VIVA,
  sources: [
    {
      id: "src-lt-beer",
      title: "LibreTexts, Instrumental Analysis, 13.2: Beer's Law",
      url: BL_SOURCE_LT_BEER,
      supports: "A = εbC; straight plot through origin with slope εb; Beer's law a limiting law valid at low concentration; at high concentration particle interaction can change absorptivity and refractive index can change; stray radiation makes absorbance smaller than expected at higher concentration (negative deviation); polychromatic light gives a deviation.",
      status: "ACADEMIC_REFERENCE",
    },
    {
      id: "src-harvey-reg",
      title: "LibreTexts, Harvey, 5.4: Linear Regression and Calibration Curves",
      url: BL_SOURCE_HARVEY_REG,
      supports: "Calibration form (eq. 5.4.2); slope (5.4.4), intercept (5.4.5), standard deviation about regression (5.4.6); uncorrected constant error makes apparent calibration values differ from true values.",
      status: "ACADEMIC_REFERENCE",
    },
  ],
};

/* ------------------------------------------------------------------ *
 * Laboratory record (Lab library only). Ids match BEER_LAMBERT_DEFINITION.
 * ------------------------------------------------------------------ */

const bench = (
  id: string,
  name: string,
  kind: "apparatus" | "material",
  note: string,
  shape: "vial" | "bottle" | "beaker" | "stand" | "tray"
) => ({ id, name, kind, note, shape, required: true as const });

export const BEER_LAMBERT_EXPERIMENT: Experiment = {
  id: BEER_LAMBERT_EXPERIMENT_ID,
  slug: "beer-lambert-calibration",
  title: "Beer–Lambert Calibration",
  domain: "Pharmaceutical Analysis",
  subjectId: BEER_LAMBERT_SUBJECT_ID,
  yearNumber: 0,
  objective:
    "Build an absorbance–concentration calibration line from standards, then use it to find an unknown.",
  concept:
    "Over the range where Beer's law holds, absorbance is proportional to concentration (A = εbC). A least-squares line through the standards gives the unknown.",
  status: "AVAILABLE",
  type: "INSTRUMENT_SIMULATION",
  category: "SIMULATION",
  shortDescription: "Build a calibration line from standards, then find an unknown from it.",
  interactionLabel: "Calibration + calculation",
  themeId: "analytical-lab",
  source: {
    status: "NON_IP_EDUCATIONAL",
    note: "Educational calibration model. Not a prescribed practical, not linked to any course, not an official procedure. Path length, concentrations and noise are simulation parameters.",
  },
  simulation: { kind: "beerLambert" },
  apparatus: [
    bench("app-spectrophotometer", "Spectrophotometer", "apparatus", "Reads absorbance (simulation)", "stand"),
    bench("app-cuvette", "Cuvette", "apparatus", "Simulation path length 1.00 cm", "beaker"),
    bench("app-tray", "Sample tray", "apparatus", "Holds the solutions", "tray"),
  ],
  materials: [
    bench("mat-standards", "Standard solutions", "material", "Known concentrations, mg/L (simulation)", "vial"),
    bench("mat-blank", "Blank (solvent)", "material", "Used to zero the instrument", "bottle"),
    bench("mat-unknown", "Unknown sample", "material", "Concentration hidden until you calculate", "vial"),
  ],
  steps: [
    {
      id: "bl-select",
      index: 0,
      phase: "prepare",
      title: "Select the apparatus",
      instruction: "Select the spectrophotometer, cuvette, standards, blank and unknown.",
      why: "Each item is needed for one part of the calibration.",
      interactions: BL_STEP_INTERACTIONS["bl-select"].map((id, i) => ({
        id,
        type: "select" as const,
        targetId: [
          "app-spectrophotometer",
          "app-cuvette",
          "mat-standards",
          "mat-blank",
          "mat-unknown",
        ][i],
        label: ["Select the spectrophotometer", "Select the cuvette", "Select the standards", "Select the blank", "Select the unknown"][i],
      })),
      status: "AVAILABLE",
    },
    {
      id: "bl-blank",
      index: 1,
      phase: "prepare",
      title: "Blank the instrument",
      instruction: "Place the blank in the cuvette and zero the instrument on it.",
      why: "A reading taken before blanking includes a background offset. The measurement check looks at this.",
      interactions: [
        {
          id: "int-bl-blank",
          type: "press",
          targetId: "app-spectrophotometer",
          label: "Zero on the blank",
        },
      ],
      status: "AVAILABLE",
    },
    {
      id: "bl-read-standards",
      index: 2,
      phase: "perform",
      title: "Read the standards",
      instruction: "Read the absorbance of each standard, one at a time.",
      interactions: BL_STEP_INTERACTIONS["bl-read-standards"].map((id, i) => ({
        id,
        type: "press" as const,
        targetId: "mat-standards",
        label: `Read standard ${BL_SIM.standardsMgPerL[i]} mg/L`,
      })),
      status: "AVAILABLE",
    },
    {
      id: "bl-read-unknown",
      index: 3,
      phase: "perform",
      title: "Read the unknown",
      instruction: "Read the absorbance of the unknown sample.",
      interactions: [
        {
          id: "int-bl-read-unknown",
          type: "press",
          targetId: "mat-unknown",
          label: "Read the unknown",
        },
      ],
      status: "AVAILABLE",
    },
  ],
  observations: [
    ...BL_SIM.standardsMgPerL.map(
      (c, i): ObservationDef => ({
        id: BL_STANDARD_OBS(i),
        label: `Standard ${c} mg/L`,
        kind: "quantitative",
        unit: "AU",
        status: "AVAILABLE",
      })
    ),
    { id: BL_UNKNOWN_OBS, label: "Unknown sample", kind: "quantitative", unit: "AU", status: "AVAILABLE" },
  ],
  calculations: [],
  result: { id: "res-beer-lambert", status: "AVAILABLE" },
  references: [],
  assessment: {
    id: "assess-beer-lambert",
    items: [],
    status: "AVAILABLE",
    note: "Mastery for this experiment is decided by its viva.",
  },
  visuals: [],
};
