/**
 * TEACH BACK — pure rules (v1, text only, local).
 * -----------------------------------------------
 * A learning aid: the student explains a concept to a virtual junior and reviews
 * their own explanation against source-linked key points. It is NOT graded.
 * Nothing here reads or writes credit, mastery or the viva. Records are stored
 * separately in the scoped progress store.
 */
import { TEACH_BACK_BANKS, type TeachBackBank, type TeachBackQuestion, shownKeyPoints } from "../data/teachBack";
import type { ProgressScope } from "./scope";
import type { StudentProgress, TeachBackRecord } from "./types";

export const TEACH_BACK_CAP = 40;

export const TEACH_BACK_NOTICE = "Self-review. Not graded.";

export function teachBackBankFor(experimentId: string): TeachBackBank | undefined {
  return TEACH_BACK_BANKS[experimentId];
}

/** Records for one experiment in one scope. Legacy or unassigned records never match. */
export function teachBackFor(progress: StudentProgress, scope: ProgressScope, experimentId: string): TeachBackRecord[] {
  return (progress.teachBack ?? []).filter((r) => r.context === scope && r.experimentId === experimentId);
}

/** Question text and key points for display. Unsupported points are removed. */
export function displayQuestion(q: TeachBackQuestion) {
  return { ...q, keyPoints: shownKeyPoints(q) };
}

/** Returns a list of problems. An empty list means the bank is valid. */
export function validateTeachBackBank(bank: TeachBackBank, referenceIds: ReadonlySet<string>): string[] {
  const errors: string[] = [];
  const statuses = new Set(["SOURCE_SUPPORTED", "VERIFICATION_REQUIRED"]);
  const ids = new Set<string>();
  const questionIds = new Set(bank.questions.map((q) => q.id));
  for (const q of bank.questions) {
    if (ids.has(q.id)) errors.push(`duplicate id ${q.id}`);
    ids.add(q.id);
    if (!q.prompt.trim()) errors.push(`${q.id}: empty prompt`);
    if (!referenceIds.has(q.sourceId)) errors.push(`${q.id}: unknown source ${q.sourceId}`);
    if (!statuses.has(q.status)) errors.push(`${q.id}: missing or unknown status`);
    if (q.followUpId && !questionIds.has(q.followUpId)) errors.push(`${q.id}: follow-up ${q.followUpId} not in bank`);
    if (q.keyPoints.length === 0) errors.push(`${q.id}: no key points`);
    for (const k of q.keyPoints) {
      if (ids.has(k.id)) errors.push(`duplicate id ${k.id}`);
      ids.add(k.id);
      if (!k.text.trim()) errors.push(`${k.id}: empty key point`);
      if (!referenceIds.has(k.sourceId)) errors.push(`${k.id}: unknown source ${k.sourceId}`);
      if (!statuses.has(k.status)) errors.push(`${k.id}: missing or unknown status`);
    }
  }
  return errors;
}

export function allTeachBackBanksValid(referenceIds: ReadonlySet<string>): string[] {
  return Object.values(TEACH_BACK_BANKS).flatMap((b) => validateTeachBackBank(b, referenceIds));
}
