/**
 * STUDENT PROGRESS — derivation
 * -----------------------------
 * Turns stored evidence into the views the Progress page renders. Pure
 * functions: nothing here reads or writes storage. The rules themselves live
 * in progress/assessment.ts.
 */
import { scopedHref, type ProgressScope } from "./scope";
import { EXPERIMENTS, PUBLIC_EXPERIMENTS, PUBLIC_LIBRARY } from "../data/experiments";
import { CURRICULUM } from "../data/curriculum";
import type {
  ExperimentProgressStatus,
  LearningEvent,
  StudentProgress,
  VivaRunRecord,
} from "./types";
import {
  conceptsNeedingReview,
  experimentStatus,
  latestCompletedRun,
  verifiedOverallBand,
} from "./assessment";
import type { ConceptOutcomeStatus, MasteryStatus } from "../engine/viva";
import { NOT_YET_EVALUATED } from "../engine/viva";

/** Statuses in which the assessment is complete and counts as completed. */
const COMPLETED_STATUSES: ExperimentProgressStatus[] = [
  "COMPLETED",
  "NEEDS_REVIEW",
  "MASTERED",
];

export function isCompletedStatus(status: ExperimentProgressStatus): boolean {
  return COMPLETED_STATUSES.includes(status);
}

export interface ExperimentProgressView {
  experimentId: string;
  slug: string;
  title: string;
  domain: string;
  status: ExperimentProgressStatus;
  /** Stages genuinely reached. */
  stages: { id: string; label: string; reached: boolean }[];
  /** Latest COMPLETE viva, first-attempt accuracy. Null if none. */
  vivaAccuracy: number | null;
  /** Latest viva in progress: answered and assigned. Null if none. */
  vivaInProgress: { answered: number; assigned: number } | null;
  updatedAt: number | null;
}

const STAGE_ORDER = [
  { id: "prepare", label: "Procedure" },
  { id: "observe", label: "Observation" },
  { id: "result", label: "Result" },
  { id: "viva", label: "Viva" },
];

const STAGE_RANK: Record<string, number> = {
  introduction: 0,
  prepare: 1,
  perform: 2,
  observe: 3,
  calculate: 4,
  interpret: 5,
  result: 6,
  viva: 7,
  assessment: 8,
};

export function experimentProgress(
  progress: StudentProgress,
  experimentId: string
): ExperimentProgressView | null {
  const experiment = EXPERIMENTS.find((e) => e.id === experimentId);
  if (!experiment) return null;

  const status = experimentStatus(progress, experimentId);
  const run = latestCompletedRun(progress, experimentId);
  const inProgress = progress.assessmentInProgress[experimentId];
  const lastStage = progress.experimentStages[experimentId];
  const rank = lastStage ? (STAGE_RANK[lastStage] ?? 0) : 0;

  /* "Viva" is reached only by an actual assessment, never by navigation. */
  const stages = STAGE_ORDER.map((s) => ({
    ...s,
    reached:
      s.id === "viva"
        ? Boolean(run || inProgress)
        : rank >= (STAGE_RANK[s.id] ?? 0),
  }));

  const updatedAt =
    progress.events.find((e) => e.experimentId === experimentId)?.timestamp ?? null;

  return {
    experimentId,
    slug: experiment.slug,
    title: experiment.title,
    domain: experiment.domain,
    status,
    stages,
    vivaAccuracy: run ? run.accuracy : null,
    vivaInProgress: inProgress
      ? { answered: inProgress.answered, assigned: inProgress.assigned }
      : null,
    updatedAt,
  };
}

export interface SubjectProgressView {
  subjectId: string;
  subjectName: string;
  yearLabel: string;
  yearNumber: number;
  topicsExplored: number;
  experimentsCompleted: number;
  experimentsTotal: number;
  /** Mean first-attempt accuracy of latest completed vivas. Null if none. */
  vivaAverage: number | null;
  hasActivity: boolean;
}

export function subjectProgress(progress: StudentProgress): SubjectProgressView[] {
  const rows: SubjectProgressView[] = [];

  for (const year of CURRICULUM.years) {
    for (const subject of year.subjects) {
      const experimentIds = PUBLIC_EXPERIMENTS.filter((e) => e.subjectId === subject.id).map(
        (e) => e.id
      );

      const topicsExplored = new Set(
        progress.events
          .filter((e) => e.type === "topicViewed" && e.subjectId === subject.id)
          .map((e) => e.topicId)
      ).size;

      const experimentsCompleted = experimentIds.filter((id) =>
        isCompletedStatus(experimentStatus(progress, id))
      ).length;

      const latest = experimentIds
        .map((id) => latestCompletedRun(progress, id))
        .filter((r): r is VivaRunRecord => Boolean(r));
      const vivaAverage =
        latest.length > 0
          ? latest.reduce((sum, r) => sum + r.accuracy, 0) / latest.length
          : null;

      const hasActivity =
        topicsExplored > 0 ||
        experimentsCompleted > 0 ||
        progress.events.some(
          (e) =>
            e.subjectId === subject.id &&
            (e.type === "subjectViewed" || e.type === "experimentStarted")
        );

      rows.push({
        subjectId: subject.id,
        subjectName: subject.name,
        yearLabel: year.label,
        yearNumber: year.number,
        topicsExplored,
        experimentsCompleted,
        experimentsTotal: experimentIds.length,
        vivaAverage,
        hasActivity,
      });
    }
  }

  return rows;
}

export interface ProgressSummary {
  /** Procedure done AND a complete viva. */
  experimentsCompleted: number;
  experimentsAvailable: number;
  /** Started but not yet procedure-complete, or awaiting a viva. */
  experimentsInProgress: number;
  experimentsAwaitingViva: number;
  topicsExplored: number;
  subjectsExplored: number;
  /** Completed (not incomplete) viva runs. */
  vivasCompleted: number;
  /** Concepts with a verified status from a complete viva. */
  conceptsMastered: number;
  conceptsSeen: number;
  conceptsNeedingReview: string[];
  /** Records saved before corrected scoring. Shown, never counted. */
  legacyRecords: number;
  /** 0–1, only meaningful when there is activity. */
  overallRatio: number;
  hasActivity: boolean;
}

export function summarise(progress: StudentProgress): ProgressSummary {
  const availableIds = PUBLIC_LIBRARY.filter((e) => e.status === "AVAILABLE").map(
    (e) => e.experiment!.id
  );
  const statuses = availableIds.map((id) => experimentStatus(progress, id));

  const experimentsCompleted = statuses.filter(isCompletedStatus).length;
  const experimentsAwaitingViva = statuses.filter(
    (s) => s === "PROCEDURE_COMPLETED" || s === "ASSESSMENT_PENDING"
  ).length;
  const experimentsInProgress = statuses.filter(
    (s) => s === "IN_PROGRESS" || s === "PROCEDURE_COMPLETED" || s === "ASSESSMENT_PENDING"
  ).length;

  const topicsExplored = new Set(
    progress.events.filter((e) => e.type === "topicViewed").map((e) => e.topicId)
  ).size;

  const subjectsExplored = new Set(
    progress.events.filter((e) => e.subjectId).map((e) => e.subjectId)
  ).size;

  const concepts = Object.values(progress.mastery);
  const verified = concepts.filter((m) => !m.legacy);
  const conceptsMastered = verified.filter((m) => m.status === "DEMONSTRATED").length;

  const vivasCompleted = progress.vivas.filter((v) => v.kind === "run").length;
  const legacyRecords =
    progress.vivas.filter((v) => v.kind === "legacy").length +
    concepts.filter((m) => m.legacy).length;

  const denom =
    availableIds.length + Math.max(topicsExplored, 1) + Math.max(vivasCompleted, 1);
  const overallRatio = Math.min(
    1,
    (experimentsCompleted + topicsExplored + vivasCompleted) / denom
  );

  return {
    experimentsCompleted,
    experimentsAvailable: availableIds.length,
    experimentsInProgress,
    experimentsAwaitingViva,
    topicsExplored,
    subjectsExplored,
    vivasCompleted,
    conceptsMastered,
    conceptsSeen: verified.length,
    conceptsNeedingReview: conceptsNeedingReview(progress),
    legacyRecords,
    overallRatio,
    hasActivity: progress.events.length > 0,
  };
}

export interface ContinueTarget {
  kind: "experiment" | "viva" | "review" | "explore";
  title: string;
  detail: string;
  href: string;
}

/** The single most relevant unfinished activity. Never invented. */
export function continueTarget(
  progress: StudentProgress,
  scope: ProgressScope
): ContinueTarget | null {
  const available = PUBLIC_LIBRARY.filter((e) => e.status === "AVAILABLE");
  const statusOf = (id: string) => experimentStatus(progress, id);

  /* 1. An experiment whose procedure is still in progress. */
  const unfinished = available.find((e) => statusOf(e.experiment!.id) === "IN_PROGRESS");
  if (unfinished) {
    return {
      kind: "experiment",
      title: `Continue ${unfinished.title}`,
      detail: "You started this experiment but have not finished the procedure yet.",
      href: scopedHref(`/lab/experiment/${unfinished.slug}`, scope),
    };
  }

  /* 2. A procedure finished, with the viva still to do. */
  const awaiting = available.find((e) => {
    const s = statusOf(e.experiment!.id);
    return s === "PROCEDURE_COMPLETED" || s === "ASSESSMENT_PENDING";
  });
  if (awaiting) {
    const inProgress = progress.assessmentInProgress[awaiting.experiment!.id];
    return {
      kind: "viva",
      title: `Take the viva for ${awaiting.title}`,
      detail: inProgress
        ? `${inProgress.answered} of ${inProgress.assigned} questions answered so far.`
        : "You completed the procedure — test your understanding of it.",
      href: scopedHref(`/lab/experiment/${awaiting.slug}`, scope),
    };
  }

  /* 3. A concept with a first-attempt miss in a complete viva. */
  const review = conceptsNeedingReview(progress)[0];
  if (review) {
    const run = Object.values(progress.vivas).find(
      (v): v is VivaRunRecord => v.kind === "run" && v.needsReview.includes(review)
    );
    const experiment = run ? EXPERIMENTS.find((e) => e.id === run.experimentId) : undefined;
    if (experiment) {
      return {
        kind: "review",
        title: `Review ${review}`,
        detail: `Your viva for ${experiment.title} showed this concept needs revision.`,
        href: scopedHref(`/lab/experiment/${experiment.slug}`, scope),
      };
    }
  }

  /* 4. Otherwise, the next untouched experiment. */
  const next = available.find((e) => statusOf(e.experiment!.id) === "NOT_STARTED");
  if (next) {
    return {
      kind: "experiment",
      title: `Start ${next.title}`,
      detail: next.shortDescription,
      href: scopedHref(`/lab/experiment/${next.slug}`, scope),
    };
  }

  return null;
}

/* ------------------------------------------------------------ History */

export interface HistoryGroup {
  key: string;
  label: string;
  events: LearningEvent[];
}

function dayKey(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function historyGroups(progress: StudentProgress): HistoryGroup[] {
  const today = dayKey(Date.now());
  const yesterday = dayKey(Date.now() - 86400000);

  const groups = new Map<string, HistoryGroup>();
  for (const event of progress.events) {
    const key = dayKey(event.timestamp);
    if (!groups.has(key)) {
      const label = key === today ? "Today" : key === yesterday ? "Yesterday" : "";
      groups.set(key, { key, label, events: [] });
    }
    groups.get(key)!.events.push(event);
  }

  return [...groups.values()].map((g) => {
    if (g.label) return g;
    const d = new Date(g.events[0].timestamp);
    return {
      ...g,
      label: d.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    };
  });
}

/* ------------------------------------------------------------ Mastery */

export type ConceptDisplayStatus = ConceptOutcomeStatus | "LEGACY";

export interface MasteryView {
  conceptId: string;
  status: ConceptDisplayStatus;
  /** Unique questions answered in the latest complete run. */
  attempts: number;
  /** First-attempt correct in the latest complete run. */
  correctAnswers: number;
  incorrectAnswers: number;
  assigned: number;
  legacy: boolean;
  lastUpdated: number;
}

export const CONCEPT_STATUS_LABEL: Record<ConceptDisplayStatus, string> = {
  DEMONSTRATED: "Demonstrated",
  "NEEDS REVIEW": "Needs review",
  [NOT_YET_EVALUATED]: "Not yet evaluated",
  LEGACY: "Legacy · unverified",
};

export const CONCEPT_STATUS_COLOUR: Record<ConceptDisplayStatus, string> = {
  DEMONSTRATED: "#17B47C",
  "NEEDS REVIEW": "#E05050",
  [NOT_YET_EVALUATED]: "#8C8580",
  LEGACY: "#B4ACA5",
};

const STATUS_SORT: Record<ConceptDisplayStatus, number> = {
  "NEEDS REVIEW": 0,
  [NOT_YET_EVALUATED]: 1,
  DEMONSTRATED: 2,
  LEGACY: 3,
};

export function masteryViews(progress: StudentProgress): MasteryView[] {
  return Object.values(progress.mastery)
    .map((m) => ({
      conceptId: m.conceptId,
      status: m.status,
      attempts: m.attempts,
      correctAnswers: m.correctAnswers,
      incorrectAnswers: m.incorrectAnswers ?? 0,
      assigned: m.assigned ?? 0,
      legacy: Boolean(m.legacy),
      lastUpdated: m.lastUpdated,
    }))
    .sort(
      (a, b) =>
        STATUS_SORT[a.status] - STATUS_SORT[b.status] || b.lastUpdated - a.lastUpdated
    );
}

/** Overall mastery band, from verified complete-viva evidence only. */
export function overallMastery(progress: StudentProgress): MasteryStatus | null {
  return verifiedOverallBand(progress);
}
