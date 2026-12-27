/**
 * STUDENT PROGRESS — data model
 * -----------------------------
 * Pure types. This module knows nothing about localStorage, React or the UI,
 * so a later phase can swap the persistence layer for an authenticated
 * database without touching anything above it.
 *
 * Evidence model (see progress/assessment.ts for the rules):
 *  - A COMPLETE viva run is a completed assessment and is kept as history.
 *  - An INCOMPLETE run is only in-progress evidence; it never counts as a
 *    completed assessment and never awards mastery.
 *  - Concept mastery reflects the LATEST complete run, so retakes cannot
 *    inflate counts.
 *  - Records saved before corrected scoring are kept but marked legacy and
 *    unverified; they never count toward mastery or completion.
 */
import type { ProgressScope } from "./scope";
import type {
  ConceptOutcomeStatus,
  MasteryOutcome,
  VivaCompletion,
} from "../engine/viva";

export type ExperimentProgressStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "PROCEDURE_COMPLETED"
  | "ASSESSMENT_PENDING"
  | "COMPLETED"
  | "NEEDS_REVIEW"
  | "MASTERED";

export const EXPERIMENT_STATUS_LABEL: Record<ExperimentProgressStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  PROCEDURE_COMPLETED: "Procedure done",
  ASSESSMENT_PENDING: "Viva pending",
  COMPLETED: "Completed",
  NEEDS_REVIEW: "Needs review",
  MASTERED: "Mastered",
};

export const EXPERIMENT_STATUS_COLOUR: Record<ExperimentProgressStatus, string> = {
  NOT_STARTED: "#8C8580",
  IN_PROGRESS: "#F26A21",
  PROCEDURE_COMPLETED: "#F0B24A",
  ASSESSMENT_PENDING: "#F0B24A",
  COMPLETED: "#17B47C",
  NEEDS_REVIEW: "#C94B12",
  MASTERED: "#0E8F62",
};

export type LearningEventType =
  | "subjectViewed"
  | "topicViewed"
  | "experimentStarted"
  | "procedureCompleted"
  | "experimentCompleted"
  | "vivaAttempted"
  | "vivaCompleted"
  | "conceptReviewed"
  | "masteryUpdated"
  | "simulationCompleted"
  | "simulationAttempted"
  | "clinicalCaseAttempted"
  | "clinicalCaseCompleted"
  | "medicationReviewCompleted"
  | "counsellingCompleted"
  | "hospitalSimulationCompleted"
  | "resourceViewed";

export interface LearningEvent {
  id: string;
  type: LearningEventType;
  /** Launch context the event was recorded under. Absent on migrated legacy events. */
  context?: ProgressScope;
  timestamp: number;
  subjectId?: string;
  topicId?: string;
  experimentId?: string;
  /** Human-readable label used by the learning history. */
  label: string;
  metadata?: Record<string, string | number | boolean>;
}

/** Latest complete-run snapshot for one concept. */
export interface MasteryRecord {
  conceptId: string;
  status: ConceptOutcomeStatus | "LEGACY";
  /** Unique questions answered for this concept in the latest complete run. */
  attempts: number;
  /** First-attempt correct answers in the latest complete run. */
  correctAnswers: number;
  /** First-attempt incorrect answers in the latest complete run. */
  incorrectAnswers: number;
  /** Questions assigned for this concept. */
  assigned: number;
  lastUpdated: number;
  /** Set on records migrated from the old scoring. Never counted as verified. */
  legacy?: boolean;
}

export interface VivaRunRecord {
  kind: "run";
  /** Launch context of the attempt. Absent on migrated legacy runs. */
  context?: ProgressScope;
  experimentId: string;
  /** Unique per viva run, so a duplicate save of the same run is ignored. */
  runId: string;
  timestamp: number;
  /** Only COMPLETE runs are stored in history. */
  completion: "COMPLETE";
  mastery: MasteryOutcome;
  /** Practical experiments only: true when this run was recorded while the attempt's
   *  practical evidence was creditable. Runs without it (including all runs saved
   *  before practical evidence existed) are not verified mastery. */
  practicalCredit?: boolean;
  assigned: number;
  answered: number;
  unanswered: number;
  correct: number;
  incorrect: number;
  resolvedAfterRetry: number;
  reattempts: number;
  coverage: number;
  accuracy: number;
  mastered: string[];
  needsReview: string[];
  unassessed: string[];
  /** Question ids answered wrongly on the first attempt. Absent on runs saved before this field existed. */
  wrongQuestionIds?: string[];
}

/** Pre-correction record. Kept for history, never verified. */
export interface LegacyVivaRecord {
  kind: "legacy";
  experimentId: string;
  timestamp: number;
  completion: "LEGACY";
  /** The old, inflated percentage as it was shown. Not verified. */
  legacyAccuracy: number;
  legacyCorrect: number;
  legacyTotal: number;
  needsReview: string[];
}

export type VivaResultRecord = VivaRunRecord | LegacyVivaRecord;

/** Latest INCOMPLETE run for an experiment. Replaced by each new run. */
export interface AssessmentInProgress {
  experimentId: string;
  timestamp: number;
  completion: Exclude<VivaCompletion, "COMPLETE">;
  assigned: number;
  answered: number;
  correct: number;
  incorrect: number;
  /** Concepts with a first-attempt miss so far. */
  needsReview: string[];
  /** Concepts with no answered question yet. */
  unassessed: string[];
}

/**
 * Practical evidence for the CURRENT attempt of one practical experiment.
 * Written from the live simulation state, so it always describes the attempt
 * on screen. Cleared on restart. Creditable only when the simulated measurement
 * AND the learner's own typed calculation are both validated.
 */
export interface PracticalEvidence {
  experimentId: string;
  recordedAt: number;
  /** Every required procedure step was completed. Participation only. */
  procedureComplete: boolean;
  /** The simulated measurement is validated (endpoint correctly reached, transfer within tolerance). */
  measurementValidated: boolean;
  /** The learner's own typed calculation is validated (arithmetic correct for their readings). */
  calculationValidated: boolean;
  /** Short machine code for the measurement, e.g. "correct", "not-endpoint", "overshot", "measurement-error". */
  measurementCode: string;
  /** Short machine code for the calculation, e.g. "correct", "calculation-error", "incomplete", "invalid-input". */
  calculationCode: string;
  /** measurementValidated AND calculationValidated AND procedureComplete. */
  creditable: boolean;
}

/**
 * Teach Back (v1, text only). Separate from credit, mastery and the viva: nothing
 * here changes them. `transcript` is typed text for now. `modality` is reserved so that
 * voice can fill the same shape later (voice is not implemented).
 */
export interface TeachBackTurn {
  speaker: "junior" | "student";
  text: string;
  modality: "typed";
}

export interface TeachBackReview {
  questionId: string;
  /** Key points shown to the student (source-supported only). */
  shownKeyPointIds: string[];
  /** Key points the student ticked as covered. Self-reported, not checked. */
  tickedKeyPointIds: string[];
}

export interface TeachBackRecord {
  kind: "teach-back";
  id: string;
  /** Launch context (programme scope). Required: records without it are dropped. */
  context: ProgressScope;
  experimentId: string;
  timestamp: number;
  /** Always true: this is a self-review, never a graded answer. */
  selfReview: true;
  turns: TeachBackTurn[];
  reviews: TeachBackReview[];
}

export interface StudentProgress {
  events: LearningEvent[];
  /** Teach Back self-reviews. Optional in older saves (missing means none). */
  teachBack: TeachBackRecord[];
  mastery: Record<string, MasteryRecord>;
  /** Completed viva runs (history) plus legacy records. */
  vivas: VivaResultRecord[];
  /** experimentId → latest incomplete viva run. */
  assessmentInProgress: Record<string, AssessmentInProgress>;
  /** experimentId → furthest stage reached. */
  experimentStages: Record<string, string>;
  /** experimentId → procedure fully completed (every required step). */
  procedureCompleted: Record<string, number>;
  /** experimentId → practical evidence for the current attempt (practical experiments only). */
  practicalEvidence: Record<string, PracticalEvidence>;
  lastActivity: number | null;
}

export const EMPTY_PROGRESS: StudentProgress = {
  events: [],
  teachBack: [],
  mastery: {},
  vivas: [],
  assessmentInProgress: {},
  experimentStages: {},
  procedureCompleted: {},
  practicalEvidence: {},
  lastActivity: null,
};
