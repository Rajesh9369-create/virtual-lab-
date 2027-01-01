// Bundles the curriculum register and import-validator tests with the project's esbuild and runs them.
// Usage: node tests/curriculum/run.mjs   (writes only to a temp directory)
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
const out = join(mkdtempSync(join(tmpdir(), "curriculum-")), "register.cjs");
execFileSync(
  esbuild,
  [join(root, "tests", "curriculum", "register.test.ts"), "--bundle", "--platform=node", "--format=cjs", "--loader:.jpg=text", `--outfile=${out}`, "--log-level=warning"],
  { cwd: root, stdio: "inherit" }
);
execFileSync(process.execPath, [out], { stdio: "inherit" });
