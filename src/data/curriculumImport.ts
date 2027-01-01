/**
 * IMPORT VALIDATOR for experiment entries (curriculum intake).
 * Pure functions only: no network, no storage, no app data is written.
 *
 * Import format (JSON):
 *   {
 *     "format": "pvl-curriculum-import/1",
 *     "entries": [ { id, code, title, parentCourseCode, sourceDocumentId,
 *                    sourcePage, verification, reviewer, reviewDate,
 *                    engineCategory, implementation, linkedAppExperimentId } ]
 *   }
 *
 * Rejects: missing source, duplicate id or code, VERIFIED without a source
 * page, VERIFIED without reviewer and review date, unknown parent course,
 * mapping to a non-existent app experiment. A mapping is also rejected unless
 * the entry is VERIFIED, because a mapping is a reviewed claim.
 */

export const IMPORT_FORMAT = "pvl-curriculum-import/1";

const VERIFICATIONS = [
  "VERIFIED",
  "SOURCE VERIFICATION REQUIRED",
  "FACULTY REVIEW REQUIRED",
] as const;
const IMPLEMENTATIONS = ["PLANNED", "AVAILABLE"] as const;

export interface ImportEntry {
  id?: unknown;
  code?: unknown;
  title?: unknown;
  parentCourseCode?: unknown;
  sourceDocumentId?: unknown;
  sourcePage?: unknown;
  verification?: unknown;
  reviewer?: unknown;
  reviewDate?: unknown;
  engineCategory?: unknown;
  implementation?: unknown;
  linkedAppExperimentId?: unknown;
}

export interface ImportDocument {
  format?: unknown;
  entries?: unknown;
}

export interface ValidationContext {
  /** Known parent course codes (from the register). */
  courseCodes: ReadonlySet<string>;
  /** Known source document ids (from the register). */
  sourceDocumentIds: ReadonlySet<string>;
  /** Experiment ids and codes already in the register. */
  existingIds: ReadonlySet<string>;
  existingCodes: ReadonlySet<string>;
  /** Ids of real app experiments that a mapping may point to. */
  appExperimentIds: ReadonlySet<string>;
}

export interface ValidationIssue {
  index: number;
  entryId: string | null;
  rule: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  accepted: number;
  issues: ValidationIssue[];
}

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function validateImport(
  doc: unknown,
  ctx: ValidationContext
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const push = (index: number, entryId: string | null, rule: string, message: string) =>
    issues.push({ index, entryId, rule, message });

  const root = (doc ?? {}) as ImportDocument;
  if (root.format !== IMPORT_FORMAT) {
    push(-1, null, "format", `format must be "${IMPORT_FORMAT}"`);
  }
  if (!Array.isArray(root.entries)) {
    push(-1, null, "format", "entries must be an array");
    return { ok: false, accepted: 0, issues };
  }

  const seenIds = new Set<string>();
  const seenCodes = new Set<string>();
  let accepted = 0;

  root.entries.forEach((raw, index) => {
    const e = (raw ?? {}) as ImportEntry;
    const entryId = isNonEmptyString(e.id) ? e.id : null;
    const before = issues.length;

    // Duplicate id: within the import, or already in the register.
    if (!isNonEmptyString(e.id)) {
      push(index, null, "id", "id is required");
    } else if (seenIds.has(e.id) || ctx.existingIds.has(e.id)) {
      push(index, entryId, "duplicate-id", `duplicate id "${e.id}"`);
    } else {
      seenIds.add(e.id);
    }

    // Duplicate code.
    if (!isNonEmptyString(e.code)) {
      push(index, entryId, "code", "code is required");
    } else if (seenCodes.has(e.code) || ctx.existingCodes.has(e.code)) {
      push(index, entryId, "duplicate-code", `duplicate code "${e.code}"`);
    } else {
      seenCodes.add(e.code);
    }

    if (!isNonEmptyString(e.title)) push(index, entryId, "title", "title is required");

    // Missing or unknown source.
    if (!isNonEmptyString(e.sourceDocumentId)) {
      push(index, entryId, "missing-source", "sourceDocumentId is required");
    } else if (!ctx.sourceDocumentIds.has(e.sourceDocumentId)) {
      push(
        index,
        entryId,
        "missing-source",
        `sourceDocumentId "${e.sourceDocumentId}" is not a registered source document`
      );
    }

    // Unknown parent course.
    if (!isNonEmptyString(e.parentCourseCode)) {
      push(index, entryId, "parent-course", "parentCourseCode is required");
    } else if (!ctx.courseCodes.has(e.parentCourseCode)) {
      push(
        index,
        entryId,
        "parent-course",
        `parentCourseCode "${e.parentCourseCode}" is not a course in the register`
      );
    }

    if (!VERIFICATIONS.includes(e.verification as (typeof VERIFICATIONS)[number])) {
      push(index, entryId, "verification", "verification must be one of the three statuses");
    }
    if (!IMPLEMENTATIONS.includes(e.implementation as (typeof IMPLEMENTATIONS)[number])) {
      push(index, entryId, "implementation", "implementation must be PLANNED or AVAILABLE");
    }

    const verified = e.verification === "VERIFIED";

    // VERIFIED needs a page, a reviewer and a review date.
    if (verified) {
      if (!isNonEmptyString(e.sourcePage)) {
        push(index, entryId, "verified-page", "VERIFIED requires a sourcePage");
      }
      if (!isNonEmptyString(e.reviewer)) {
        push(index, entryId, "verified-reviewer", "VERIFIED requires a reviewer");
      }
      if (!isNonEmptyString(e.reviewDate) || !ISO_DATE.test(e.reviewDate)) {
        push(index, entryId, "verified-date", "VERIFIED requires a reviewDate (YYYY-MM-DD)");
      }
    }

    // Mapping: must point at a real app experiment, and must be VERIFIED.
    if (e.linkedAppExperimentId !== null && e.linkedAppExperimentId !== undefined) {
      if (!isNonEmptyString(e.linkedAppExperimentId)) {
        push(index, entryId, "mapping", "linkedAppExperimentId must be a string or null");
      } else if (!ctx.appExperimentIds.has(e.linkedAppExperimentId)) {
        push(
          index,
          entryId,
          "mapping",
          `linkedAppExperimentId "${e.linkedAppExperimentId}" does not exist in the app`
        );
      } else if (!verified) {
        push(index, entryId, "mapping", "a mapping requires verification VERIFIED");
      }
    }

    if (issues.length === before) accepted += 1;
  });

  return { ok: issues.length === 0, accepted, issues };
}
