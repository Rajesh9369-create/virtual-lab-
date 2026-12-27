import { useContext, useEffect, type ReactNode } from "react";
import {
  BPHARM_CREDIT_DISCREPANCIES,
  BPHARM_SEMESTER_CREDITS,
  BPHARM_YEARS,
  ROMAN,
  type BpSubject,
  bpCounterpart,
  bpRouteCode,
  bpSubjectByRouteCode,
  bpSubjectsForSemester,
} from "../data/bpharm";
import { environmentForSubject } from "../data/subjectEnvironments";
import ProgrammeSwitch from "../components/programme/ProgrammeSwitch";
import SubjectEnvironmentHero from "../components/subject/environment/SubjectEnvironmentHero";
import { recordEvent } from "../progress/store";
import { ProgressScopeContext } from "../progress/scope";

const KIND_LABEL: Record<BpSubject["kind"], string> = {
  theory: "Theory",
  practical: "Practical",
  "practice-school": "Practice school",
  project: "Project work",
  elective: "Elective (theory)",
};

const LABEL = "font-mono text-[10px] uppercase tracking-[0.22em] text-smoke";
const CARD =
  "rounded-2xl border border-clay bg-bone p-5 transition-colors duration-300 hover:border-ink";

type Crumb = { label: string; href?: string };

/** Shown on every B.Pharm page that presents the 2016-17 scheme. */
const EDITION_LINE = "Edition: 2016-17 scheme. Applicability to current admission batches not confirmed.";

function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-8">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.18em] text-smoke">
        {items.map((c, i) => (
          <li key={`${c.label}-${i}`} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">→</span>}
            {c.href ? (
              <a href={c.href} className="underline-offset-4 hover:text-ink hover:underline">
                {c.label}
              </a>
            ) : (
              <span className="text-ink" aria-current="page">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Hero({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return (
    <header className="pb-6 pt-12 lg:pt-20">
      <p className={LABEL}>{eyebrow}</p>
      <h1 className="mt-5 max-w-3xl text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink [text-wrap:balance] sm:text-5xl">
        {title}
        <span className="text-ember">.</span>
      </h1>
      <p className="mt-5 max-w-xl text-base leading-relaxed text-smoke">{copy}</p>
    </header>
  );
}

function StatusNote() {
  return (
    <p className="mt-6 max-w-2xl border-l-2 border-clay pl-5 text-xs leading-relaxed text-smoke">
      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ember-deep">
        Source status
      </span>{" "}
      Semester structure and credits are taken from the PCI B.Pharm scheme
      implemented from 2016-17. The 2026 NEP 2020 syllabus could not be
      accessed, so its applicability is pending. Practical experiment lists are
      not yet verified, and no experiment is linked to a B.Pharm course.{" "}
      {EDITION_LINE}
    </p>
  );
}

function ProgrammeHome() {
  return (
    <>
      <Hero
        eyebrow="B.Pharm · Bachelor of Pharmacy"
        title="Eight Semesters. Four Years"
        copy="The B.Pharm programme, organised by year and semester. Each course opens with its official code, its credits as stated in the source, and that source."
      />
      <ProgrammeSwitch current="bpharm" />
      <StatusNote />
      <div className="mt-12 grid gap-4 sm:grid-cols-2">
        {BPHARM_YEARS.map((y) => (
          <a key={y.number} href={`#/bpharm/year/${y.number}`} className={CARD}>
            <span className={LABEL}>Year {String(y.number).padStart(2, "0")}</span>
            <span className="mt-2 block text-xl font-semibold text-ink">{y.label}</span>
            <span className="mt-2 block text-sm text-smoke">
              Semesters {y.semesters.map((s) => ROMAN[s]).join(" and ")}
            </span>
          </a>
        ))}
      </div>
    </>
  );
}

function YearPage({ number }: { number: number }) {
  const year = BPHARM_YEARS.find((y) => y.number === number);
  if (!year) return <Missing />;
  return (
    <>
      <Breadcrumb
        items={[
          { label: "B.Pharm", href: "#/bpharm" },
          { label: year.label },
        ]}
      />
      <Hero
        eyebrow={`Year ${String(year.number).padStart(2, "0")} · B.Pharm`}
        title={year.label}
        copy={`Choose a semester to see its courses. ${EDITION_LINE}`}
      />
      <ProgrammeSwitch current="bpharm" />
      <div className="mt-12 grid gap-4 sm:grid-cols-2">
        {year.semesters.map((s) => (
          <a key={s} href={`#/bpharm/year/${number}/semester/${s}`} className={CARD}>
            <span className={LABEL}>Semester {ROMAN[s]}</span>
            <span className="mt-2 block text-xl font-semibold text-ink">
              {bpSubjectsForSemester(s).length} courses
            </span>
            <span className="mt-2 block text-sm text-smoke">
              Credits as printed: {BPHARM_SEMESTER_CREDITS[s]}
            </span>
          </a>
        ))}
      </div>
    </>
  );
}

function SemesterPage({ year, semester }: { year: number; semester: number }) {
  const yearRecord = BPHARM_YEARS.find((y) => y.number === year);
  if (!yearRecord || !yearRecord.semesters.includes(semester)) return <Missing />;
  const subjects = bpSubjectsForSemester(semester);
  const discrepancy = BPHARM_CREDIT_DISCREPANCIES.find((d) => d.semester === semester);
  return (
    <>
      <Breadcrumb
        items={[
          { label: "B.Pharm", href: "#/bpharm" },
          { label: yearRecord.label, href: `#/bpharm/year/${year}` },
          { label: `Semester ${ROMAN[semester]}` },
        ]}
      />
      <Hero
        eyebrow={`${yearRecord.label} · Semester ${ROMAN[semester]}`}
        title={`Semester ${ROMAN[semester]}`}
        copy={`${subjects.length} courses. Credits as printed in the source: ${BPHARM_SEMESTER_CREDITS[semester]}. ${EDITION_LINE}`}
      />
      {discrepancy && (
        <p className="mb-6 max-w-2xl border-l-2 border-ember pl-5 text-xs leading-relaxed text-smoke">
          Source inconsistency: {discrepancy.detail} Both are recorded as printed.
        </p>
      )}
      <ProgrammeSwitch current="bpharm" />
      <ul className="mt-12 divide-y divide-clay border-y border-clay">
        {subjects.map((s) => (
          <li key={s.id}>
            <a
              href={`#/bpharm/subject/${bpRouteCode(s)}`}
              className="grid gap-2 py-5 transition-colors hover:bg-sand/40 sm:grid-cols-[150px_1fr_auto] sm:items-center sm:gap-6"
            >
              <span className="font-mono text-[12px] tracking-[0.1em] text-ink">{s.code}</span>
              <span>
                <span className="block text-[15px] font-semibold text-ink">{s.name}</span>
                <span className="mt-1 block text-xs text-smoke">
                  {KIND_LABEL[s.kind]}
                  {s.nue ? " · College-level examination" : ""}
                  {s.semester === 8 && s.kind === "elective" ? " · Elective" : ""}
                </span>
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-smoke">
                {s.credits === null ? "Credits not stated" : `${s.credits} cr`}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function SubjectPage({ routeCode }: { routeCode: string }) {
  const subject = bpSubjectByRouteCode(routeCode);
  const env = subject ? environmentForSubject(subject.id) : null;
  const counterpart = subject ? bpCounterpart(subject) : null;

  const scope = useContext(ProgressScopeContext);
  useEffect(() => {
    if (!subject || !scope) return;
    recordEvent({
      scope,
      type: "subjectViewed",
      subjectId: subject.id,
      label: `Opened ${subject.code} ${subject.name}`,
    });
  }, [subject, scope]);

  if (!subject) return <Missing />;
  const yearRecord = BPHARM_YEARS.find((y) => y.semesters.includes(subject.semester));
  const isPractical = subject.kind === "practical";
  const isTheory = subject.kind === "theory" || subject.kind === "elective";

  return (
    <>
      <Breadcrumb
        items={[
          { label: "B.Pharm", href: "#/bpharm" },
          { label: yearRecord?.label ?? "Year", href: `#/bpharm/year/${yearRecord?.number ?? 1}` },
          {
            label: `Semester ${ROMAN[subject.semester]}`,
            href: `#/bpharm/year/${yearRecord?.number ?? 1}/semester/${subject.semester}`,
          },
          { label: subject.code },
        ]}
      />
      <Hero
        eyebrow={`${subject.code} · ${KIND_LABEL[subject.kind]}`}
        title={subject.name}
        copy={`Semester ${ROMAN[subject.semester]} of the B.Pharm programme. ${EDITION_LINE}`}
      />
      {env && (
        <div className="mb-10">
          <SubjectEnvironmentHero env={env} linked={[]} />
        </div>
      )}
      <ProgrammeSwitch current="bpharm" />

      <dl className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-clay bg-clay sm:grid-cols-2">
        {[
          ["Programme", "B.Pharm"],
          ["Semester", `${ROMAN[subject.semester]}`],
          ["Official code", subject.code],
          ["Type", KIND_LABEL[subject.kind]],
          ["Hours per week", subject.hours],
          ["Tutorial hours", subject.tutorial],
          ["Credits", subject.credits === null ? "Not stated in source" : String(subject.credits)],
          ["Source table", subject.source.table],
          ["Verification", "Verified against the 2016-17 scheme"],
          ["Applicability", "Current session not confirmed"],
        ].map(([k, v]) => (
          <div key={k} className="bg-bone p-4">
            <dt className={LABEL}>{k}</dt>
            <dd className="mt-1 text-[15px] text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {subject.creditNote && (
        <p className="mt-4 text-xs leading-relaxed text-smoke">{subject.creditNote}</p>
      )}
      {subject.nue && (
        <p className="mt-2 text-xs leading-relaxed text-smoke">
          Marked * in the source: examined at college level, not by the university.
        </p>
      )}

      {/* Practicals → Experiment */}
      <section aria-labelledby="bp-practicals" className="mt-14">
        <h2 id="bp-practicals" className="text-xl font-semibold text-ink">
          {isPractical ? "Practical course" : "Practicals"}
        </h2>
        {counterpart ? (
          <a href={`#/bpharm/subject/${bpRouteCode(counterpart)}`} className={`${CARD} mt-4 block`}>
            <span className={LABEL}>{counterpart.code}</span>
            <span className="mt-1 block font-semibold text-ink">{counterpart.name}</span>
            <span className="mt-1 block text-xs text-smoke">
              {isTheory ? "Paired practical course" : "Paired theory course"} in the source table.
            </span>
          </a>
        ) : (
          <p className="mt-4 text-sm text-smoke">
            {isTheory
              ? "No practical course is paired with this theory course in the source table."
              : "No theory course is paired with this practical in the source table."}
          </p>
        )}
      </section>

      <section aria-labelledby="bp-experiments" className="mt-12">
        <h2 id="bp-experiments" className="text-xl font-semibold text-ink">
          Experiments
        </h2>
        {isPractical ? (
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-smoke">
            Experiment list pending verification.
          </p>
        ) : (
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-smoke">
            No experiment is linked to this B.Pharm course. The verified practical
            experiment list for {subject.code} has not been recorded, so Pharm.D
            demonstrations are not reused here.
          </p>
        )}
      </section>

      <section aria-labelledby="bp-source" className="mt-12 border-t border-clay pt-8">
        <h2 id="bp-source" className={LABEL}>
          Source
        </h2>
        <dl className="mt-4 grid gap-3 text-sm text-smoke sm:grid-cols-[160px_1fr]">
          <dt>Document</dt>
          <dd className="text-ink">{subject.source.document}</dd>
          <dt>Link</dt>
          <dd>
            <a href={subject.source.url} target="_blank" rel="noopener noreferrer" className="break-all text-ink underline-offset-4 hover:underline">
              {subject.source.url}
            </a>
          </dd>
          <dt>Table</dt>
          <dd className="text-ink">{subject.source.table}</dd>
          <dt>Page</dt>
          <dd className="text-ink">{subject.source.page}</dd>
          <dt>Status</dt>
          <dd className="text-ink">{subject.source.applicability}</dd>
        </dl>
      </section>
    </>
  );
}

function Missing() {
  return (
    <>
      <Hero
        eyebrow="B.Pharm"
        title="Not found in the B.Pharm record"
        copy="This page does not match a verified B.Pharm year, semester or course."
      />
      <div className="mt-6">
        <a href="#/bpharm" className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink underline-offset-4 hover:underline">
          Back to B.Pharm
        </a>
      </div>
    </>
  );
}

/** B.Pharm navigation: Programme → Year → Semester → Subject → Practicals → Experiment. */
export default function BPharm({ path }: { path: string }) {
  const parts = path.split("/").filter(Boolean); // ["bpharm", ...]
  let body: ReactNode;
  if (parts.length === 1) body = <ProgrammeHome />;
  else if (parts[1] === "year" && parts.length === 3) body = <YearPage number={Number(parts[2])} />;
  else if (parts[1] === "year" && parts[3] === "semester" && parts.length === 5)
    body = <SemesterPage year={Number(parts[2])} semester={Number(parts[4])} />;
  else if (parts[1] === "subject" && parts.length === 3) body = <SubjectPage routeCode={parts[2]} />;
  else body = <Missing />;

  return (
    <div className="container pb-20 lg:pb-28">
      {body}
    </div>
  );
}
