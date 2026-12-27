// Browser verification: preview sync, then document-level overflow at 390/768/1440.
// Needs PUPPETEER_CORE, CHROMIUM_PKG (and LD_LIBRARY_PATH if required). Usage: npm run verify:browser
import { previewSync, overflowScan } from "./kit.mjs";

const ROUTES = [
  { name: "homepage", hash: "/" },
  { name: "lab", hash: "/lab" },
  { name: "beer-lambert", hash: "/lab/experiment/beer-lambert-calibration" },
  { name: "titration", hash: "/lab/experiment/acid-base-titration" },
  { name: "dilution", hash: "/lab/experiment/solution-preparation-by-dilution" },
  { name: "bpharm", hash: "/bpharm" },
  { name: "pharmd-nav", hash: "/curriculum" },
];
const WIDTHS = [390, 768, 1440];

const sync = await previewSync();
console.log(`preview: dist ${sync.hDist}  copy ${sync.hCopy}  served ${sync.servedHash}  index ${sync.indexHash}${sync.restarted ? "  (static server restarted)" : ""}`);
if (!sync.ok) {
  console.log("FAIL  preview-sync: served page does not match dist");
  process.exit(1);
}
const rows = await overflowScan(ROUTES, WIDTHS);
const bad = rows.filter((r) => !r.ok);
for (const r of rows) console.log(`${r.ok ? "ok  " : "OVER"}  ${r.name.padEnd(12)} ${String(r.width).padEnd(5)} scrollWidth ${r.sw} / clientWidth ${r.cw}`);
console.log(bad.length ? `FAIL  overflow: ${bad.length} route/width pairs overflow` : `PASS  overflow: ${rows.length} route/width pairs, none overflow`);
process.exit(bad.length ? 1 : 0);
