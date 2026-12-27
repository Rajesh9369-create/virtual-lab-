/* Tests for the typed curriculum register and the import validator.
 * Fixtures under tests/curriculum/fixtures are TEST DATA and are never loaded into the app. */
import {
  CURRICULUM_REGISTER,
  PRACTICAL_NOTE,
  REGISTER_SOURCE_DOCUMENTS,
  practicalCourses,
  registerCourses,
  registerExperiments,
} from "../../src/data/curriculumRegister";
import { validateImport, type ValidationContext } from "../../src/data/curriculumImport";
import { EXPERIMENTS } from "../../src/data/experiments";
import { CURRICULUM } from "../../src/data/curriculum";
import { BPHARM_SUBJECTS } from "../../src/data/bpharm";
import baseFixture from "./fixtures/base-entry.json";

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) {
    pass += 1;
    console.log(`PASS  ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL  ${name}${detail ? `  — ${detail}` : ""}`);
  }
};

const bp = CURRICULUM_REGISTER.find((p) => p.id === "bpharm")!;
const pd = CURRICULUM_REGISTER.find((p) => p.id === "pharmd")!;
const bpEdition = bp.editions.find((e) => e.id === "bpharm-2016-17")!;
const nepEdition = bp.editions.find((e) => e.id === "bpharm-2026-nep")!;

// ---- B.Pharm 2016-17 structure ----
const bpCourses = bpEdition.years.flatMap((y) => y.semesters.flatMap((s) => s.courses));
check("B.Pharm 2016-17 has 75 course rows", bpCourses.length === 75, `got ${bpCourses.length}`);
check("B.Pharm has 4 years and 8 semesters", bpEdition.years.length === 4 && bpEdition.years.every((y) => y.semesters.length === 2));
check(
  "every B.Pharm course sits in its printed semester",
  bpEdition.years.every((y) =>
    y.semesters.every((s) =>
      s.courses.every((c) => BPHARM_SUBJECTS.find((b) => b.code === c.code)?.semester === s.number)
    )
  )
);
const practicals = practicalCourses(CURRICULUM_REGISTER).filter((c) => c.id.startsWith("bpharm-2016-17"));
check("25 practical courses", practicals.length === 25, `got ${practicals.length}`);
check("practical courses carry zero experiment entries", practicals.every((c) => c.experiments.length === 0));
check(
  "practical courses carry the required note",
  practicals.every((c) => c.note === "Experiment list not yet obtained from the official syllabus." && c.note === PRACTICAL_NOTE)
);
check("theory courses carry no practical note", bpCourses.filter((c) => c.kind !== "practical").every((c) => c.note === null));
check("B.Pharm course codes are unique", new Set(bpCourses.map((c) => c.code)).size === bpCourses.length);
check("B.Pharm sourcePage is null (not captured)", bpCourses.every((c) => c.sourcePage === null));

// ---- 2026 NEP edition is an empty record ----
check("2026 NEP edition exists", !!nepEdition);
check("2026 NEP edition has no years and is marked source not obtained", nepEdition.years.length === 0 && nepEdition.sourceStatus === "SOURCE_NOT_OBTAINED");

// ---- Pharm.D ----
const pdCourses = pd.editions[0].years.flatMap((y) => y.semesters.flatMap((s) => s.courses));
check("Pharm.D keeps the 31 existing subjects", pdCourses.length === 31, `got ${pdCourses.length}`);
const appTopics = CURRICULUM.years.flatMap((y) => y.subjects.flatMap((s) => s.topics)).length;
check("Pharm.D topics remain in the app record set (124)", appTopics === 124, `got ${appTopics}`);
check("Pharm.D subjects are unverified", pdCourses.every((c) => c.sourceStatus === "UNVERIFIED"));
check("Pharm.D has zero practical entries", pdCourses.every((c) => c.experiments.length === 0) && practicalCourses(CURRICULUM_REGISTER).every((c) => !c.id.startsWith("pharmd")));

// ---- Programmes stay separate ----
const allIds = registerCourses(CURRICULUM_REGISTER).map((c) => c.id);
check("course ids are unique across programmes", new Set(allIds).size === allIds.length);
check("no B.Pharm course id appears under Pharm.D", pdCourses.every((c) => !c.id.startsWith("bpharm")));
check("no Pharm.D course is sourced from a B.Pharm document", pdCourses.every((c) => c.sourceDocumentId !== "pci-bpharm-2016-17"));
check("register has 0 experiment entries", registerExperiments(CURRICULUM_REGISTER).length === 0);

// ---- Validator fixtures ----
const ctx: ValidationContext = {
  courseCodes: new Set(registerCourses(CURRICULUM_REGISTER).map((c) => c.code).filter((c): c is string => !!c)),
  sourceDocumentIds: new Set(REGISTER_SOURCE_DOCUMENTS.map((d) => d.id)),
  existingIds: new Set(),
  existingCodes: new Set(),
  appExperimentIds: new Set(EXPERIMENTS.map((e) => e.id)),
};
type Entry = Record<string, unknown>;
const base = (baseFixture as { entries: Entry[] }).entries[0];
const doc = (...entries: Entry[]) => ({ format: "pvl-curriculum-import/1", entries });
const rules = (r: ReturnType<typeof validateImport>) => r.issues.map((i) => i.rule);

check("valid unverified entry is accepted", validateImport(doc({ ...base }), ctx).ok);

check(
  "missing source is rejected",
  rules(validateImport(doc({ ...base, sourceDocumentId: undefined }), ctx)).includes("missing-source")
);
check(
  "unknown source document is rejected",
  rules(validateImport(doc({ ...base, sourceDocumentId: "not-a-doc" }), ctx)).includes("missing-source")
);

check(
  "duplicate id within an import is rejected",
  rules(validateImport(doc({ ...base }, { ...base, code: "TEST-EXP-002" }), ctx)).includes("duplicate-id")
);
check(
  "duplicate code within an import is rejected",
  rules(validateImport(doc({ ...base }, { ...base, id: "test-entry-002" }), ctx)).includes("duplicate-code")
);
check(
  "id already in the register is rejected",
  rules(validateImport(doc({ ...base }), { ...ctx, existingIds: new Set(["test-entry-001"]) })).includes("duplicate-id")
);

const verified = { ...base, verification: "VERIFIED", reviewer: "Test Reviewer", reviewDate: "2026-12-27", sourcePage: "p. 1" };
check("VERIFIED with page, reviewer and date is accepted", validateImport(doc(verified), ctx).ok);
check(
  "VERIFIED without a source page is rejected",
  rules(validateImport(doc({ ...verified, sourcePage: null }), ctx)).includes("verified-page")
);
check(
  "VERIFIED without a reviewer is rejected",
  rules(validateImport(doc({ ...verified, reviewer: null }), ctx)).includes("verified-reviewer")
);
check(
  "VERIFIED without a review date is rejected",
  rules(validateImport(doc({ ...verified, reviewDate: null }), ctx)).includes("verified-date")
);
check(
  "a review date that is not ISO is rejected",
  rules(validateImport(doc({ ...verified, reviewDate: "27/12/2026" }), ctx)).includes("verified-date")
);

check(
  "unknown parent course is rejected",
  rules(validateImport(doc({ ...base, parentCourseCode: "BP999T" }), ctx)).includes("parent-course")
);

check(
  "mapping to a non-existent app experiment is rejected",
  rules(validateImport(doc({ ...verified, linkedAppExperimentId: "exp-does-not-exist" }), ctx)).includes("mapping")
);
check(
  "mapping to a real app experiment on a VERIFIED entry is accepted",
  validateImport(doc({ ...verified, linkedAppExperimentId: "exp-acid-base-titration" }), ctx).ok
);
check(
  "mapping on an unverified entry is rejected",
  rules(validateImport(doc({ ...base, linkedAppExperimentId: "exp-acid-base-titration" }), ctx)).includes("mapping")
);

check("wrong format string is rejected", rules(validateImport({ format: "other", entries: [] }, ctx)).includes("format"));
check("missing entries array is rejected", rules(validateImport({ format: "pvl-curriculum-import/1" }, ctx)).includes("format"));

// ---- Fixtures are test data, never app data ----
check("fixture is marked as test data", (baseFixture as { _testData?: boolean })._testData === true);

console.log(`\n${pass}/${pass + fail} passed`);
if (fail > 0) process.exit(1);
