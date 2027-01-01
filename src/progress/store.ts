/**
 * STUDENT PROGRESS — local, programme-scoped store
 * ------------------------------------------------
 * A tiny observable store persisted to localStorage. Progress is kept in one
 * bucket per launch context (bpharm, pharmd, general-lab) plus a read-only
 * `legacy` bucket for records migrated from the pre-scope store.
 *
 *  - Storage key v2 holds the scoped structure.
 *  - The v1 key (`pvl.student-progress.v1`) is READ ONCE, when v2 does not
 *    exist yet, and is NEVER written or removed. Migration is non-destructive.
 *  - Migrated records go to `legacy`. They never count toward any programme.
 *  - Every write names the scope it belongs to. Dashboards read one bucket.
 *
 * Nothing personal is stored — only learning events and derived counts.
 */
import { useSyncExternalStore } from "react";
import {
  EMPTY_PROGRESS,
  type LearningEvent,
  type LearningEventType,
  type PracticalEvidence,
  type StudentProgress,
  type TeachBackRecord,
} from "./types";
import { TEACH_BACK_CAP } from "./teachBack";
import type { VivaScore } from "../engine/viva";
import {
  applyGatedVivaRun,
  applyPracticalEvidence,
  applyProcedureCompleted,
  clearActiveAttempt,
  normaliseProgress,
} from "./assessment";
import type { ProgressScope } from "./scope";

/** Legacy single-store key. Read-only from this module. Do not write to it. */
export const LEGACY_STORAGE_KEY = "pvl.student-progress.v1";
export const SCOPED_STORAGE_KEY = "pvl.student-progress.v2";

export interface ScopedProgressStore {
  version: 2;
  /** One progress bucket per programme / launch context. */
  scopes: Partial<Record<ProgressScope, StudentProgress>>;
  /** Migrated from v1. Unassigned. Never counted toward any programme. */
  legacy: StudentProgress;
  /** Set when this store was created from the v1 key. */
  migratedFrom?: "v1";
}

function readV1(): StudentProgress {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    return normaliseProgress(JSON.parse(raw));
  } catch {
    return EMPTY_PROGRESS;
  }
}

function load(): ScopedProgressStore {
  try {
    const raw = window.localStorage.getItem(SCOPED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ScopedProgressStore>;
      if (parsed && parsed.version === 2 && parsed.scopes && parsed.legacy) {
        return {
          version: 2,
          scopes: parsed.scopes,
          legacy: normaliseProgress(parsed.legacy),
          migratedFrom: parsed.migratedFrom,
        };
      }
    }
  } catch {
    /* Corrupt v2 value: keep a copy for recovery, then start clean. */
    try {
      const corrupt = window.localStorage.getItem(SCOPED_STORAGE_KEY);
      if (corrupt) {
        window.localStorage.setItem(`${SCOPED_STORAGE_KEY}.corrupt-${Date.now()}`, corrupt);
      }
    } catch {
      /* Storage unavailable. */
    }
  }

  /* No v2 yet: migrate from v1 non-destructively. */
  const v1 = readV1();
  const hasV1 = (() => {
    try {
      return window.localStorage.getItem(LEGACY_STORAGE_KEY) !== null;
    } catch {
      return false;
    }
  })();
  const migrated: ScopedProgressStore = {
    version: 2,
    scopes: {},
    legacy: v1,
    ...(hasV1 ? { migratedFrom: "v1" as const } : {}),
  };
  persist(migrated);
  return migrated;
}

function persist(next: ScopedProgressStore) {
  try {
    window.localStorage.setItem(SCOPED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Storage may be unavailable — progress simply stays in memory. */
  }
}

let state: ScopedProgressStore = load();
const listeners = new Set<() => void>();

function commit(next: ScopedProgressStore) {
  state = next;
  persist(next);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;

/** Progress for one scope, read inside React. Other scopes are never visible. */
export function useProgress(scope: ProgressScope): StudentProgress {
  const store = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return store.scopes[scope] ?? EMPTY_PROGRESS;
}

/** Migrated legacy records, read inside React. Unassigned; never counted. */
export function useLegacyProgress(): StudentProgress {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot).legacy;
}

/** Non-hook read of one scope (used by tests and non-React code). */
export function getProgress(scope: ProgressScope): StudentProgress {
  return state.scopes[scope] ?? EMPTY_PROGRESS;
}

/** Non-hook read of the migrated legacy bucket. */
export function getLegacyProgress(): StudentProgress {
  return state.legacy;
}

/** Replace one scope's bucket. Other buckets are untouched. */
function updateScope(
  scope: ProgressScope,
  update: (progress: StudentProgress) => StudentProgress
): void {
  const current = state.scopes[scope] ?? EMPTY_PROGRESS;
  const next = update(current);
  if (next === current) return;
  commit({ ...state, scopes: { ...state.scopes, [scope]: next } });
}

let eventCounter = 0;

export interface RecordEventInput {
  scope: ProgressScope;
  type: LearningEventType;
  label: string;
  subjectId?: string;
  topicId?: string;
  experimentId?: string;
  metadata?: Record<string, string | number | boolean>;
}

/** Append a learning event to one scope. Idempotent per (type, key) within one second. */
export function recordEvent(input: RecordEventInput) {
  const now = Date.now();
  const key = input.experimentId ?? input.topicId ?? input.subjectId ?? input.label;
  updateScope(input.scope, (current) => {
    const duplicate = current.events.some(
      (e) =>
        e.type === input.type &&
        (e.experimentId ?? e.topicId ?? e.subjectId ?? e.label) === key &&
        now - e.timestamp < 1000
    );
    if (duplicate) return current;

    eventCounter += 1;
    const event: LearningEvent = {
      id: `${now}-${eventCounter}`,
      timestamp: now,
      context: input.scope,
      type: input.type,
      label: input.label,
      subjectId: input.subjectId,
      topicId: input.topicId,
      experimentId: input.experimentId,
      metadata: input.metadata,
    };
    return {
      ...current,
      events: [event, ...current.events].slice(0, 400),
      lastActivity: now,
    };
  });
}

/** Note the furthest stage an experiment has reached, within one scope. */
export function recordStage(scope: ProgressScope, experimentId: string, stage: string) {
  updateScope(scope, (current) => {
    if (current.experimentStages[experimentId] === stage) return current;
    return {
      ...current,
      experimentStages: { ...current.experimentStages, [experimentId]: stage },
      lastActivity: Date.now(),
    };
  });
}

export interface RecordVivaInput {
  scope: ProgressScope;
  experimentId: string;
  /** Unique per viva run. A repeated save of the same run is ignored. */
  runId: string;
  score: VivaScore;
  /** Question ids answered wrongly on the first attempt. */
  wrongQuestionIds?: string[];
}

/** Record a viva run in one scope. Complete runs become history and update
 *  concept mastery; incomplete runs only update in-progress evidence. */
export function recordViva(input: RecordVivaInput) {
  updateScope(input.scope, (current) =>
    applyGatedVivaRun(current, {
      experimentId: input.experimentId,
      runId: input.runId,
      score: input.score,
      now: Date.now(),
      context: input.scope,
      wrongQuestionIds: input.wrongQuestionIds,
    })
  );
}

export interface RecordTeachBackInput {
  scope: ProgressScope;
  experimentId: string;
  turns: TeachBackRecord["turns"];
  reviews: TeachBackRecord["reviews"];
}

/** Save one Teach Back self-review in one scope. Does not touch credit, mastery or the viva. */
export function recordTeachBack(input: RecordTeachBackInput) {
  const now = Date.now();
  updateScope(input.scope, (current) => {
    const record: TeachBackRecord = {
      kind: "teach-back",
      id: `${now}-tb-${input.experimentId}`,
      context: input.scope,
      experimentId: input.experimentId,
      timestamp: now,
      selfReview: true,
      turns: input.turns,
      reviews: input.reviews,
    };
    return {
      ...current,
      teachBack: [record, ...(current.teachBack ?? [])].slice(0, TEACH_BACK_CAP),
      lastActivity: now,
    };
  });
}

/** Store the practical evidence of the attempt on screen, within one scope. */
export function recordPracticalEvidence(scope: ProgressScope, evidence: PracticalEvidence) {
  updateScope(scope, (current) => applyPracticalEvidence(current, evidence));
}

/** Restart: clear this experiment's active attempt evidence in one scope. */
export function clearAttempt(scope: ProgressScope, experimentId: string) {
  updateScope(scope, (current) => clearActiveAttempt(current, experimentId));
}

/** Mark that every required procedure step has been completed, within one scope. */
export function recordProcedureCompleted(scope: ProgressScope, experimentId: string) {
  updateScope(scope, (current) =>
    applyProcedureCompleted(current, experimentId, Date.now(), scope)
  );
}

/** Clear one scope's progress. Other scopes and the legacy bucket are kept. */
export function resetProgress(scope: ProgressScope) {
  if (!state.scopes[scope]) return;
  const scopes = { ...state.scopes };
  delete scopes[scope];
  commit({ ...state, scopes });
}

/** Test seam: reload the store from storage as a fresh page load would. */
export function reloadProgressStoreForTests() {
  state = load();
}
