// Validates a curriculum intake file (format: pvl-curriculum-import/1).
// Usage: node scripts/validate-curriculum-import.mjs <file.json>
// Read-only: bundles the validator and the register into a temp directory,
// reads the file you pass, prints the result. Writes nothing into the repo or app.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const esbuild = join(root, "node_modules", ".bin", "esbuild");
const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/validate-curriculum-import.mjs <file.json>");
  process.exit(2);
}
if (!existsSync(esbuild)) {
  console.error("esbuild not found. Run npm ci first.");
  process.exit(2);
}

const dir = mkdtempSync(join(tmpdir(), "curriculum-validate-"));
const entry = join(dir, "entry.ts");
writeFileSync(
  entry,
  `
import { validateImport } from ${JSON.stringify(join(root, "src/data/curriculumImport.ts"))};
import { CURRICULUM_REGISTER, registerCourses, registerExperiments, REGISTER_SOURCE_DOCUMENTS } from ${JSON.stringify(join(root, "src/data/curriculumRegister.ts"))};
import { EXPERIMENTS } from ${JSON.stringify(join(root, "src/data/experiments.ts"))};
const input = JSON.parse(process.env.IMPORT_JSON as string);
const ctx = {
  courseCodes: new Set(registerCourses(CURRICULUM_REGISTER).map((c) => c.code).filter((c): c is string => !!c)),
  sourceDocumentIds: new Set(REGISTER_SOURCE_DOCUMENTS.map((d) => d.id)),
  existingIds: new Set(registerExperiments(CURRICULUM_REGISTER).map((e) => e.id)),
  existingCodes: new Set(registerExperiments(CURRICULUM_REGISTER).map((e) => e.code)),
  appExperimentIds: new Set(EXPERIMENTS.map((e) => e.id)),
};
const result = validateImport(input, ctx);
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
`
);
const out = join(dir, "validate.cjs");
execFileSync(
  esbuild,
  [entry, "--bundle", "--platform=node", "--format=cjs", "--loader:.jpg=text", `--outfile=${out}`, "--log-level=warning"],
  { cwd: root, stdio: "inherit" }
);
const text = readFileSync(resolve(file), "utf8");
try {
  execFileSync(process.execPath, [out], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, IMPORT_JSON: text },
  });
} catch (err) {
  process.exit(err.status ?? 1);
}
