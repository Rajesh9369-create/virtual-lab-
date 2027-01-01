/**
 * B.PHARM CURRICULUM — academic records and navigation structure
 * ---------------------------------------------------------------
 * Source (verified by reading the document, not by search snippet):
 *   Pharmacy Council of India — "Rules & Syllabus for the Bachelor of
 *   Pharmacy (B. Pharm) Course", framed under Regulations 6, 7 & 8 of the
 *   B. Pharm course regulations 2014, Final Scheme & Syllabus implemented
 *   from the 2016-17 academic session.
 *   https://pci.gov.in/documents/1277/Syllabus_B_Pharm_Y4DhvIW.pdf
 *   Tables I–VIII (course of study), Table IX (credit distribution),
 *   Table X (assessment scheme), Chapter I §§1–11.
 *
 * NOT YET VERIFIED
 *   The "Syllabus Bachelor of Pharmacy (B. Pharm) (2026) as per NEP 2020"
 *   (https://pci.gov.in/documents/1455/B.Pharm_Syllabus_2026-_NEP2020_compressed.pdf)
 *   returned HTTP 500 when accessed. Its applicability to any academic
 *   session is therefore unconfirmed. Records here must not be presented
 *   as the current curriculum until that document is examined.
 *
 * Practical experiment lists are NOT in this record set. No experiment is
 * linked to any B.Pharm practical until its list is verified. Nothing here
 * invents a practical number, experiment name or credit.
 */

export type BpKind =
  | "theory"
  | "practical"
  | "practice-school"
  | "project"
  | "elective";

export type BpVerification =
  | "SOURCE_VERIFIED_2016_17"
  | "PENDING_EDITION";

export interface BpSourceRef {
  document: string;
  url: string;
  /** Table reference in the source document. */
  table: string;
  /** Page number in the PDF. Not captured by the reader; stated honestly. */
  page: string;
  verification: BpVerification;
  /** Applicability to a given academic session, stated separately. */
  applicability: string;
}

export interface BpSubject {
  /** Unique across programmes: always starts with "bp-". */
  id: string;
  /** Official course code exactly as printed in the source. */
  code: string;
  /** Official name as printed in the source table (Table I–VIII). */
  name: string;
  kind: BpKind;
  /** 1–8 */
  semester: number;
  /** Instruction hours per week, as printed. */
  hours: string;
  /** Tutorial hours per week, as printed ("-" when none). */
  tutorial: string;
  /** Credit points as printed. Null where the source gives none. */
  credits: number | null;
  /** Shown when the source qualifies the credit figure. */
  creditNote?: string;
  /** Marked * in the source: college-level (non-university) examination. */
  nue?: boolean;
  /** Code of the paired practical course, where the source names one. */
  pairedCode?: string;
  source: BpSourceRef;
}

const DOC = "PCI — Rules & Syllabus for the B. Pharm course (2016-17 scheme)";
const URL = "https://pci.gov.in/documents/1277/Syllabus_B_Pharm_Y4DhvIW.pdf";
const APPLIES =
  "Applicable to the 2016-17 scheme. Applicability to the current academic session is not confirmed; the 2026 NEP 2020 edition is unverified.";

const src = (table: string): BpSourceRef => ({
  document: DOC,
  url: URL,
  table,
  page: "Not captured by the reader",
  verification: "SOURCE_VERIFIED_2016_17",
  applicability: APPLIES,
});

type Row = [
  code: string,
  name: string,
  kind: BpKind,
  semester: number,
  hours: string,
  tutorial: string,
  credits: number | null,
  pairedCode?: string,
  extra?: { nue?: boolean; creditNote?: string }
];

const id = (code: string) => `bp-${code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

/* Rows transcribed from Tables I–VIII of the source document. */
const ROWS: { table: string; rows: Row[] }[] = [
  {
    table: "Table-I (Semester I)",
    rows: [
      ["BP101T", "Human Anatomy and Physiology I – Theory", "theory", 1, "3", "1", 4, "BP107P"],
      ["BP102T", "Pharmaceutical Analysis I – Theory", "theory", 1, "3", "1", 4, "BP108P"],
      ["BP103T", "Pharmaceutics I – Theory", "theory", 1, "3", "1", 4, "BP109P"],
      ["BP104T", "Pharmaceutical Inorganic Chemistry – Theory", "theory", 1, "3", "1", 4, "BP110P"],
      ["BP105T", "Communication Skills – Theory", "theory", 1, "2", "-", 2, undefined, { nue: true }],
      ["BP106RBT / BP106RMT", "Remedial Biology / Remedial Mathematics – Theory", "theory", 1, "2", "-", 2, undefined, { nue: true }],
      ["BP107P", "Human Anatomy and Physiology – Practical", "practical", 1, "4", "-", 2],
      ["BP108P", "Pharmaceutical Analysis I – Practical", "practical", 1, "4", "-", 2],
      ["BP109P", "Pharmaceutics I – Practical", "practical", 1, "4", "-", 2],
      ["BP110P", "Pharmaceutical Inorganic Chemistry – Practical", "practical", 1, "4", "-", 2],
      ["BP111P", "Communication Skills – Practical", "practical", 1, "2", "-", 1, undefined, { nue: true }],
      ["BP112RBP", "Remedial Biology – Practical", "practical", 1, "2", "-", 1, undefined, { nue: true }],
    ],
  },
  {
    table: "Table-II (Semester II)",
    rows: [
      ["BP201T", "Human Anatomy and Physiology II – Theory", "theory", 2, "3", "1", 4, "BP207P"],
      ["BP202T", "Pharmaceutical Organic Chemistry I – Theory", "theory", 2, "3", "1", 4, "BP208P"],
      ["BP203T", "Biochemistry – Theory", "theory", 2, "3", "1", 4, "BP209P"],
      ["BP204T", "Pathophysiology – Theory", "theory", 2, "3", "1", 4],
      ["BP205T", "Computer Applications in Pharmacy – Theory", "theory", 2, "3", "-", 3, "BP210P", { nue: true }],
      ["BP206T", "Environmental Sciences – Theory", "theory", 2, "3", "-", 3, undefined, { nue: true }],
      ["BP207P", "Human Anatomy and Physiology II – Practical", "practical", 2, "4", "-", 2],
      ["BP208P", "Pharmaceutical Organic Chemistry I – Practical", "practical", 2, "4", "-", 2],
      ["BP209P", "Biochemistry – Practical", "practical", 2, "4", "-", 2],
      ["BP210P", "Computer Applications in Pharmacy – Practical", "practical", 2, "2", "-", 1, undefined, { nue: true }],
    ],
  },
  {
    table: "Table-III (Semester III)",
    rows: [
      ["BP301T", "Pharmaceutical Organic Chemistry II – Theory", "theory", 3, "3", "1", 4, "BP305P"],
      ["BP302T", "Physical Pharmaceutics I – Theory", "theory", 3, "3", "1", 4, "BP306P"],
      ["BP303T", "Pharmaceutical Microbiology – Theory", "theory", 3, "3", "1", 4, "BP307P"],
      ["BP304T", "Pharmaceutical Engineering – Theory", "theory", 3, "3", "1", 4, "BP308P"],
      ["BP305P", "Pharmaceutical Organic Chemistry II – Practical", "practical", 3, "4", "-", 2],
      ["BP306P", "Physical Pharmaceutics I – Practical", "practical", 3, "4", "-", 2],
      ["BP307P", "Pharmaceutical Microbiology – Practical", "practical", 3, "4", "-", 2],
      ["BP308P", "Pharmaceutical Engineering – Practical", "practical", 3, "4", "-", 2],
    ],
  },
  {
    table: "Table-IV (Semester IV)",
    rows: [
      ["BP401T", "Pharmaceutical Organic Chemistry III – Theory", "theory", 4, "3", "1", 4],
      ["BP402T", "Medicinal Chemistry I – Theory", "theory", 4, "3", "1", 4, "BP406P"],
      ["BP403T", "Physical Pharmaceutics II – Theory", "theory", 4, "3", "1", 4, "BP407P"],
      ["BP404T", "Pharmacology I – Theory", "theory", 4, "3", "1", 4, "BP408P"],
      ["BP405T", "Pharmacognosy and Phytochemistry I – Theory", "theory", 4, "3", "1", 4, "BP409P"],
      ["BP406P", "Medicinal Chemistry I – Practical", "practical", 4, "4", "-", 2],
      ["BP407P", "Physical Pharmaceutics II – Practical", "practical", 4, "4", "-", 2],
      ["BP408P", "Pharmacology I – Practical", "practical", 4, "4", "-", 2],
      ["BP409P", "Pharmacognosy and Phytochemistry I – Practical", "practical", 4, "4", "-", 2],
    ],
  },
  {
    table: "Table-V (Semester V)",
    rows: [
      ["BP501T", "Medicinal Chemistry II – Theory", "theory", 5, "3", "1", 4],
      ["BP502T", "Industrial Pharmacy I – Theory", "theory", 5, "3", "1", 4, "BP506P"],
      ["BP503T", "Pharmacology II – Theory", "theory", 5, "3", "1", 4, "BP507P"],
      ["BP504T", "Pharmacognosy and Phytochemistry II – Theory", "theory", 5, "3", "1", 4, "BP508P"],
      ["BP505T", "Pharmaceutical Jurisprudence – Theory", "theory", 5, "3", "1", 4],
      ["BP506P", "Industrial Pharmacy I – Practical", "practical", 5, "4", "-", 2],
      ["BP507P", "Pharmacology II – Practical", "practical", 5, "4", "-", 2],
      ["BP508P", "Pharmacognosy and Phytochemistry II – Practical", "practical", 5, "4", "-", 2],
    ],
  },
  {
    table: "Table-VI (Semester VI)",
    rows: [
      ["BP601T", "Medicinal Chemistry III – Theory", "theory", 6, "3", "1", 4, "BP607P"],
      ["BP602T", "Pharmacology III – Theory", "theory", 6, "3", "1", 4, "BP608P"],
      ["BP603T", "Herbal Drug Technology – Theory", "theory", 6, "3", "1", 4, "BP609P"],
      ["BP604T", "Biopharmaceutics and Pharmacokinetics – Theory", "theory", 6, "3", "1", 4],
      ["BP605T", "Pharmaceutical Biotechnology – Theory", "theory", 6, "3", "1", 4],
      ["BP606T", "Quality Assurance – Theory", "theory", 6, "3", "1", 4],
      ["BP607P", "Medicinal Chemistry III – Practical", "practical", 6, "4", "-", 2],
      ["BP608P", "Pharmacology III – Practical", "practical", 6, "4", "-", 2],
      ["BP609P", "Herbal Drug Technology – Practical", "practical", 6, "4", "-", 2],
    ],
  },
  {
    table: "Table-VII (Semester VII)",
    rows: [
      ["BP701T", "Instrumental Methods of Analysis – Theory", "theory", 7, "3", "1", 4, "BP705P"],
      ["BP702T", "Industrial Pharmacy II – Theory", "theory", 7, "3", "1", 4],
      ["BP703T", "Pharmacy Practice – Theory", "theory", 7, "3", "1", 4],
      ["BP704T", "Novel Drug Delivery System – Theory", "theory", 7, "3", "1", 4],
      ["BP705P", "Instrumental Methods of Analysis – Practical", "practical", 7, "4", "-", 2],
      ["BP706PS", "Practice School", "practice-school", 7, "12", "-", 6, undefined, { nue: true }],
    ],
  },
  {
    table: "Table-VIII (Semester VIII)",
    rows: [
      ["BP801T", "Biostatistics and Research Methodology", "theory", 8, "3", "1", 4],
      ["BP802T", "Social and Preventive Pharmacy", "theory", 8, "3", "1", 4],
      ["BP803ET", "Pharma Marketing Management", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP804ET", "Pharmaceutical Regulatory Science", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP805ET", "Pharmacovigilance", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP806ET", "Quality Control and Standardization of Herbals", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP807ET", "Computer Aided Drug Design", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP808ET", "Cell and Molecular Biology", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP809ET", "Cosmetic Science", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP810ET", "Experimental Pharmacology", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP811ET", "Advanced Instrumentation Techniques", "elective", 8, "3 + 3", "1 + 1", 8, undefined, { creditNote: "Elective. Source gives 4 + 4 = 8 credits." }],
      ["BP812ET", "Dietary Supplements and Nutraceuticals", "elective", 8, "Not stated", "Not stated", null, undefined, { creditNote: "Source row is blank for hours and credits. Not stated." }],
      ["BP813PW", "Project Work", "project", 8, "12", "-", 6],
    ],
  },
];

export const BPHARM_SUBJECTS: BpSubject[] = ROWS.flatMap(({ table, rows }) =>
  rows.map(
    ([code, name, kind, semester, hours, tutorial, credits, pairedCode, extra]) => ({
      id: id(code),
      code,
      name,
      kind,
      semester,
      hours,
      tutorial,
      credits,
      creditNote: extra?.creditNote,
      nue: extra?.nue,
      pairedCode,
      source: src(table),
    })
  )
);

/** Semester credit totals exactly as printed in Table IX. */
export const BPHARM_SEMESTER_CREDITS: Record<number, string> = {
  1: "27 / 29 / 30 (depends on the remedial course taken)",
  2: "29",
  3: "26",
  4: "28",
  5: "26",
  6: "26",
  7: "24",
  8: "22",
};

/**
 * Source inconsistencies. Recorded, not corrected: the course tables and the
 * credit summary in the same document disagree for these semesters.
 */
export const BPHARM_CREDIT_DISCREPANCIES: { semester: number; detail: string }[] = [
  {
    semester: 3,
    detail: "Table-III totals 24 credits; Table-IX states 26.",
  },
  {
    semester: 6,
    detail: "Table-VI totals 30 credits; Table-IX states 26.",
  },
];

export const BPHARM_MINIMUM_CREDITS = {
  value: 208,
  note: "Chapter I §7.2 states 208; Table IX states 209 / 211 / 212 including extracurricular credits. Both are recorded as stated.",
};

export interface BpYear {
  number: number;
  label: string;
  semesters: number[];
}

/** Four academic years, two semesters each. */
export const BPHARM_YEARS: BpYear[] = [
  { number: 1, label: "First Year", semesters: [1, 2] },
  { number: 2, label: "Second Year", semesters: [3, 4] },
  { number: 3, label: "Third Year", semesters: [5, 6] },
  { number: 4, label: "Fourth Year", semesters: [7, 8] },
];

export const ROMAN: Record<number, string> = {
  1: "I", 2: "II", 3: "III", 4: "IV", 5: "V", 6: "VI", 7: "VII", 8: "VIII",
};

export function bpSubjectsForSemester(semester: number): BpSubject[] {
  return BPHARM_SUBJECTS.filter((s) => s.semester === semester);
}

export function bpSubjectByRouteCode(routeCode: string): BpSubject | null {
  return BPHARM_SUBJECTS.find((s) => s.id === `bp-${routeCode}`) ?? null;
}

/** Route slug for a subject: the lowercase code, slashes stripped. */
export function bpRouteCode(subject: BpSubject): string {
  return subject.id.replace(/^bp-/, "");
}

export function bpPairedSubject(subject: BpSubject): BpSubject | null {
  if (!subject.pairedCode) return null;
  return BPHARM_SUBJECTS.find((s) => s.code === subject.pairedCode) ?? null;
}

/** The subject's counterpart that it pairs with, in either direction. */
export function bpCounterpart(subject: BpSubject): BpSubject | null {
  const forward = bpPairedSubject(subject);
  if (forward) return forward;
  return (
    BPHARM_SUBJECTS.find((s) => s.pairedCode === subject.code) ?? null
  );
}
