/**
 * ASSESSMENT INTEGRITY — pure rules for progress
 * ----------------------------------------------
 * Everything that decides whether a student has demonstrated understanding
 * lives here as pure functions over StudentProgress. The store applies them;
 * the Progress page and tests read them. No storage, no React.
 *
 * Rules:
 *  1. Only a COMPLETE viva run (every assigned question answered once) is a
 *     completed assessment. Mastery is never derived from anything else.
 *  2. Repeated submissions and retries never change the first-attempt record.
 *  3. A retake is a new run; concept mastery is the LATEST complete run, and
 *     history keeps every completed run. Counts are never summed across runs.
 *  4. Reaching the Result screen is not completion. An experiment is completed
 *     only when its procedure is done AND a complete viva exists.
 *  5. Legacy records (saved before this scoring) are kept, labelled, and never
 *     counted as verified mastery or completion.
 */
import type { ConceptOutcomeStatus, VivaScore } from "../engine/viva";
import type { ProgressScope } from "./scope";
import { masteryFor, NOT_YET_EVALUATED } from "../engine/viva";
import { isPracticalExperiment, practicalEvidenceAllows } from "./practical";
import {
  EMPTY_PROGRESS,
  type PracticalEvidence,
  type AssessmentInProgress,
  type ExperimentProgressStatus,
  type LegacyVivaRecord,
  type MasteryRecord,
  type StudentProgress,
  type VivaResultRecord,
  type VivaRunRecord,
} from "./types";

export const MAX_VIVA_HISTORY = 80;

/* ----------------------------------------------------------- Recording */

export interface VivaRunInput {
  experimentId: string;
  runId: string;
  score: VivaScore;
  /** Practical experiments: the attempt's practical evidence was creditable. */
  practicalCredit?: boolean;
  /** Per-concept breakdown is taken from score.concepts. */
  now: number;
  /** Launch context of the attempt (programme scope). */
  context?: ProgressScope;
  /** Question ids answered wrongly on the first attempt (from the viva screen). */
  wrongQuestionIds?: string[];
}

/** Store the practical evidence for the current attempt. Replaces any earlier
 *  evidence for the same experiment, so evidence never outlives its attempt. */
export function applyPracticalEvidence(
  progress: StudentProgress,
  evidence: PracticalEvidence
): StudentProgress {
  const previous = progress.practicalEvidence[evidence.experimentId];
  if (
    previous &&
    previous.creditable === evidence.creditable &&
    previous.measurementCode === evidence.measurementCode &&
    previous.calculationCode === evidence.calculationCode &&
    previous.procedureComplete === evidence.procedureComplete
  ) {
    return progress;
  }
  return {
    ...progress,
    practicalEvidence: { ...progress.practicalEvidence, [evidence.experimentId]: evidence },
    lastActivity: evidence.recordedAt,
  };
}

/** Restart: clears ACTIVE attempt evidence only (current practical evidence and
 *  any incomplete viva of this attempt). Completed history, mastery, events and
 *  procedure participation are kept. */
export function clearActiveAttempt(
  progress: StudentProgress,
  experimentId: string
): StudentProgress {
  const hasEvidence = progress.practicalEvidence[experimentId] !== undefined;
  const hasInProgress = progress.assessmentInProgress[experimentId] !== undefined;
  if (!hasEvidence && !hasInProgress) return progress;
  const practicalEvidence = { ...progress.practicalEvidence };
  delete practicalEvidence[experimentId];
  const assessmentInProgress = { ...progress.assessmentInProgress };
  delete assessmentInProgress[experimentId];
  return { ...progress, practicalEvidence, assessmentInProgress };
}

/** Viva recording with the practical gate. For a practical experiment, a run
 *  counts as a completed assessment only if the current attempt's practical
 *  evidence is creditable. Otherwise it is kept only as in-progress evidence. */
export function applyGatedVivaRun(progress: StudentProgress, input: VivaRunInput): StudentProgress {
  const allowed = practicalEvidenceAllows(
    input.experimentId,
    progress.practicalEvidence[input.experimentId]
  );
  if (input.score.completion !== "COMPLETE") return applyVivaRun(progress, input);
  if (allowed) return applyVivaRun(progress, { ...input, practicalCredit: true });
  /* Not credited: keep only as in-progress evidence, never as a completed run. */
  return applyVivaRun(progress, {
    ...input,
    practicalCredit: false,
    score: { ...input.score, completion: "INCOMPLETE" },
  });
}

/** Apply one viva run. Complete runs enter history; incomplete runs only update
 *  the in-progress evidence. Duplicate complete runs (same runId) are ignored. */
export function applyVivaRun(progress: StudentProgress, input: VivaRunInput): StudentProgress {
  const { score } = input;
  if (score.completion !== "COMPLETE") {
    return applyIncompleteRun(progress, input);
  }
  return applyCompletedRun(progress, input);
}

function applyIncompleteRun(progress: StudentProgress, input: VivaRunInput): StudentProgress {
  const { score, experimentId, now } = input;
  if (score.answered === 0) return progress;
  const previous = progress.assessmentInProgress[experimentId];
  const entry: AssessmentInProgress = {
    experimentId,
    timestamp: now,
    completion: "INCOMPLETE",
    assigned: score.assigned,
    answered: score.answered,
    correct: score.correct,
    incorrect: score.incorrect,
    needsReview: score.needsReview,
    unassessed: score.unassessed,
  };
  const events = previous
    ? progress.events
    : [
        {
          id: `${now}-viva-start-${experimentId}`,
          type: "vivaAttempted" as const,
          timestamp: now,
          context: input.context,
          experimentId,
          label: `Viva started — ${score.answered} of ${score.assigned} answered`,
        },
        ...progress.events,
      ];
  return {
    ...progress,
    assessmentInProgress: { ...progress.assessmentInProgress, [experimentId]: entry },
    events: events.slice(0, 400),
    lastActivity: now,
  };
}

function applyCompletedRun(progress: StudentProgress, input: VivaRunInput): StudentProgress {
  const { score, experimentId, runId, now } = input;
  const duplicate = progress.vivas.some(
    (v) => v.kind === "run" && v.runId === runId
  );
  if (duplicate) return progress;

  const run: VivaRunRecord = {
    kind: "run",
    context: input.context,
    experimentId,
    runId,
    timestamp: now,
    completion: "COMPLETE",
    mastery: score.mastery,
    practicalCredit: input.practicalCredit === true,
    assigned: score.assigned,
    answered: score.answered,
    unanswered: score.unanswered,
    correct: score.correct,
    incorrect: score.incorrect,
    resolvedAfterRetry: score.resolvedAfterRetry,
    reattempts: score.reattempts,
    coverage: score.coverage,
    accuracy: score.accuracy,
    mastered: score.mastered,
    needsReview: score.needsReview,
    unassessed: score.unassessed,
    wrongQuestionIds: (input.wrongQuestionIds ?? []).filter((id) => typeof id === "string").slice(0, 60),
  };

  /* Concept mastery = latest complete run. Replaces earlier snapshots (and
     legacy snapshots) for the concepts in this bank. */
  const mastery: Record<string, MasteryRecord> = { ...progress.mastery };
  for (const c of score.concepts) {
    mastery[c.concept] = {
      conceptId: c.concept,
      status: c.status as ConceptOutcomeStatus,
      attempts: c.answered,
      correctAnswers: c.firstCorrect,
      incorrectAnswers: c.firstIncorrect,
      assigned: c.assigned,
      lastUpdated: now,
    };
  }

  const { [experimentId]: _cleared, ...remainingInProgress } = progress.assessmentInProgress;
  void _cleared;

  const event = {
    id: `${now}-viva-${runId}`,
    type: "vivaCompleted" as const,
    timestamp: now,
    experimentId,
    label: `Completed viva — ${score.correct} of ${score.assigned} correct on first attempt`,
    metadata: {
      mastery: score.mastery,
      correct: score.correct,
      assigned: score.assigned,
    },
  };

  return {
    ...progress,
    vivas: [run, ...progress.vivas].slice(0, MAX_VIVA_HISTORY),
    mastery,
    assessmentInProgress: remainingInProgress,
    events: [event, ...progress.events].slice(0, 400),
    lastActivity: now,
  };
}

/** Record that every required procedure step was completed. Idempotent. */
export function applyProcedureCompleted(
  progress: StudentProgress,
  experimentId: string,
  now: number,
  context?: ProgressScope
): StudentProgress {
  if (progress.procedureCompleted[experimentId] !== undefined) return progress;
  return {
    ...progress,
    procedureCompleted: { ...progress.procedureCompleted, [experimentId]: now },
    events: [
      {
        id: `${now}-procedure-${experimentId}`,
        type: "procedureCompleted" as const,
        timestamp: now,
        context,
        experimentId,
        label: "Procedure completed",
      },
      ...progress.events,
    ].slice(0, 400),
    lastActivity: now,
  };
}

/* ------------------------------------------------------------- Queries */

export function latestCompletedRun(
  progress: StudentProgress,
  experimentId: string
): VivaRunRecord | undefined {
  let latest: VivaRunRecord | undefined;
  for (const v of progress.vivas) {
    if (v.kind !== "run" || v.experimentId !== experimentId) continue;
    /* Practical experiments: an uncredited run (incl. legacy saves) is never verified. */
    if (isPracticalExperiment(experimentId) && v.practicalCredit !== true) continue;
    if (!latest || v.timestamp > latest.timestamp) latest = v;
  }
  return latest;
}

/** Experiment status. Procedure and assessment are separate requirements. */
export function experimentStatus(
  progress: StudentProgress,
  experimentId: string
): ExperimentProgressStatus {
  const touched =
    Boolean(progress.experimentStages[experimentId]) ||
    progress.procedureCompleted[experimentId] !== undefined ||
    progress.assessmentInProgress[experimentId] !== undefined ||
    progress.vivas.some((v) => v.experimentId === experimentId) ||
    progress.events.some((e) => e.experimentId === experimentId);
  if (!touched) return "NOT_STARTED";

  if (progress.procedureCompleted[experimentId] === undefined) return "IN_PROGRESS";

  const run = latestCompletedRun(progress, experimentId);
  if (!run) {
    return progress.assessmentInProgress[experimentId]
      ? "ASSESSMENT_PENDING"
      : "PROCEDURE_COMPLETED";
  }
  if (run.mastery === "NEEDS REVIEW") return "NEEDS_REVIEW";
  if (run.mastery === "MASTERED") return "MASTERED";
  return "COMPLETED";
}

/** Concepts whose latest complete run showed a first-attempt miss. */
export function conceptsNeedingReview(progress: StudentProgress): string[] {
  return Object.values(progress.mastery)
    .filter((m) => !m.legacy && m.status === "NEEDS REVIEW")
    .sort((a, b) => b.lastUpdated - a.lastUpdated)
    .map((m) => m.conceptId);
}

/** Overall band from verified concept records only. Null when none exist. */
export function verifiedOverallBand(progress: StudentProgress) {
  const records = Object.values(progress.mastery).filter((m) => !m.legacy);
  const assessed = records.filter((m) => m.status !== NOT_YET_EVALUATED && m.status !== "LEGACY");
  const attempts = assessed.reduce((s, m) => s + m.attempts, 0);
  if (attempts === 0) return null;
  const correct = assessed.reduce((s, m) => s + m.correctAnswers, 0);
  return masteryFor((correct / attempts) * 100);
}

/* ----------------------------------------------------- Loading / legacy */

function isStr(x: unknown): x is string {
  return typeof x === "string";
}

function normaliseViva(raw: unknown): VivaResultRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.kind === "run") {
    return isStr(r.experimentId) && isStr(r.runId) ? (raw as VivaRunRecord) : null;
  }
  /* Pre-correction record: has accuracy/mastery but no kind. */
  if (!isStr(r.experimentId) || typeof r.timestamp !== "number") return null;
  const legacy: LegacyVivaRecord = {
    kind: "legacy",
    experimentId: r.experimentId,
    timestamp: r.timestamp,
    completion: "LEGACY",
    legacyAccuracy: typeof r.accuracy === "number" ? r.accuracy : 0,
    legacyCorrect: typeof r.correct === "number" ? r.correct : 0,
    legacyTotal: typeof r.total === "number" ? r.total : 0,
    needsReview: Array.isArray(r.needsReview) ? (r.needsReview.filter(isStr) as string[]) : [],
  };
  return legacy;
}

/** Turn whatever was stored into a safe StudentProgress. Never throws. */
export function normaliseProgress(raw: unknown): StudentProgress {
  if (!raw || typeof raw !== "object") return EMPTY_PROGRESS;
  const p = raw as Record<string, unknown>;

  const events = Array.isArray(p.events) ? (p.events as StudentProgress["events"]) : [];

  const mastery: Record<string, MasteryRecord> = {};
  if (p.mastery && typeof p.mastery === "object") {
    for (const [key, value] of Object.entries(p.mastery as Record<string, unknown>)) {
      if (!value || typeof value !== "object") continue;
      const m = value as Record<string, unknown>;
      if (typeof m.assigned === "number" && m.legacy !== true) {
        mastery[key] = m as unknown as MasteryRecord;
      } else {
        /* Old concept record: keep the history, never verified. */
        mastery[key] = {
          conceptId: key,
          status: "LEGACY",
          attempts: typeof m.attempts === "number" ? m.attempts : 0,
          correctAnswers: typeof m.correctAnswers === "number" ? m.correctAnswers : 0,
          incorrectAnswers: 0,
          assigned: 0,
          lastUpdated: typeof m.lastUpdated === "number" ? m.lastUpdated : 0,
          legacy: true,
        };
      }
    }
  }

  const vivas = Array.isArray(p.vivas)
    ? (p.vivas.map(normaliseViva).filter(Boolean) as VivaResultRecord[])
    : [];

  const assessmentInProgress: Record<string, AssessmentInProgress> =
    p.assessmentInProgress && typeof p.assessmentInProgress === "object"
      ? (p.assessmentInProgress as Record<string, AssessmentInProgress>)
      : {};

  const experimentStages: Record<string, string> =
    p.experimentStages && typeof p.experimentStages === "object"
      ? (p.experimentStages as Record<string, string>)
      : {};

  const procedureCompleted: Record<string, number> =
    p.procedureCompleted && typeof p.procedureCompleted === "object"
      ? (p.procedureCompleted as Record<string, number>)
      : {};

  /* Practical evidence is optional in older saves: missing means "none". */
  const practicalEvidence: Record<string, PracticalEvidence> = {};
  if (p.practicalEvidence && typeof p.practicalEvidence === "object") {
    for (const [key, value] of Object.entries(p.practicalEvidence as Record<string, unknown>)) {
      if (!value || typeof value !== "object") continue;
      const e = value as PracticalEvidence;
      if (typeof e.experimentId === "string" && typeof e.creditable === "boolean") {
        practicalEvidence[key] = e;
      }
    }
  }

  /* Teach Back: keep only well-formed records that carry a programme scope. */
  const teachBack = Array.isArray(p.teachBack)
    ? (p.teachBack as Array<Record<string, unknown>>).filter(
        (r) =>
          r &&
          r.kind === "teach-back" &&
          isStr(r.id) &&
          isStr(r.experimentId) &&
          (r.context === "bpharm" || r.context === "pharmd" || r.context === "general-lab") &&
          Array.isArray(r.turns) &&
          Array.isArray(r.reviews)
      ) as unknown as StudentProgress["teachBack"]
    : [];

  return {
    events,
    teachBack,
    mastery,
    vivas,
    assessmentInProgress,
    experimentStages,
    procedureCompleted,
    practicalEvidence,
    lastActivity: typeof p.lastActivity === "number" ? p.lastActivity : null,
  };
}
