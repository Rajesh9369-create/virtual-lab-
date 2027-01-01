// Bundles the registry integrity test with the project's esbuild and runs it.
// Usage: node tests/content/run.mjs   (read-only; writes only to a temp directory)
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
const out = join(mkdtempSync(join(tmpdir(), "registry-")), "registry-integrity.cjs");
execFileSync(
  esbuild,
  [
    join(root, "tests", "content", "registry-integrity.test.ts"),
    "--bundle",
    "--platform=node",
    "--format=cjs",
    `--outfile=${out}`,
    "--log-level=warning",
    "--loader:.jpg=text",
    "--loader:.jpeg=text",
    "--loader:.png=text",
    "--loader:.webp=text",
    "--loader:.svg=text",
  ],
  { stdio: "inherit" }
);
execFileSync(process.execPath, [out], { stdio: "inherit" });
