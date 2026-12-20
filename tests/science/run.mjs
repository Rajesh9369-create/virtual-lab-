// Bundles the scientific regression tests (dose–response, titration) with the project's esbuild
// (from Vite) and runs them. Usage: node tests/science/run.mjs
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const esbuild = join(root, "node_modules", ".bin", "esbuild");
if (!existsSync(esbuild)) {
  console.error("esbuild not found. Run npm ci first.");
  process.exit(1);
}
const dir = mkdtempSync(join(tmpdir(), "science-tests-"));
const suites = ["dose-response", "titration", "dilution", "pharmacokinetics"];
for (const suite of suites) {
const out = join(dir, `${suite}.mjs`);
execFileSync(
  esbuild,
  [
    join(root, `tests/science/${suite}.test.ts`),
    "--bundle",
    "--platform=node",
    "--format=esm",
    `--outfile=${out}`,
    "--log-level=error",
    // Image imports are irrelevant to the model; stub them out.
    "--loader:.jpg=empty",
    "--loader:.jpeg=empty",
    "--loader:.png=empty",
    "--loader:.webp=empty",
    "--loader:.svg=empty",
    "--loader:.gif=empty",
  ],
  { cwd: root, stdio: "inherit" }
);
execFileSync(process.execPath, [out], { stdio: "inherit" });
}
