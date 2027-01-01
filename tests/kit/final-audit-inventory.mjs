// Final experiment audit, Part A (Prompt 34): inventory from the registry.
//
// Reads src/data/experiments.ts, src/data/presentation.ts and src/data/curriculum.ts
// through esbuild (the same bundler the kit uses for engine checks). Prints one row
// per record and the totals. Read-only: nothing under src/ is changed.
//
//   node tests/kit/final-audit-inventory.mjs              # table to stdout
//   node tests/kit/final-audit-inventory.mjs --json       # JSON to stdout

import { engineValues } from "./kit.mjs";

const exp = await engineValues("src/data/experiments.ts");
const pres = await engineValues("src/data/presentation.ts");
const curr = await engineValues("src/data/curriculum.ts");

const PRESENTATION = pres.PRESENTATION;
const isPubliclyListed = pres.isPubliclyListed;

/** Programme of a curriculum subject id: "Pharm.D (year N)" when the subject sits in
 * the Pharm.D curriculum tree, else "none". B.Pharm has no experiment links (bpharm.ts). */
function programmeOfSubject(subjectId) {
  if (!subjectId) return { programme: "none", year: null };
  const years = curr.CURRICULUM.years ?? curr.CURRICULUM.yearList ?? [];
  for (const y of years) {
    const found = (y.subjects ?? []).some((s) => s.id === subjectId);
    if (found) return { programme: "Pharm.D", year: y.number ?? y.id };
  }
  return { programme: "none", year: null };
}

const rows = exp.LIBRARY.map((entry) => {
  const e = entry.experiment ?? null;
  const id = e?.id ?? null;
  const pr = id ? PRESENTATION[id] : undefined;
  const visibility = !e ? "no record (planned)" : pr?.visibility ?? "listed";
  const listed = exp.PUBLIC_LIBRARY.includes(entry);
  const prog = programmeOfSubject(e?.subjectId ?? null);
  return {
    id,
    slug: entry.slug,
    title: entry.title,
    discipline: entry.domain,
    programme: prog.programme,
    programmeYear: prog.year,
    status: entry.status,
    engineCategory: entry.type,
    kind: pr?.kind ?? (e ? "unclassified" : "planned"),
    visibility,
    listed,
    duplicate: visibility === "duplicate",
    developmentOnly: visibility === "development",
    route: `#/lab/experiment/${entry.slug}`,
    programmeRoute: prog.programme === "Pharm.D" ? `#/lab/experiment/${entry.slug}?ctx=pharmd` : null,
  };
});

const count = (f) => rows.filter(f).length;
const totals = {
  records: rows.length,
  withEngineRecord: count((r) => r.id !== null),
  publiclyListed: count((r) => r.listed),
  available: count((r) => r.status === "AVAILABLE"),
  planned: count((r) => r.status === "PLANNED"),
  inDevelopment: count((r) => r.status === "IN_DEVELOPMENT"),
  hidden: count((r) => !r.listed),
  hiddenDevelopmentOnly: count((r) => r.developmentOnly),
  duplicate: count((r) => r.duplicate),
  availableAndListed: count((r) => r.status === "AVAILABLE" && r.listed),
  availablePharmD: count((r) => r.status === "AVAILABLE" && r.listed && r.programme === "Pharm.D"),
  bpharmLinked: count((r) => r.programme === "B.Pharm"),
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ totals, rows }, null, 2));
} else {
  console.log("| # | slug | discipline | programme | status | engine type | kind | visibility | listed | route |");
  console.log("|---|---|---|---|---|---|---|---|---|---|");
  rows.forEach((r, i) =>
    console.log(
      `| ${i + 1} | ${r.slug} | ${r.discipline} | ${r.programme}${r.programmeYear ? ` (year ${r.programmeYear})` : ""} | ${r.status} | ${r.engineCategory} | ${r.kind} | ${r.visibility} | ${r.listed ? "yes" : "no"} | \`${r.route}\`${r.programmeRoute ? ` · \`${r.programmeRoute}\`` : ""} |`
    )
  );
  console.log("\nTOTALS " + JSON.stringify(totals));
}
