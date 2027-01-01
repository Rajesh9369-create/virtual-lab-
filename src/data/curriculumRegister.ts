/**
 * TYPED CURRICULUM REGISTER
 * -------------------------
 * Hierarchy: programme → curriculum edition → year → semester (where
 * applicable) → course/subject → practical course → experiment entry.
 *
 * This module only restates records that already exist in the app
 * (`bpharm.ts` for B.Pharm 2016-17 and `curriculum.ts` for Pharm.D). It adds
 * no experiment, mapping, quantity, procedure or reference.
 *
 * Rules enforced by the data here and by `curriculumImport.ts`:
 * - Programmes are kept separate. No course is shared between them.
 * - A practical course is a `kind: "practical"` course. It carries zero
 *   experiment entries until an official list is captured.
 * - An experiment entry is never shown as verified without a source page,
 *   a reviewer and a review date.
 * - `linkedAppExperimentId` stays null unless a real, reviewed mapping exists.
 */

import { BPHARM_SUBJECTS, BPHARM_YEARS, type BpSubject } from "./bpharm";
import { CURRICULUM } from "./curriculum";

export type RegisterProgrammeId = "bpharm" | "pharmd";

export type VerificationStatus =
  | "VERIFIED"
  | "SOURCE VERIFICATION REQUIRED"
  | "FACULTY REVIEW REQUIRED";

export type ImplementationStatus = "PLANNED" | "AVAILABLE";

/** Whether the official source edition was opened and read. */
export type EditionSourceStatus =
  | "SOURCE_VERIFIED"
  | "SOURCE_NOT_OBTAINED"
  | "UNVERIFIED";

export type CourseKind =
  | "theory"
  | "practical"
  | "practice-school"
  | "project"
  | "elective"
  | "subject";

export interface RegisterSourceDocument {
  id: string;
  programme: RegisterProgrammeId;
  title: string;
  url: string | null;
  /** The document was opened and read in this series. */
  opened: boolean;
}

export interface RegisterExperiment {
  id: string;
  code: string;
  title: string;
  parentCourseCode: string;
  sourceDocumentId: string;
  /** Null when the page was not captured. */
  sourcePage: string | null;
  verification: VerificationStatus;
  reviewer: string | null;
  /** ISO date (YYYY-MM-DD). Null until reviewed. */
  reviewDate: string | null;
  engineCategory: string | null;
  implementation: ImplementationStatus;
  /** Null unless a real, reviewed mapping exists. */
  linkedAppExperimentId: string | null;
}

export interface RegisterCourse {
  id: string;
  /** Official code as printed, or null where the source has none. */
  code: string | null;
  title: string;
  kind: CourseKind;
  sourceDocumentId: string;
  sourcePage: string | null;
  /** Course-level source state for the record itself. */
  sourceStatus: EditionSourceStatus;
  /** Note shown with the course. Required on practical courses with no entries. */
  note: string | null;
  experiments: RegisterExperiment[];
}

export interface RegisterSemester {
  id: string;
  /** 1–8 for B.Pharm. Null where the programme has no semesters. */
  number: number | null;
  courses: RegisterCourse[];
}

export interface RegisterYear {
  id: string;
  number: number;
  label: string;
  semesters: RegisterSemester[];
}

export interface RegisterEdition {
  id: string;
  programme: RegisterProgrammeId;
  label: string;
  sourceStatus: EditionSourceStatus;
  note: string;
  years: RegisterYear[];
}

export interface RegisterProgramme {
  id: RegisterProgrammeId;
  label: string;
  editions: RegisterEdition[];
}

export const PRACTICAL_NOTE =
  "Experiment list not yet obtained from the official syllabus.";

export const REGISTER_SOURCE_DOCUMENTS: RegisterSourceDocument[] = [
  {
    id: "pci-bpharm-2016-17",
    programme: "bpharm",
    title:
      "Rules & Syllabus for the Bachelor of Pharmacy (B. Pharm) Course — Final Scheme & Syllabus from 2016-17",
    url: "https://pci.gov.in/documents/1277/Syllabus_B_Pharm_Y4DhvIW.pdf",
    opened: true,
  },
  {
    id: "pci-bpharm-2026-nep",
    programme: "bpharm",
    title: "Syllabus Bachelor of Pharmacy (B. Pharm) (2026) as per NEP 2020",
    url: null,
    opened: false,
  },
  {
    id: "app-pharmd-record-set",
    programme: "pharmd",
    title: "Current app Pharm.D record set (source edition not verified)",
    url: null,
    opened: false,
  },
];

const BP_EDITION_2016 = "bpharm-2016-17";
const BP_DOC_2016 = "pci-bpharm-2016-17";

function kindOf(kind: BpSubject["kind"]): CourseKind {
  return kind;
}

function bpharmCourse(s: BpSubject): RegisterCourse {
  const isPractical = s.kind === "practical";
  return {
    id: `${BP_EDITION_2016}-${s.code}`,
    code: s.code,
    title: s.name,
    kind: kindOf(s.kind),
    sourceDocumentId: BP_DOC_2016,
    sourcePage: null,
    sourceStatus: "SOURCE_VERIFIED",
    note: isPractical ? PRACTICAL_NOTE : null,
    experiments: [],
  };
}

const bpharmYears: RegisterYear[] = BPHARM_YEARS.map((y) => ({
  id: `${BP_EDITION_2016}-year-${y.number}`,
  number: y.number,
  label: y.label,
  semesters: y.semesters.map((sem) => ({
    id: `${BP_EDITION_2016}-sem-${sem}`,
    number: sem,
    courses: BPHARM_SUBJECTS.filter((s) => s.semester === sem).map(bpharmCourse),
  })),
}));

/**
 * Pharm.D: the existing app subjects and their topics are kept as they are.
 * Each subject is marked unverified and has no practical entries.
 */
const pharmdYears: RegisterYear[] = CURRICULUM.years.map((y) => ({
  id: `pharmd-year-${y.number}`,
  number: y.number,
  label: y.label,
  semesters: [
    {
      id: `pharmd-year-${y.number}-all`,
      number: null,
      courses: y.subjects.map((s) => ({
        id: `pharmd-${s.id}`,
        code: null,
        title: s.name,
        kind: "subject" as const,
        sourceDocumentId: "app-pharmd-record-set",
        sourcePage: null,
        sourceStatus: "UNVERIFIED" as const,
        note: `Source unverified: ${s.topics.length} topic(s) in the app record set. Pending verification against the official PCI Pharm.D Regulations.`,
        experiments: [],
      })),
    },
  ],
}));

export const CURRICULUM_REGISTER: RegisterProgramme[] = [
  {
    id: "bpharm",
    label: "B.Pharm",
    editions: [
      {
        id: BP_EDITION_2016,
        programme: "bpharm",
        label: "2016-17 scheme (Final Scheme & Syllabus)",
        sourceStatus: "SOURCE_VERIFIED",
        note: "75 course rows from the official course-of-study tables (Tables I–VIII). Experiment lists not yet obtained.",
        years: bpharmYears,
      },
      {
        id: "bpharm-2026-nep",
        programme: "bpharm",
        label: "2026 syllabus as per NEP 2020",
        sourceStatus: "SOURCE_NOT_OBTAINED",
        note: "Source not obtained. No courses recorded.",
        years: [],
      },
    ],
  },
  {
    id: "pharmd",
    label: "Pharm.D",
    editions: [
      {
        id: "pharmd-app-record-set",
        programme: "pharmd",
        label: "Current app record set",
        sourceStatus: "UNVERIFIED",
        note: "Subjects and topics as held in the app. Source edition not verified. No practical entries.",
        years: pharmdYears,
      },
    ],
  },
];

/** Every course in the register, in order. */
export function registerCourses(
  register: RegisterProgramme[] = CURRICULUM_REGISTER
): RegisterCourse[] {
  return register.flatMap((p) =>
    p.editions.flatMap((e) =>
      e.years.flatMap((y) => y.semesters.flatMap((s) => s.courses))
    )
  );
}

/** Practical courses only (kind "practical"). */
export function practicalCourses(
  register: RegisterProgramme[] = CURRICULUM_REGISTER
): RegisterCourse[] {
  return registerCourses(register).filter((c) => c.kind === "practical");
}

/** All experiment entries in the register. Currently none are recorded. */
export function registerExperiments(
  register: RegisterProgramme[] = CURRICULUM_REGISTER
): RegisterExperiment[] {
  return registerCourses(register).flatMap((c) => c.experiments);
}
