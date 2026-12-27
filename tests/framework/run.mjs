// Bundles the framework validator and Beer–Lambert engine tests with the project's esbuild and runs them.
// Usage: node tests/framework/run.mjs   (writes only to a temp directory)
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
const dir = mkdtempSync(join(tmpdir(), "framework-tests-"));
const only = process.argv[2];
const suites = only ? [only] : ["validator", "beer-lambert"];
for (const suite of suites) {
  const out = join(dir, `${suite}.mjs`);
  execFileSync(
    esbuild,
    [
      join(root, `tests/framework/${suite}.test.ts`),
      "--bundle",
      "--platform=node",
      "--format=esm",
      `--outfile=${out}`,
      "--log-level=error",
      "--loader:.jpg=empty",
      "--loader:.jpeg=empty",
      "--loader:.png=empty",
    ],
    { cwd: root, stdio: "inherit" }
  );
  execFileSync(process.execPath, [out], { stdio: "inherit" });
}
