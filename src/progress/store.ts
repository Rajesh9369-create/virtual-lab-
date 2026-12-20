/**
 * STUDENT PROGRESS — local store
 * ------------------------------
 * A tiny observable store persisted to localStorage. The public surface is
 * deliberately narrow (read, record, reset) so the whole module can be
 * replaced by an API-backed store in a later phase without changing callers.
 *
 * Nothing personal is stored — only learning events and derived counts.
 */
import { useSyncExternalStore } from "react";
import {
  EMPTY_PROGRESS,
  type LearningEvent,
  type LearningEventType,
  type StudentProgress,
} from "./types";
import type { VivaScore } from "../engine/viva";
import {
  applyGatedVivaRun,
  applyPracticalEvidence,
  applyProcedureCompleted,
  clearActiveAttempt,
  normaliseProgress,
} from "./assessment";
import type { PracticalEvidence } from "./types";

const STORAGE_KEY = "pvl.student-progress.v1";

function load(): StudentProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    return normaliseProgress(JSON.parse(raw));
  } catch {
    return EMPTY_PROGRESS;
  }
}

function persist(next: StudentProgress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Storage may be unavailable — progress simply stays in memory. */
  }
}

let state: StudentProgress = load();
const listeners = new Set<() => void>();

function commit(next: StudentProgress) {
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

/** Read the current progress inside React. */
export function useProgress(): StudentProgress {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

let eventCounter = 0;

export interface RecordEventInput {
  type: LearningEventType;
  label: string;
  subjectId?: string;
  topicId?: string;
  experimentId?: string;
  metadata?: Record<string, string | number | boolean>;
}

/** Append a learning event. Idempotent per (type, key) within one second. */
export function recordEvent(input: RecordEventInput) {
  const now = Date.now();
  const key = input.experimentId ?? input.topicId ?? input.subjectId ?? input.label;
  const duplicate = state.events.some(
    (e) =>
      e.type === input.type &&
      (e.experimentId ?? e.topicId ?? e.subjectId ?? e.label) === key &&
      now - e.timestamp < 1000
  );
  if (duplicate) return;

  eventCounter += 1;
  const event: LearningEvent = {
    id: `${now}-${eventCounter}`,
    timestamp: now,
    type: input.type,
    label: input.label,
    subjectId: input.subjectId,
    topicId: input.topicId,
    experimentId: input.experimentId,
    metadata: input.metadata,
  };

  commit({
    ...state,
    events: [event, ...state.events].slice(0, 400),
    lastActivity: now,
  });
}

/** Note the furthest stage an experiment has reached. */
export function recordStage(experimentId: string, stage: string) {
  if (state.experimentStages[experimentId] === stage) return;
  commit({
    ...state,
    experimentStages: { ...state.experimentStages, [experimentId]: stage },
    lastActivity: Date.now(),
  });
}

export interface RecordVivaInput {
  experimentId: string;
  /** Unique per viva run. A repeated save of the same run is ignored. */
  runId: string;
  score: VivaScore;
}

/** Record a viva run. Complete runs become history and update concept
 *  mastery; incomplete runs only update in-progress evidence. */
export function recordViva(input: RecordVivaInput) {
  /* Practical experiments are gated on the current attempt's practical evidence. */
  commit(applyGatedVivaRun(state, { ...input, now: Date.now() }));
}

/** Store the practical evidence of the attempt on screen (replaces earlier evidence). */
export function recordPracticalEvidence(evidence: PracticalEvidence) {
  const next = applyPracticalEvidence(state, evidence);
  if (next !== state) commit(next);
}

/** Restart: clear this experiment's active attempt evidence, keep history. */
export function clearAttempt(experimentId: string) {
  const next = clearActiveAttempt(state, experimentId);
  if (next !== state) commit(next);
}

/** Mark that every required procedure step has been completed. */
export function recordProcedureCompleted(experimentId: string) {
  const next = applyProcedureCompleted(state, experimentId, Date.now());
  if (next !== state) commit(next);
}

/** Clear everything (used by the student's own reset control). */
export function resetProgress() {
  commit(EMPTY_PROGRESS);
}
