// Bundles the scoped-progress tests with the project's esbuild and runs them.
// Usage: node tests/progress/run.mjs   (writes only to a temp directory)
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
const dir = mkdtempSync(join(tmpdir(), "progress-"));
for (const name of ["scoped-progress", "revision", "teach-back"]) {
  const out = join(dir, `${name}.cjs`);
  execFileSync(
    esbuild,
    [
      join(root, "tests", "progress", `${name}.test.ts`),
      "--bundle",
      "--platform=node",
      "--format=cjs",
      "--jsx=automatic",
      `--outfile=${out}`,
      "--log-level=warning",
    ],
    { stdio: "inherit" }
  );
  execFileSync(process.execPath, [out], { stdio: "inherit" });
}
