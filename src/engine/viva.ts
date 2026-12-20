/**
 * VIVA ENGINE — types, state and scoring
 * --------------------------------------
 * Everything here is pure and UI-free: question shape, the session state
 * machine, scoring and mastery. Question banks live in src/data/viva.ts and
 * are experiment-specific; the presentation lives in src/components/viva.
 *
 * A viva is a session result only — no persistence, no XP, no streaks.
 */
import type { DevelopmentStatus, SourceStatus } from "../data/curriculum";

export type VivaQuestionType =
  | "MULTIPLE_CHOICE"
  | "TRUE_FALSE"
  | "APPARATUS_IDENTIFICATION"
  | "PROCEDURE_SEQUENCING"
  | "OBSERVATION_INTERPRETATION"
  | "CALCULATION"
  | "WHAT_HAPPENS_NEXT"
  | "WHY"
  | "ERROR_DETECTION";

export const VIVA_TYPE_LABEL: Record<VivaQuestionType, string> = {
  MULTIPLE_CHOICE: "Multiple choice",
  TRUE_FALSE: "True or false",
  APPARATUS_IDENTIFICATION: "Identify the apparatus",
  PROCEDURE_SEQUENCING: "Put the steps in order",
  OBSERVATION_INTERPRETATION: "Interpret the observation",
  CALCULATION: "Calculation",
  WHAT_HAPPENS_NEXT: "What happens next?",
  WHY: "Why did this happen?",
  ERROR_DETECTION: "Spot the problem",
};

export type VivaDifficulty =
  | "FOUNDATION"
  | "UNDERSTANDING"
  | "APPLICATION"
  | "ANALYSIS";

export const VIVA_DIFFICULTY_LABEL: Record<VivaDifficulty, string> = {
  FOUNDATION: "Foundation",
  UNDERSTANDING: "Understanding",
  APPLICATION: "Application",
  ANALYSIS: "Analysis",
};

/** How the question should be illustrated. */
export type VivaVisual = "apparatus" | "state" | "graph" | "none";

export interface VivaOption {
  id: string;
  text: string;
  /** True when this option is the correct one. */
  correct?: boolean;
}

export interface VivaQuestion {
  id: string;
  type: VivaQuestionType;
  difficulty: VivaDifficulty;
  /** One short sentence. */
  prompt: string;
  /** Concept this question tests — used for remediation. */
  concept: string;
  /** Short explanation shown after answering. */
  explanation: string;
  /** Visual context to keep on screen. */
  visual: VivaVisual;
  /** For identification questions: the correct object in the scene. */
  targetObjectId?: string;
  /** For identification questions: textual alternatives. */
  options?: VivaOption[];
  /** For sequencing questions: the steps in the correct order. */
  sequence?: string[];
  /** Scene state to display, when the question depends on one. */
  sceneState?: "endpoint" | "overshot" | "start";
  status: DevelopmentStatus;
  sourceStatus?: SourceStatus;
  /** Specific references for this question; falls back to the experiment's. */
  referenceIds?: string[];
}

export interface VivaBank {
  experimentId: string;
  questions: VivaQuestion[];
}

/* --------------------------------------------------------------- State */

/**
 * One answer per question. `firstCorrect` is the result of the FIRST submission
 * and never changes, so retries cannot inflate or overwrite demonstrated
 * understanding. `latestCorrect` reflects the most recent submission.
 */
export interface VivaAnswer {
  questionId: string;
  concept: string;
  firstCorrect: boolean;
  latestCorrect: boolean;
  /** Total submissions for this question (1 = answered first time). */
  attempts: number;
}

export type VivaStatus = "asking" | "feedback" | "complete";

export interface VivaState {
  experimentId: string;
  currentIndex: number;
  status: VivaStatus;
  /** Option chosen in the current question. */
  selectedOptionId: string | null;
  /** Object clicked in the scene, for identification questions. */
  identifiedObjectId: string | null;
  /** Steps tapped so far, for sequencing questions. */
  sequencePicks: string[];
  answers: VivaAnswer[];
  /** Whether the current question was answered correctly. */
  lastCorrect: boolean;
  /** Increments each time a question changes, to re-trigger animations. */
  round: number;
}

export function createVivaState(bank: VivaBank): VivaState {
  return {
    experimentId: bank.experimentId,
    currentIndex: 0,
    status: "asking",
    selectedOptionId: null,
    identifiedObjectId: null,
    sequencePicks: [],
    answers: [],
    lastCorrect: false,
    round: 0,
  };
}

export type VivaAction =
  | { type: "SELECT_OPTION"; optionId: string }
  | { type: "IDENTIFY_OBJECT"; objectId: string }
  | { type: "PICK_STEP"; step: string }
  | { type: "RESET_SEQUENCE" }
  | { type: "SUBMIT"; correct: boolean }
  | { type: "NEXT" }
  | { type: "RETRY" }
  | { type: "RESTART" };

export function vivaReducer(
  state: VivaState,
  action: VivaAction,
  bank: VivaBank
): VivaState {
  switch (action.type) {
    case "SELECT_OPTION":
      return { ...state, selectedOptionId: action.optionId };

    case "IDENTIFY_OBJECT":
      return { ...state, identifiedObjectId: action.objectId };

    case "PICK_STEP":
      if (state.sequencePicks.includes(action.step)) return state;
      return {
        ...state,
        sequencePicks: [...state.sequencePicks, action.step],
      };

    case "RESET_SEQUENCE":
      return { ...state, sequencePicks: [] };

    case "SUBMIT": {
      /* Only one submission is accepted per presentation of a question. A
         double-click or repeated event while feedback is showing is ignored. */
      if (state.status !== "asking") return state;
      const question = bank.questions[state.currentIndex];
      if (!question) return state;
      const prior = state.answers.find((a) => a.questionId === question.id);
      const answer: VivaAnswer = prior
        ? {
            ...prior,
            latestCorrect: action.correct,
            attempts: prior.attempts + 1,
          }
        : {
            questionId: question.id,
            concept: question.concept,
            firstCorrect: action.correct,
            latestCorrect: action.correct,
            attempts: 1,
          };
      return {
        ...state,
        status: "feedback",
        lastCorrect: action.correct,
        answers: [
          ...state.answers.filter((a) => a.questionId !== question.id),
          answer,
        ],
      };
    }

    case "RETRY":
      return {
        ...state,
        status: "asking",
        selectedOptionId: null,
        identifiedObjectId: null,
        sequencePicks: [],
        lastCorrect: false,
      };

    case "NEXT": {
      const next = state.currentIndex + 1;
      if (next >= bank.questions.length) {
        return { ...state, status: "complete", currentIndex: next - 1, round: state.round + 1 };
      }
      return {
        ...state,
        currentIndex: next,
        status: "asking",
        selectedOptionId: null,
        identifiedObjectId: null,
        sequencePicks: [],
        lastCorrect: false,
        round: state.round + 1,
      };
    }

    case "RESTART":
      return { ...createVivaState(bank), round: state.round + 1 };

    default:
      return state;
  }
}

/* ------------------------------------------------------------- Scoring */

/**
 * EDUCATIONAL thresholds used only to label a completed viva's band.
 * These are local teaching bands, NOT an official university, PCI or other
 * accrediting standard. They are kept in one place so they can be changed.
 */
export const EDUCATIONAL_MASTERY_THRESHOLDS = {
  MASTERED: 90,
  UNDERSTOOD: 70,
  DEVELOPING: 50,
} as const;

export type MasteryStatus =
  | "NEEDS REVIEW"
  | "DEVELOPING"
  | "UNDERSTOOD"
  | "MASTERED";

/** Mastery is withheld until every assigned question has been answered. */
export const NOT_YET_EVALUATED = "NOT YET EVALUATED" as const;
export type MasteryOutcome = MasteryStatus | typeof NOT_YET_EVALUATED;

/** NOT_STARTED: nothing answered. INCOMPLETE: some answered. COMPLETE: all answered. */
export type VivaCompletion = "NOT_STARTED" | "INCOMPLETE" | "COMPLETE";

export type ConceptOutcomeStatus =
  | "DEMONSTRATED"
  | "NEEDS REVIEW"
  | typeof NOT_YET_EVALUATED;

export interface ConceptOutcome {
  concept: string;
  assigned: number;
  answered: number;
  /** First-attempt correct answers for this concept. */
  firstCorrect: number;
  /** First-attempt incorrect answers for this concept. */
  firstIncorrect: number;
  status: ConceptOutcomeStatus;
}

export interface VivaScore {
  /** Questions assigned by the bank. */
  assigned: number;
  /** Unique assigned questions with at least one answer. */
  answered: number;
  unanswered: number;
  /** First-attempt correct, over unique questions. */
  correct: number;
  /** First-attempt incorrect, over unique questions. */
  incorrect: number;
  /** Questions missed first time and answered correctly on a retry. */
  resolvedAfterRetry: number;
  /** Extra submissions beyond the first, across all questions. */
  reattempts: number;
  /** answered ÷ assigned, as a percentage. */
  coverage: number;
  /** First-attempt correct ÷ answered, as a percentage. 0 when nothing answered. */
  accuracy: number;
  completion: VivaCompletion;
  /** Only set from a COMPLETE assessment; otherwise NOT YET EVALUATED. */
  mastery: MasteryOutcome;
  concepts: ConceptOutcome[];
  mastered: string[];
  needsReview: string[];
  unassessed: string[];
}

export function masteryFor(accuracy: number): MasteryStatus {
  if (accuracy >= EDUCATIONAL_MASTERY_THRESHOLDS.MASTERED) return "MASTERED";
  if (accuracy >= EDUCATIONAL_MASTERY_THRESHOLDS.UNDERSTOOD) return "UNDERSTOOD";
  if (accuracy >= EDUCATIONAL_MASTERY_THRESHOLDS.DEVELOPING) return "DEVELOPING";
  return "NEEDS REVIEW";
}

export const MASTERY_COLOUR: Record<MasteryOutcome, string> = {
  "NEEDS REVIEW": "#E05050",
  DEVELOPING: "#F0B24A",
  UNDERSTOOD: "#3ED9B0",
  MASTERED: "#17B47C",
  "NOT YET EVALUATED": "#8C8580",
};

export const COMPLETION_LABEL: Record<VivaCompletion, string> = {
  NOT_STARTED: "Not started",
  INCOMPLETE: "Incomplete",
  COMPLETE: "Complete",
};

/** Pure, duplicate-safe scoring. Answers are matched to bank questions by id;
 *  answers to unknown questions are ignored and each question counts once. */
export function scoreViva(bank: VivaBank, answers: VivaAnswer[]): VivaScore {
  const assigned = bank.questions.length;
  const byQuestion = new Map<string, VivaAnswer>();
  for (const a of answers) {
    if (bank.questions.some((q) => q.id === a.questionId)) {
      byQuestion.set(a.questionId, a);
    }
  }

  let correct = 0;
  let incorrect = 0;
  let resolvedAfterRetry = 0;
  let reattempts = 0;
  for (const a of byQuestion.values()) {
    if (a.firstCorrect) correct += 1;
    else incorrect += 1;
    if (!a.firstCorrect && a.latestCorrect) resolvedAfterRetry += 1;
    reattempts += Math.max(0, a.attempts - 1);
  }

  const answered = byQuestion.size;
  const unanswered = assigned - answered;
  const coverage = assigned > 0 ? (answered / assigned) * 100 : 0;
  const accuracy = answered > 0 ? (correct / answered) * 100 : 0;
  const completion: VivaCompletion =
    answered === 0 ? "NOT_STARTED" : answered === assigned ? "COMPLETE" : "INCOMPLETE";

  const concepts: ConceptOutcome[] = [];
  for (const concept of [...new Set(bank.questions.map((q) => q.concept))]) {
    const qs = bank.questions.filter((q) => q.concept === concept);
    const got = qs.map((q) => byQuestion.get(q.id)).filter(Boolean) as VivaAnswer[];
    const firstCorrect = got.filter((a) => a.firstCorrect).length;
    const firstIncorrect = got.length - firstCorrect;
    const status: ConceptOutcomeStatus =
      firstIncorrect > 0
        ? "NEEDS REVIEW"
        : got.length === qs.length
          ? "DEMONSTRATED"
          : NOT_YET_EVALUATED;
    concepts.push({
      concept,
      assigned: qs.length,
      answered: got.length,
      firstCorrect,
      firstIncorrect,
      status,
    });
  }

  return {
    assigned,
    answered,
    unanswered,
    correct,
    incorrect,
    resolvedAfterRetry,
    reattempts,
    coverage,
    accuracy,
    completion,
    mastery: completion === "COMPLETE" ? masteryFor(accuracy) : NOT_YET_EVALUATED,
    concepts,
    mastered: concepts.filter((c) => c.status === "DEMONSTRATED").map((c) => c.concept),
    needsReview: concepts.filter((c) => c.status === "NEEDS REVIEW").map((c) => c.concept),
    unassessed: concepts.filter((c) => c.status === NOT_YET_EVALUATED).map((c) => c.concept),
  };
}
