/**
 * SUBJECT ENVIRONMENTS — presentation registry
 * --------------------------------------------
 * Data-driven visual identity for specific subjects. This file holds only
 * presentation: palette, scene key, motif and short entry copy. It never holds
 * scientific content, academic mapping or availability. Subject IDs must match
 * the confirmed curriculum records in `curriculum.ts`.
 *
 * A subject without an entry here (or with `scene: null`) keeps the common
 * subject page unchanged.
 */

export type SceneKey =
  | "analysis"
  | "pharmacology"
  | "pharmaceutics"
  | "microbiology"
  | "clinical";

export interface EnvironmentPalette {
  /** Primary environment surface (warm white / bench tones). */
  surface: string;
  /** Lower bench / deeper neutral. */
  bench: string;
  /** Scientific accent used for measurement and glass details. */
  scientific: string;
  /** Teal accent, used sparingly. */
  teal: string;
  /** Signature interaction colour (kept consistent across environments). */
  interaction: string;
}

export interface SubjectEnvironment {
  id: string;
  /** Confirmed curriculum subject IDs this environment applies to. */
  subjectIds: string[];
  /** Scene to render. `null` = theme defined, scene not yet built. */
  scene: SceneKey | null;
  palette: EnvironmentPalette;
  /** Short, factual entry line shown under the subject name. */
  entryLine: string;
  /** Eyebrow text above the scene. */
  eyebrow: string;
  /** Dark environments (pharmacology) use an indigo ground. */
  tone?: "light" | "dark";
}

/** Presentation tag for an experiment, keyed by confirmed experiment ID. */
export interface ExperimentPresentation {
  experimentId: string;
  /** Overrides the data status label when the item is an engine demonstration. */
  tag?: "demonstration";
}

export const PHARMACEUTICAL_ANALYSIS_ENVIRONMENT: SubjectEnvironment = {
  id: "pharmaceutical-analysis",
  subjectIds: [
    "y02-pharmaceutical-analysis-i",
    "y03-pharmaceutical-analysis-ii",
    /* B.Pharm — explicit course mappings (bpharm.ts). */
    "bp-bp102t",
    "bp-bp108p",
    "bp-bp701t",
    "bp-bp705p",
  ],
  scene: "analysis",
  palette: {
    surface: "#f7f4f0",
    bench: "#e6ded7",
    scientific: "#2f5f8a",
    teal: "#2f7f80",
    interaction: "#f26a21",
  },
  entryLine: "Volumetric and instrumental analysis, on the bench.",
  eyebrow: "Analytical laboratory",
};

/** Departments with built scenes. Each has its own composition and interactions. */
export const DEPARTMENT_ENVIRONMENTS: SubjectEnvironment[] = [
  {
    id: "pharmacology",
    subjectIds: [
      "y03-pharmacology-i",
      "y04-pharmacology-ii",
      /* B.Pharm — explicit course mappings (bpharm.ts). */
      "bp-bp404t",
      "bp-bp408p",
      "bp-bp503t",
      "bp-bp507p",
      "bp-bp602t",
      "bp-bp608p",
    ],
    scene: "pharmacology",
    tone: "dark",
    palette: {
      surface: "#f3f1f7",
      bench: "#e2dcef",
      scientific: "#4b3f9a",
      teal: "#3f7fa6",
      interaction: "#f26a21",
    },
    entryLine: "Receptors, ligands and concentration-dependent responses.",
    eyebrow: "Biological response laboratory",
  },
  {
    id: "pharmaceutics",
    subjectIds: [
      "y01-pharmaceutics",
      "y03-pharmaceutics-ii",
      /* B.Pharm — explicit course mappings (bpharm.ts). */
      "bp-bp103t",
      "bp-bp109p",
      "bp-bp302t",
      "bp-bp306p",
      "bp-bp403t",
      "bp-bp407p",
    ],
    scene: "pharmaceutics",
    palette: {
      surface: "#f2f7f4",
      bench: "#dfeee7",
      scientific: "#2f7f80",
      teal: "#4fa3a0",
      interaction: "#f26a21",
    },
    entryLine: "Formulation vessels, dosage forms and manufacturing equipment.",
    eyebrow: "Formulation environment",
  },
  {
    id: "microbiology",
    subjectIds: [
      "y02-pharmaceutical-microbiology",
      /* B.Pharm — explicit course mappings (bpharm.ts). */
      "bp-bp303t",
      "bp-bp307p",
    ],
    scene: "microbiology",
    palette: {
      surface: "#f4f6f3",
      bench: "#e3e9e2",
      scientific: "#3d6b5f",
      teal: "#4f8f7f",
      interaction: "#f26a21",
    },
    entryLine: "Specimens and microscope optics, for educational observation.",
    eyebrow: "Microscopic observation",
  },
  {
    id: "clinical-pharmacy",
    subjectIds: [
      "y04-clinical-pharmacy",
      /* B.Pharm — Pharmacy Practice (BP703T). */
      "bp-bp703t",
    ],
    scene: "clinical",
    palette: {
      surface: "#f5f5f3",
      bench: "#e7e7e2",
      scientific: "#3c5a73",
      teal: "#4d7f86",
      interaction: "#f26a21",
    },
    entryLine: "Fictional patient cases and medication charts, for teaching.",
    eyebrow: "Clinical teaching environment",
  },
];

/**
 * Medicinal Chemistry: no verified subject exists in the curriculum, so this
 * theme is prepared only. It is not attached to any subject.
 */
export const MEDICINAL_CHEMISTRY_THEME: SubjectEnvironment = {
  id: "medicinal-chemistry",
  /* Activated for verified B.Pharm Medicinal Chemistry courses only. The
     scene is still unbuilt, so these subjects keep the common page. */
  subjectIds: [
    "bp-bp402t",
    "bp-bp406p",
    "bp-bp501t",
    "bp-bp601t",
    "bp-bp607p",
  ],
  scene: null,
  palette: {
    surface: "#f4f3f8",
    bench: "#e4e1ee",
    scientific: "#4a4f9a",
    teal: "#3f8f9a",
    interaction: "#f26a21",
  },
  entryLine: "Molecular structures and structure–activity relationships.",
  eyebrow: "Molecular design studio",
};

export const SUBJECT_ENVIRONMENTS: SubjectEnvironment[] = [
  PHARMACEUTICAL_ANALYSIS_ENVIRONMENT,
  ...DEPARTMENT_ENVIRONMENTS,
  MEDICINAL_CHEMISTRY_THEME,
];

/** The environment that applies to a confirmed subject, if any. */
export function environmentForSubject(
  subjectId: string
): SubjectEnvironment | null {
  return (
    SUBJECT_ENVIRONMENTS.find((env) => env.subjectIds.includes(subjectId)) ??
    null
  );
}

/** Built scene for a subject, if one exists. Pending themes return null. */
export function builtSceneForSubject(subjectId: string): SceneKey | null {
  const env = environmentForSubject(subjectId);
  return env?.scene ?? null;
}

export const EXPERIMENT_PRESENTATION: ExperimentPresentation[] = [
  { experimentId: "exp-framework-preview", tag: "demonstration" },
];

export function presentationFor(
  experimentId: string
): ExperimentPresentation | undefined {
  return EXPERIMENT_PRESENTATION.find((p) => p.experimentId === experimentId);
}
