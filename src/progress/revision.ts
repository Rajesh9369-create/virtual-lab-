/**
 * PERSONALISED REVISION — self-study suggestions
 * ----------------------------------------------
 * Pure function over ONE programme scope's StudentProgress. Every suggestion
 * is derived from events the student made in that scope on this device.
 * Nothing is invented: question text comes from the viva bank, experiment
 * titles from the library, and reasons are plain words built from stored codes.
 *
 * These are self-study suggestions. They are not an assessment, and they do
 * not change mastery, credit or completion.
 *
 * Rules (in order):
 *  1. Practical: the latest run for an experiment was not credited, and no
 *     later credited run exists. Requires a finished procedure.
 *  2. Viva: questions answered wrongly on the first attempt in the latest
 *     COMPLETE viva run for an experiment.
 *  3. Next step: an experiment whose procedure is unfinished, or whose viva
 *     is still to do. Skipped when rule 1 already covers the experiment.
 *
 * Scope: only records whose `context` equals the scope count. Legacy or
 * unassigned records (no context) never produce a suggestion.
 */
import type { ProgressScope } from "./scope";
import { scopedHref } from "./scope";
import { experimentStatus } from "./assessment";
import type { PracticalEvidence, StudentProgress, VivaRunRecord } from "./types";

export interface RevisionCatalogue {
  /** Available experiments: id, slug and title from the library. */
  experiments: ReadonlyArray<{ id: string; slug: string; title: string }>;
  /** Question prompt from the viva bank, or undefined when the question is unknown. */
  questionPrompt: (experimentId: string, questionId: string) => string | undefined;
}

export type RevisionKind = "practical" | "viva-question" | "next-step";

export interface RevisionItem {
  key: string;
  kind: RevisionKind;
  experimentId: string;
  /** What to revise: experiment title, question text, or next step. */
  title: string;
  /** Plain-words reason taken from the stored record. */
  reason: string;
  href: string;
}

export const MAX_REVISION_ITEMS = 10;

const MEASUREMENT_WORDS: Record<string, string> = {
  overshot: "measurement error (endpoint overshot)",
  "not-endpoint": "measurement error (endpoint not reached)",
  "not-recorded": "measurement not recorded",
};
const CALCULATION_WORDS: Record<string, string> = {
  "calculation-error": "calculation error",
  "invalid-input": "calculation values not valid",
  incomplete: "calculation not finished",
};

/** Plain words for the reason an uncredited run was not credited. */
export function uncreditedReason(evidence: Pick<PracticalEvidence, "measurementCode" | "calculationCode">): string {
  const parts: string[] = [];
  if (evidence.measurementCode !== "correct") {
    parts.push(MEASUREMENT_WORDS[evidence.measurementCode] ?? "measurement error");
  }
  if (evidence.calculationCode !== "correct") {
    parts.push(CALCULATION_WORDS[evidence.calculationCode] ?? "calculation error");
  }
  return parts.length > 0 ? `Last run not credited: ${parts.join(" and ")}.` : "Last run not credited.";
}

const inScope = (record: { context?: ProgressScope }, scope: ProgressScope) => record.context === scope;

/** Latest complete viva run per experiment, in this scope only. */
function latestRunByExperiment(progress: StudentProgress, scope: ProgressScope): Map<string, VivaRunRecord> {
  const latest = new Map<string, VivaRunRecord>();
  for (const v of progress.vivas) {
    if (v.kind !== "run" || !inScope(v, scope)) continue;
    const prev = latest.get(v.experimentId);
    if (!prev || v.timestamp > prev.timestamp) latest.set(v.experimentId, v);
  }
  return latest;
}

export function revisionSuggestions(
  progress: StudentProgress,
  scope: ProgressScope,
  catalogue: RevisionCatalogue
): RevisionItem[] {
  const items: RevisionItem[] = [];
  const covered = new Set<string>();
  const byId = new Map(catalogue.experiments.map((e) => [e.id, e]));
  const href = (slug: string) => scopedHref(`/lab/experiment/${slug}`, scope);

  /* 1. Uncredited practical run with no later credited run. */
  for (const [experimentId, ev] of Object.entries(progress.practicalEvidence)) {
    const exp = byId.get(experimentId);
    if (!exp || !ev || ev.creditable || !ev.procedureComplete) continue;
    const laterCredit = progress.vivas.some(
      (v) => v.kind === "run" && inScope(v, scope) && v.experimentId === experimentId &&
        v.practicalCredit === true && v.timestamp >= ev.recordedAt
    );
    if (laterCredit) continue;
    covered.add(experimentId);
    items.push({
      key: `practical:${experimentId}`,
      kind: "practical",
      experimentId,
      title: exp.title,
      reason: uncreditedReason(ev),
      href: href(exp.slug),
    });
  }

  /* 2. Viva questions answered wrongly in the latest complete run. */
  for (const [experimentId, run] of latestRunByExperiment(progress, scope)) {
    const exp = byId.get(experimentId);
    if (!exp) continue;
    for (const questionId of run.wrongQuestionIds ?? []) {
      const prompt = catalogue.questionPrompt(experimentId, questionId);
      if (!prompt) continue; // never invent question text
      items.push({
        key: `viva:${experimentId}:${questionId}`,
        kind: "viva-question",
        experimentId,
        title: prompt,
        reason: `Answered wrongly on your first attempt in your latest complete viva for ${exp.title}.`,
        href: href(exp.slug),
      });
    }
  }

  /* 3. Next step not yet completed. */
  for (const exp of catalogue.experiments) {
    if (covered.has(exp.id)) continue;
    const status = experimentStatus(progress, exp.id);
    if (status === "IN_PROGRESS") {
      items.push({
        key: `next:${exp.id}`,
        kind: "next-step",
        experimentId: exp.id,
        title: `Finish the procedure: ${exp.title}`,
        reason: "The procedure was started but not finished.",
        href: href(exp.slug),
      });
    } else if (status === "PROCEDURE_COMPLETED" || status === "ASSESSMENT_PENDING") {
      items.push({
        key: `next:${exp.id}`,
        kind: "next-step",
        experimentId: exp.id,
        title: `Take the viva: ${exp.title}`,
        reason: "The procedure is finished, and the viva is not yet complete.",
        href: href(exp.slug),
      });
    }
  }

  return items.slice(0, MAX_REVISION_ITEMS);
}
