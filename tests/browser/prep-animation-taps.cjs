// Preparation animations: taps during a sequence must not start another action,
// and the next-action control must stay disabled until the sequence ends.
// Run: PUPPETEER_CORE=<puppeteer-core> CHROMIUM_PKG=<@sparticuz/chromium> VP=390x844 node tests/browser/prep-animation-taps.cjs
// Requires the preview on 127.0.0.1:4173 (npm run build && npm run preview -- --port 4173).
const puppeteer = require(process.env.PUPPETEER_CORE || "puppeteer-core");
const chromium = require(process.env.CHROMIUM_PKG || "@sparticuz/chromium");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const [W, H] = (process.env.VP || "390x844").split("x").map(Number);
const URL = "http://127.0.0.1:4173/index.html#/lab/experiment/acid-base-titration";
const PIP = `(() => { const pp = document.querySelector('#pp-glass'); if (!pp) return null;
  const svg = pp.ownerSVGElement; const g = svg.querySelectorAll(':scope > g')[0];
  const r = g.getBoundingClientRect(); return { op: getComputedStyle(g).opacity, x: Math.round(r.x), y: Math.round(r.y) }; })()`;
(async () => {
  const b = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
  const p = await b.newPage();
  await p.setViewport({ width: W, height: H, hasTouch: W < 800, isMobile: W < 800 });
  await p.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  await wait(1500);
  const btnTexts = () => p.evaluate(() => [...document.querySelectorAll("button")].map((x) => x.innerText.trim()).filter(Boolean));
  const clickBtn = (re) => p.evaluate((src) => { const r = new RegExp(src, "i"); const c = [...document.querySelectorAll("button")].find((x) => r.test(x.innerText.trim()) && !x.disabled); if (c) { c.click(); return c.innerText.trim(); } return null; }, re.source);
  const primary = () => p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => /→\s*$/.test(x.innerText.trim()) && !x.disabled).map((x) => x.innerText.trim())[0] || "");
  await p.evaluate(() => { const x = [...document.querySelectorAll("button,a")].find((x) => /Begin Experiment/.test(x.innerText)); x && x.click(); });
  await wait(700);
  for (let i = 0; i < 90; i++) { const t = await primary(); if (/Pipette 10\.00/.test(t)) break; await clickBtn(/→\s*$/); await wait(330); }
  console.log("PRE-PIPETTE primary:", await primary());
  console.log("RESET-LIKE buttons:", JSON.stringify((await btnTexts()).filter((t) => /reset|restart|start over|new run|retry|clear/i.test(t))));
  // Duplicate action: click the pipette step, then immediately tap the NEXT primary several times.
  await clickBtn(/→\s*$/);
  const tapLabels = [];
  for (let i = 0; i < 6; i++) { await wait(120); tapLabels.push(await clickBtn(/→\s*$/)); }
  await wait(200);
  console.log("TAPS during pipette (clicked labels):", JSON.stringify(tapLabels));
  console.log("PRIMARY after taps:", await primary());
  console.log("PIP state mid-tap:", JSON.stringify(await p.evaluate(PIP)));
  await wait(3000);
  console.log("PRIMARY after 3s:", await primary());
  await b.close();
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
