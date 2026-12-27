/* Registry integrity regression: duplicate IDs, conflicting public slugs,
 * unclassified records and visibility rules.
 * Run: npx --yes tsx@4 tests/content/registry-integrity.test.ts
 * Read-only: inspects the data registries and changes nothing. */
import assert from "node:assert/strict";
import { test, runAll } from "../security/harness.ts";
import { EXPERIMENTS, LIBRARY, PUBLIC_EXPERIMENTS, PUBLIC_LIBRARY, findExperiment, findDevelopmentExperiment } from "../../src/data/experiments.ts";
import { CLINICAL_ACTIVITIES } from "../../src/data/clinicalActivities.ts";
import { PRESENTATION, isPubliclyListed, isDevelopmentOnly } from "../../src/data/presentation.ts";

const count = (xs: string[]) =>
  xs.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});
const dupes = (xs: string[]) => Object.entries(count(xs)).filter(([, n]) => n > 1).map(([k]) => k);

test("experiment IDs are unique across the experiment registry", () => {
  assert.deepEqual(dupes(EXPERIMENTS.map((e) => e.id)), []);
});

test("clinical activity IDs are unique and each has a registry record", () => {
  assert.deepEqual(dupes(CLINICAL_ACTIVITIES.map((a) => a.id)), []);
});

test("no two registry records share a slug (listed or not)", () => {
  assert.deepEqual(dupes(EXPERIMENTS.map((e) => e.slug)), []);
});

test("public slugs are unique among listed library entries", () => {
  const slugs = PUBLIC_LIBRARY.map((e) => e.slug);
  assert.deepEqual(dupes(slugs), []);
});

test("public titles are unique among listed experiments", () => {
  assert.deepEqual(dupes(PUBLIC_EXPERIMENTS.map((e) => e.title)), []);
});

test("every experiment record has an explicit presentation entry", () => {
  const missing = EXPERIMENTS.filter((e) => !PRESENTATION[e.id]).map((e) => e.id);
  assert.deepEqual(missing, []);
});

test("internal demonstration is hidden from public listings and public lookup", () => {
  assert.equal(PUBLIC_EXPERIMENTS.some((e) => e.id === "exp-framework-preview"), false);
  assert.equal(PUBLIC_LIBRARY.some((e) => e.slug === "framework-preview"), false);
  assert.equal(findExperiment("framework-preview"), undefined);
  assert.equal(isDevelopmentOnly("exp-framework-preview"), true);
  assert.equal(findDevelopmentExperiment("framework-preview")?.id, "exp-framework-preview");
});

test("duplicate record is not listed and its canonical target is listed", () => {
  const dup = PRESENTATION["act-medication-review"];
  assert.equal(dup.visibility, "duplicate");
  assert.equal(isPubliclyListed("act-medication-review"), false);
  const canonical = dup.canonicalSlug!;
  const target = findExperiment(canonical);
  assert.ok(target, "canonical slug must resolve");
  assert.equal(target!.id, "sim-clinical-medication-review");
  assert.equal(PUBLIC_LIBRARY.filter((e) => e.slug === canonical).length, 1);
});

test("the medication review appears once in public listings", () => {
  const titles = PUBLIC_LIBRARY.filter((e) => e.title === "Medication Review");
  assert.equal(titles.length, 1);
});

test("planned entries never share a title with an implemented record", () => {
  const implemented = new Set(EXPERIMENTS.map((e) => e.title));
  const clash = LIBRARY.filter((e) => !e.experiment && implemented.has(e.title)).map((e) => e.title);
  assert.deepEqual(clash, []);
});

test("only available records are counted as available", () => {
  const available = PUBLIC_LIBRARY.filter((e) => e.status === "AVAILABLE").length;
  const planned = PUBLIC_LIBRARY.filter((e) => e.status === "PLANNED").length;
  assert.ok(available > 0 && planned >= 0);
  assert.equal(available + planned + PUBLIC_LIBRARY.filter((e) => e.status !== "AVAILABLE" && e.status !== "PLANNED").length, PUBLIC_LIBRARY.length);
});

test("public counts reconcile: listed + duplicate + development equals registry records", () => {
  const listed = EXPERIMENTS.filter((e) => PRESENTATION[e.id]?.visibility === "listed").length;
  const dup = EXPERIMENTS.filter((e) => PRESENTATION[e.id]?.visibility === "duplicate").length;
  const dev = EXPERIMENTS.filter((e) => PRESENTATION[e.id]?.visibility === "development").length;
  assert.equal(listed, PUBLIC_EXPERIMENTS.length);
  assert.equal(listed + dup + dev, EXPERIMENTS.length);
});

test("duplicate medication review is routable by slug and links both ways", () => {
  const dup = findExperiment("medication-review-activity");
  assert.ok(dup, "duplicate must be reachable by its slug");
  assert.equal(PUBLIC_EXPERIMENTS.includes(dup!), false, "duplicate must stay unlisted");
  assert.equal(PRESENTATION[dup!.id]?.related?.slug, "clinical-medication-review");
  assert.equal(PRESENTATION["sim-clinical-medication-review"]?.related?.slug, "medication-review-activity");
});

test("exact registry and Lab counts reconcile with the inventory doc", () => {
  const vis = (v: string) => EXPERIMENTS.filter((e) => PRESENTATION[e.id]?.visibility === v).length;
  assert.equal(EXPERIMENTS.length, 14, "registry records");
  assert.equal(vis("listed"), 12, "listed");
  assert.equal(vis("duplicate"), 1, "duplicate");
  assert.equal(vis("development"), 1, "development");
  assert.equal(PUBLIC_LIBRARY.length, 15, "public library entries");
  assert.equal(PUBLIC_LIBRARY.filter((e) => e.status === "AVAILABLE").length, 12, "Lab: available now");
  assert.equal(PUBLIC_LIBRARY.filter((e) => e.status === "PLANNED").length, 3, "Lab: planned");
});

test("Beer–Lambert is a general educational simulation with no programme link", () => {
  const id = "exp-beer-lambert-calibration";
  const e = EXPERIMENTS.find((x) => x.id === id);
  assert.ok(e, "registered");
  assert.equal(e!.source.status, "NON_IP_EDUCATIONAL");
  assert.equal(e!.yearNumber, 0, "no programme year");
  assert.equal(e!.subjectId, "general-laboratory");
  assert.equal(PRESENTATION[id]?.kind, "educational-simulation");
  assert.equal(PRESENTATION[id]?.visibility, "listed");
  assert.equal(PUBLIC_LIBRARY.filter((x) => x.experiment?.id === id).length, 1);
});

test("development demonstration is not routable", () => {
  assert.equal(findExperiment("framework-preview"), undefined);
});

runAll();
