/**
 * EXPERIMENT PRESENTATION — data-driven labels and visibility
 * ------------------------------------------------------------
 * Three separate concepts are kept apart on purpose:
 *
 *   1. AVAILABILITY        — the record's `status` (available now, in development, planned).
 *   2. KIND                — what the item is for (interactive practical, educational
 *                            simulation, clinical learning activity, technology demonstration).
 *   3. SOURCE VERIFICATION — the record's `source.status` (verification required,
 *                            educational model, verified source).
 *
 * Nothing here marks an educational model as an official or verified practical.
 * A record's kind is declared in `PRESENTATION` below; no label depends on a
 * hard-coded experiment type or on the presence of one experiment.
 */
import type { DevelopmentStatus, SourceStatus } from "./curriculum";

export type PresentationKind =
  | "interactive-practical"
  | "educational-simulation"
  | "clinical-learning-activity"
  | "technology-demonstration";

/**
 * listed          — shown in the public library, listings and navigation.
 * development     — reachable only in development builds (internal demonstration).
 * duplicate       — the same content is presented by a canonical record; not listed.
 */
export type PresentationVisibility = "listed" | "development" | "duplicate";

export interface ExperimentPresentation {
  kind: PresentationKind;
  visibility: PresentationVisibility;
  /** Only for duplicate records: the canonical public slug. */
  canonicalSlug?: string;
  /** A visible link to the companion record (same topic, different presentation). */
  related?: { slug: string; label: string };
}

/**
 * Keyed by experiment `id`, so renaming a public slug never orphans presentation.
 * Ids are the stable identifiers used by saved progress.
 */
export const PRESENTATION: Record<string, ExperimentPresentation> = {
  "exp-acid-base-titration": { kind: "interactive-practical", visibility: "listed" },
  "exp-solution-preparation-dilution": { kind: "interactive-practical", visibility: "listed" },
  "exp-one-compartment-pk": { kind: "educational-simulation", visibility: "listed" },
  "sim-dose-response": { kind: "educational-simulation", visibility: "listed" },
  "sim-pk-dynamics": { kind: "educational-simulation", visibility: "listed" },
  "sim-clinical-medication-review": {
    kind: "clinical-learning-activity",
    visibility: "listed",
    related: {
      slug: "medication-review-activity",
      label: "Open the structured medication review activity",
    },
  },
  "act-medication-review": {
    kind: "clinical-learning-activity",
    visibility: "duplicate",
    canonicalSlug: "clinical-medication-review",
    related: {
      slug: "clinical-medication-review",
      label: "Back to the medication review simulation",
    },
  },
  "act-counselling": { kind: "clinical-learning-activity", visibility: "listed" },
  "act-drug-information": { kind: "clinical-learning-activity", visibility: "listed" },
  "act-inventory": { kind: "clinical-learning-activity", visibility: "listed" },
  "act-dispensing": { kind: "clinical-learning-activity", visibility: "listed" },
  "act-medication-error": { kind: "clinical-learning-activity", visibility: "listed" },
  "exp-framework-preview": { kind: "technology-demonstration", visibility: "development" },
  /* Beer–Lambert calibration: engine and definition only. No screen yet (Prompt 24C),
     not in EXPERIMENTS, so it is not routable and not listed. */
  "exp-beer-lambert-calibration": { kind: "educational-simulation", visibility: "development" },
};

const KIND_LABEL: Record<PresentationKind, string> = {
  "interactive-practical": "Interactive practical",
  "educational-simulation": "Educational simulation",
  "clinical-learning-activity": "Clinical learning activity",
  "technology-demonstration": "Technology demonstration",
};

const AVAILABILITY_LABEL: Record<DevelopmentStatus, string> = {
  AVAILABLE: "Available now",
  IN_DEVELOPMENT: "In development",
  PLANNED: "Planned",
  VERIFIED: "Verified",
};

/** Verification wording, derived only from the source status. */
const VERIFICATION_LABEL: Partial<Record<SourceStatus, string>> = {
  VERIFICATION_REQUIRED: "Source verification required",
  NON_IP_EDUCATIONAL: "Educational model · not an official procedure",
  EDUCATIONAL_SIMULATION: "Educational simulation · not a verified source",
  IP_OFFICIAL: "Official compendial source",
  IP_RELATED: "Compendial-related source",
  HISTORICAL_IP: "Historical compendial source",
  OFFICIAL_GOVERNMENT: "Official government source",
  OFFICIAL_REGULATORY: "Official regulatory source",
  PEER_REVIEWED: "Peer-reviewed source",
  ACADEMIC_REFERENCE: "Academic reference",
};

export interface ExperimentLabels {
  kind: string;
  availability: string;
  verification: string;
  visibility: PresentationVisibility;
  related?: { slug: string; label: string };
}

/**
 * Presentation for a record. Records without an entry in PRESENTATION fall back
 * to the most conservative kind (educational simulation) and are listed, so an
 * unclassified record is never presented as an official practical.
 */
export function presentationOf(
  experimentId: string,
  status: DevelopmentStatus,
  sourceStatus: SourceStatus | undefined
): ExperimentLabels {
  const entry = PRESENTATION[experimentId];
  const kind = entry?.kind ?? "educational-simulation";
  return {
    kind: KIND_LABEL[kind],
    availability: AVAILABILITY_LABEL[status],
    verification:
      (sourceStatus && VERIFICATION_LABEL[sourceStatus]) || "Source verification required",
    visibility: entry?.visibility ?? "listed",
    related: entry?.related,
  };
}

/** True when the record should appear in public listings and be routable. */
export function isPubliclyListed(experimentId: string): boolean {
  return (PRESENTATION[experimentId]?.visibility ?? "listed") === "listed";
}

/** True when the record can be opened by its slug. Duplicates stay routable so
 *  that a visible link reaches them; only internal demonstrations are withheld. */
export function isRoutable(experimentId: string): boolean {
  return !isDevelopmentOnly(experimentId);
}

/** True when the record is an internal development demonstration. */
export function isDevelopmentOnly(experimentId: string): boolean {
  return PRESENTATION[experimentId]?.visibility === "development";
}
