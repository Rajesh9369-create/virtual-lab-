// Touch-target report at 390px: every interactive element under 44x44 CSS px, per page.
// Usage: node tests/kit/touch-report.mjs [outfile.json]   (needs PUPPETEER_CORE, CHROMIUM_PKG, preview on PREVIEW_URL)
import { writeFileSync } from "node:fs";
import { previewSync, touchScan } from "./kit.mjs";

const ROUTES = [
  { name: "homepage", hash: "/" },
  { name: "lab", hash: "/lab" },
  { name: "pharmd-nav", hash: "/curriculum" },
  { name: "bpharm-nav", hash: "/bpharm" },
  { name: "titration", hash: "/lab/experiment/acid-base-titration" },
  { name: "dilution", hash: "/lab/experiment/solution-preparation-by-dilution" },
  { name: "pk", hash: "/lab/experiment/one-compartment-pharmacokinetics" },
  { name: "dose-response", hash: "/lab/experiment/dose-response" },
  { name: "beer-lambert", hash: "/lab/experiment/beer-lambert-calibration" },
];

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync: served page does not match dist"); process.exit(1); }
const rows = await touchScan(ROUTES, 390);
const total = rows.reduce((a, r) => a + r.small.length, 0);
for (const r of rows) {
  console.log(`${r.name.padEnd(13)} under-44px: ${String(r.small.length).padStart(3)}`);
  for (const e of r.small) console.log(`    ${e.tag.padEnd(7)} ${e.w}x${e.h}  ${JSON.stringify(e.text)}`);
}
console.log(`TOTAL under-44px: ${total}`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ served: sync.servedHash, rows }, null, 2));
