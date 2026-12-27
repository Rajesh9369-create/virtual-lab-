// One-command verification: tsc, build, then every suite. One PASS/FAIL line per suite.
// Usage: npm run verify   (exit 0 only if every step passes). Needs no browser.
import { spawnSync } from "node:child_process";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ROOT } from "./kit.mjs";

const bin = (name) => join(ROOT, "node_modules", ".bin", name);
const esbuild = bin("esbuild");
const dir = mkdtempSync(join(tmpdir(), "verify-"));

/** Bundles a TypeScript test with esbuild and runs it with node (no tsx dependency). */
function tsTest(rel) {
  const out = join(dir, rel.replace(/[\/.]/g, "_") + ".mjs");
  const b = spawnSync(esbuild, [resolve(ROOT, rel), "--bundle", "--platform=node", "--format=esm", `--outfile=${out}`, "--log-level=error", "--loader:.jpg=empty", "--loader:.png=empty"], { cwd: ROOT, encoding: "utf8" });
  if (b.status !== 0) return { status: b.status, output: b.stderr || b.stdout };
  return run(process.execPath, [out]);
}
function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: process.env });
  return { status: r.status ?? 1, output: (r.stdout || "") + (r.stderr || "") };
}
const summarize = (output) => {
  // A suite with a headline total (the SQL suite: "assertions: 79/79 passed") is counted once.
  // Its per-group lines (e.g. the 0005 V-checks) are subsets of that total and must not be added.
  const headline = output.match(/^assertions: (\d+)\/(\d+) passed/m);
  if (headline) return `${headline[1]}/${headline[2]} passed`;
  const counts = [...output.matchAll(/(\d+)\/(\d+) passed/g)];
  if (counts.length) {
    const p = counts.reduce((a, m) => a + Number(m[1]), 0);
    const t = counts.reduce((a, m) => a + Number(m[2]), 0);
    return `${p}/${t} passed`;
  }
  const pass = output.split("\n").filter((l) => /^PASS\b/.test(l.trim())).length;
  return pass ? `${pass} check(s) PASS` : "";
};

const steps = [
  ["tsc", () => run(bin("tsc"), ["--noEmit"])],
  ["build", () => run(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "build"])],
  ["science", () => run(process.execPath, ["tests/science/run.mjs"])],
  ["assessment", () => run(process.execPath, ["tests/assessment/run.mjs"])],
  ["security:backend-mode", () => tsTest("tests/security/backend-mode.test.ts")],
  ["security:safe-url", () => tsTest("tests/security/safe-url.test.ts")],
  ["security:session-storage", () => tsTest("tests/security/session-storage.test.ts")],
  ["security:supabase-requests", () => tsTest("tests/security/supabase-requests.test.ts")],
  ["security:build-output", () => run(process.execPath, ["tests/security/build-output.test.mjs"])],
  ["security:faculty-policy", () => run(process.execPath, ["tests/security/faculty-policy.test.mjs"])],
  ["security:answer-key", () => run(process.execPath, ["tests/security/answer-key.test.mjs"])],
  ["security:adapter-columns", () => run(process.execPath, ["tests/security/adapter-columns.test.mjs"])],
  ["security:frame-headers", () => run(process.execPath, ["tests/security/frame-headers.test.mjs"])],
  ["content/registry", () => run(process.execPath, ["tests/content/run.mjs"])],
  ["claims", () => run(process.execPath, ["tests/claims/claims-guard.test.mjs"])],
  ["sql (pglite, stub auth)", () => run(process.execPath, ["tests/sql/run-sql-tests.mjs"])],
  ["progress", () => run(process.execPath, ["tests/progress/run.mjs"])],
  ["curriculum", () => run(process.execPath, ["tests/curriculum/run.mjs"])],
  ["framework", () => run(process.execPath, ["tests/framework/run.mjs", "validator"])],
  ["beer-lambert", () => run(process.execPath, ["tests/framework/run.mjs", "beer-lambert"])],
];

let failed = 0;
for (const [name, fn] of steps) {
  const t0 = Date.now();
  const r = fn();
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (r.status === 0) {
    console.log(`PASS  ${name.padEnd(28)} ${summarize(r.output) || "ok"} (${secs}s)`);
  } else {
    failed++;
    console.log(`FAIL  ${name.padEnd(28)} exit ${r.status} (${secs}s)`);
    console.log(r.output.split("\n").slice(-25).join("\n"));
  }
}
console.log(failed ? `\n${failed} suite(s) FAILED` : `\nall ${steps.length} suites PASS`);
process.exit(failed ? 1 : 0);
