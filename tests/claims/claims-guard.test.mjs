// Claims guard (Prompt 29 Part C).
// Scans student-facing source (src/, index.html) for over-claims: regulator approval or
// endorsement, official verification, full syllabus or coverage, accreditation bodies,
// "certified", "guaranteed", "AI-powered", testimonials, and student or institution counts.
// Comment lines are ignored. Every hit must be removed, or listed in allowlist.json with a
// one-line reason. Stale allowlist entries also fail. A self-check proves the patterns fire.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const allowlist = JSON.parse(readFileSync(join(root, "tests", "claims", "allowlist.json"), "utf8"));

/** Each pattern: id, regex, and what it means in plain words. */
export const PATTERNS = [
  { id: "regulator-approval", re: /\b(PCI|Pharmacy Council)\b[^."']{0,40}\b(approved|endorsed|certified|recogni[sz]ed|accredited)\b/i },
  { id: "regulator-approval", re: /\b(approved|endorsed|certified|recogni[sz]ed|accredited)\b[^."']{0,20}\bby\b[^."']{0,10}\b(PCI|Pharmacy Council)\b/i },
  { id: "official-verification", re: /\bofficially (verified|approved|endorsed|certified)\b/i },
  { id: "full-coverage", re: /\b(complete|full) (syllabus|coverage|curriculum)\b/i },
  { id: "accreditation-body", re: /\b(NABH|NAAC|NBA)\b/ },
  { id: "certified", re: /\bcertif(ied|ication)\b/i },
  { id: "accredited", re: /\baccredited\b/i },
  { id: "guarantee", re: /\bguarantee[ds]?\b/i },
  { id: "ai-marketing", re: /\bAI[- ]powered\b|\bpowered by AI\b/i },
  { id: "testimonial", re: /\btestimonials?\b/i },
  { id: "usage-count", re: /\b\d[\d,]*\+?\s+(students|learners|institutions|colleges|universities|faculty members)\b/i },
  { id: "trusted-by", re: /\b(trusted|used) by \d/i },
];

/** Returns the pattern ids a line triggers. Comment lines return none. */
export function hitsFor(line) {
  const t = line.trim();
  if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("{/*")) return [];
  return PATTERNS.filter((p) => p.re.test(line)).map((p) => p.id);
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(tsx?|html)$/.test(name) && !/\.test\.ts$/.test(name)) out.push(full);
  }
  return out;
}

const files = [...walk(join(root, "src")), join(root, "index.html")];
const hits = [];
for (const file of files) {
  const rel = relative(root, file);
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    for (const id of hitsFor(line)) hits.push({ file: rel, line: i + 1, id, text: line.trim().slice(0, 200) });
  });
}

const results = [];
const check = (name, fn) => {
  try { fn(); results.push({ name, ok: true }); console.log(`PASS  ${name}`); }
  catch (e) { results.push({ name, ok: false }); console.log(`FAIL  ${name}\n      ${String(e.message).split("\n").slice(0, 6).join("\n      ")}`); }
};

check("self-check: each pattern fires on a seeded over-claim", () => {
  const seeds = {
    "regulator-approval": "Approved by PCI for all students.",
    "official-verification": "Officially verified curriculum.",
    "full-coverage": "Complete syllabus for B.Pharm.",
    "accreditation-body": "NAAC grade A.",
    "certified": "Certified by a university.",
    "accredited": "An accredited programme.",
    "guarantee": "Guaranteed results.",
    "ai-marketing": "AI-powered tutor.",
    "testimonial": "Read our testimonials.",
    "usage-count": "Trusted by 500 students.",
    "trusted-by": "Used by 40 colleges.",
  };
  for (const [id, line] of Object.entries(seeds)) {
    assert.ok(hitsFor(line).includes(id), `${id} did not fire on: ${line}`);
  }
  assert.deepEqual(hitsFor("// Approved by PCI in a comment."), [], "comments must be ignored");
});

check("allowlist entries have a file, a text and a one-line reason", () => {
  assert.ok(Array.isArray(allowlist.entries), "allowlist.entries must be an array");
  for (const e of allowlist.entries) {
    assert.ok(e.file && e.text && e.reason, `incomplete entry: ${JSON.stringify(e)}`);
    assert.ok(!e.reason.includes("\n") && e.reason.length <= 200, `reason must be one line: ${e.file}`);
  }
});

check("no over-claim in student-facing strings outside the allowlist", () => {
  const unlisted = hits.filter((h) => !allowlist.entries.some((e) => e.file === h.file && h.text.includes(e.text)));
  assert.equal(unlisted.length, 0, unlisted.map((h) => `${h.file}:${h.line} [${h.id}] ${h.text}`).join("\n"));
});

check("no stale allowlist entry (each entry matches a real line)", () => {
  const stale = allowlist.entries.filter((e) => !hits.some((h) => h.file === e.file && h.text.includes(e.text)));
  assert.equal(stale.length, 0, `stale: ${stale.map((e) => e.file).join(", ")}`);
});

const passed = results.filter((r) => r.ok).length;
console.log(`${passed}/${results.length} passed (scanned ${files.length} files; ${hits.length} raw hit(s); ${allowlist.entries.length} allowlisted)`);
process.exit(passed === results.length ? 0 : 1);
