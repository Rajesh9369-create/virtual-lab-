// Five-lab smoke test at 390 px (Prompt 29 Part B).
// Labs: Titration, Dilution, PK, Dose-response, Beer-Lambert.
// Per lab, two routes, each from the homepage through real links:
//   pharmd  : Menu -> Curriculum -> subject -> lab card   (launch context pharmd)
//   library : Menu -> Lab -> lab card                     (general practice)
// Checks: reached, lab loads with an enabled first control, no page errors and no
// console errors other than the known Google Fonts block, one interaction records a
// progress event in the right scope only, overflow at 390.
// PK and Dose-response also get one full run attempt to the Result stage (2 attempts).
// Usage: node tests/kit/smoke-five-labs.mjs   (needs PUPPETEER_CORE, CHROMIUM_PKG, LD_LIBRARY_PATH as needed)
import { launch, note, sleep, previewSync, store, PREVIEW_URL, overflowScan } from "./kit.mjs";

const LABS = [
  { name: "Titration", slug: "acid-base-titration", year: 2, subject: "pharmaceutical-analysis-i", expId: "exp-acid-base-titration", title: "Acid–Base Titration" },
  { name: "Dilution", slug: "solution-preparation-by-dilution", year: 1, subject: "pharmaceutics", expId: "exp-solution-preparation-dilution", title: "Preparing a Solution by Dilution" },
  { name: "PK", slug: "one-compartment-pharmacokinetics", year: 4, subject: "biopharmaceutics-and-pharmacokinetics", expId: "exp-one-compartment-pk", title: "One-Compartment Pharmacokinetics", fullRun: true },
  { name: "Dose-response", slug: "dose-response", year: 3, subject: "pharmacology-i", expId: "sim-dose-response", title: "Dose–Response Relationship", fullRun: true },
  { name: "Beer-Lambert", slug: "beer-lambert-calibration", year: null, subject: null, expId: "exp-beer-lambert-calibration", title: "Beer–Lambert Calibration" },
];
// Known, expected console noise: the Google Fonts request blocked in the sandbox.
const KNOWN_CONSOLE = /fonts\.(googleapis|gstatic)\.com|ERR_BLOCKED_BY_CLIENT|net::ERR_/i;

const results = [];
const record = (lab, route, name, ok, detail = "") => {
  results.push({ lab, route, name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  smoke: ${lab} [${route}] ${name}${detail ? ` (${detail})` : ""}`);
};

/** Click the first visible, enabled anchor whose href matches. Real click, real hash navigation. */
async function clickLink(page, hrefRe, timeout = 6000) {
  const src = hrefRe.source;
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const hit = await page.evaluate((src) => {
      const re = new RegExp(src);
      for (const a of document.querySelectorAll("a[href]")) {
        const box = a.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        if (!re.test(a.getAttribute("href"))) continue;
        a.scrollIntoView({ block: "center" });
        a.click();
        return a.getAttribute("href");
      }
      return null;
    }, src);
    if (hit) { note("click:link", hit); await sleep(900); return hit; }
    await sleep(200);
  }
  return null;
}
async function clickButton(page, re, timeout = 4000) {
  const src = re.source;
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const label = await page.evaluate((src) => {
      const re = new RegExp(src, "i");
      for (const b of document.querySelectorAll("button,[role=button]")) {
        const box = b.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const text = `${b.getAttribute("aria-label") || ""} ${b.innerText || ""}`.replace(/\s+/g, " ").trim();
        if (!re.test(text) || b.disabled) continue;
        b.scrollIntoView({ block: "center" });
        b.click();
        return text.slice(0, 80);
      }
      return null;
    }, src);
    if (label) { note("click:button", label); await sleep(700); return label; }
    await sleep(200);
  }
  return null;
}
/** The first enabled, visible button inside <main>: the lab's first real control. */
const firstControl = (page) => page.evaluate(() => {
  const main = document.querySelector("main") || document.body;
  for (const b of main.querySelectorAll("button")) {
    const box = b.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    if (b.disabled || b.getAttribute("aria-disabled") === "true") continue;
    return (b.getAttribute("aria-label") || b.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80);
  }
  return null;
});
const openMenu = async (page) => { await clickButton(page, /^Open menu$/, 1500).catch(() => null); };

const STAGE_ORDER = ["intro", "prepare", "perform", "observe", "calc", "interpret", "result", "viva"];
/** Stage tabs as the student sees them: text, enabled, current. */
const stageTabs = (page) => page.evaluate(() =>
  [...document.querySelectorAll("[aria-label='Experiment stages'] button")].map((b) => ({
    text: (b.innerText || "").replace(/\s+/g, " ").trim().toLowerCase(),
    disabled: b.disabled,
    current: b.getAttribute("aria-current") === "step",
  })));
/** Click the first enabled stage tab whose text contains `word`. */
const clickTab = (page, word) => page.evaluate((word) => {
  for (const b of document.querySelectorAll("[aria-label='Experiment stages'] button")) {
    const box = b.getBoundingClientRect();
    const t = (b.innerText || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!b.disabled && box.width > 0 && t.includes(word)) { b.click(); return t; }
  }
  return null;
}, word);

/**
 * Full run attempt. Each step, in the student's order: a Continue or arrow action;
 * "Record response" (first time only); otherwise the next enabled stage tab.
 * Attempt 2 additionally presses the lab's own "Insert recorded values" once at Calculate.
 */
async function fullRun(page, insertRecorded = false) {
  let inserted = false;
  let recorded = false;
  let last = "";
  for (let i = 0; i < 120; i++) {
    const tabs = await stageTabs(page);
    const cur = (tabs.find((t) => t.current)?.text ?? "").toLowerCase();
    if (/result/.test(cur)) return { ok: true, at: `Result after ${i} steps` };
    if (insertRecorded && !inserted && /calc/.test(cur)) {
      inserted = (await clickButton(page, /^Insert recorded values/, 1500)) !== null;
      if (inserted) { note("attempt", "pressed Insert recorded values"); await sleep(400); continue; }
    }
    const hit =
      (await clickButton(page, /^Continue/i, 1200)) ??
      (await clickButton(page, /→\s*$/, 1200)) ??
      (!recorded && (await clickButton(page, /^Record response$/, 1200)) ? "Record response" : null);
    if (hit) { recorded = recorded || /Record/.test(hit); last = hit; await sleep(300); continue; }
    const idx = STAGE_ORDER.findIndex((w) => cur.includes(w));
    let moved = null;
    for (const word of STAGE_ORDER.slice(idx + 1)) {
      if (tabs.some((t) => !t.disabled && t.text.includes(word))) { moved = await clickTab(page, word); if (moved) break; }
    }
    if (moved) { note("stage", moved); await sleep(500); continue; }
    const enabled = tabs.filter((t) => !t.disabled).map((t) => t.text.slice(0, 14)).join(", ");
    return { ok: false, at: `blocked at "${cur.slice(0, 20)}": no enabled Continue, arrow or next stage tab; enabled tabs: [${enabled}]; last action: "${last}"` };
  }
  return { ok: false, at: `not at Result after 120 steps; last action: "${last}"` };
}

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }

const labSummary = [];
for (const lab of LABS) {
  const routes = lab.year ? ["pharmd", "library"] : ["library"];
  if (!lab.year) record(lab.name, "pharmd", "no Pharm.D subject links this lab (expected: general-laboratory subject)", true, "expected, not a failure");
  for (const route of routes) {
    const { browser, page, errors } = await launch({ width: 390, height: 844 });
    const consoleErrors = [];
    page.on("console", (m) => { if (m.type() === "error" && !KNOWN_CONSOLE.test(m.text())) consoleErrors.push(m.text().slice(0, 160)); });
    try {
      // 1. Reach the lab through real navigation.
      await page.goto(PREVIEW_URL + "#/", { waitUntil: "networkidle0", timeout: 60000 });
      await sleep(800);
      let via;
      let stopAt = "";
      if (route === "pharmd") {
        await openMenu(page);
        const c = await clickLink(page, /#\/curriculum$/);
        /* Year tabs are buttons labelled 01-04; select the year, then open the subject. */
        const tab = c ? await clickButton(page, new RegExp(`^${String(lab.year).padStart(2, "0")}$`), 3000) : null;
        const s = tab ? await clickLink(page, new RegExp(`#/curriculum/${String(lab.year).padStart(2, "0")}/${lab.subject}$`)) : null;
        const l = s ? await clickLink(page, new RegExp(`#/lab/experiment/${lab.slug}\\?ctx=pharmd$`)) : null;
        via = l ? "Curriculum > subject > lab card" : null;
        if (!via) stopAt = !c ? "Curriculum menu link" : !tab ? `year tab ${String(lab.year).padStart(2, "0")}` : !s ? `subject link #/curriculum/${String(lab.year).padStart(2, "0")}/${lab.subject}` : "Pharm.D lab card (ctx=pharmd)";
      } else {
        await openMenu(page);
        const l = await clickLink(page, /#\/lab$/);
        const e = l ? await clickLink(page, new RegExp(`#/lab/experiment/${lab.slug}(\\?|$)`)) : null;
        via = e ? "Lab library > lab card" : null;
      }
      record(lab.name, route, "reached through real links", !!via, via ?? `stopped at ${stopAt}`);
      if (!via) continue;
      await sleep(900);

      // 2. Loads; first control present and enabled; no page errors or unexpected console errors.
      const control = await firstControl(page);
      record(lab.name, route, "first control present and enabled", !!control, control ?? "none");
      record(lab.name, route, "no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
      record(lab.name, route, "no console errors beyond the known font block", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));

      // 3. One interaction, then the event must appear in this scope only.
      const scope = route === "pharmd" ? "pharmd" : "general-lab";
      const other = route === "pharmd" ? "general-lab" : "pharmd";
      const before = (await store(page, scope))?.events?.length ?? 0;
      const clicked = await clickButton(page, /^Begin Experiment|^Begin|^Start/i, 3000)
        ?? (control ? await clickButton(page, new RegExp(control.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), 2000) : null);
      await sleep(900);
      const sc = await store(page, scope);
      const oc = await store(page, other);
      const hasEvent = (s) => (s?.events ?? []).some((e) => e.experimentId === lab.expId && e.type === "experimentStarted");
      record(lab.name, route, "one interaction recorded an event in this scope", !!clicked && hasEvent(sc) && (sc?.events?.length ?? 0) > before,
        clicked ? `clicked "${clicked}"` : "no interaction made");
      record(lab.name, route, "event not in the other programme", !hasEvent(oc), `other scope: ${other}`);

      // Progress: the event shows in this scope's view only (match on the exact lab title).
      const titleIn = (t) => t.includes(lab.title);
      await page.goto(PREVIEW_URL + `#/progress?ctx=${scope}`, { waitUntil: "networkidle0", timeout: 60000 });
      await sleep(900);
      const here = await page.evaluate(() => (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "));
      record(lab.name, route, `Progress (${scope}) shows the run`, hasEvent(sc) && titleIn(here), hasEvent(sc) ? (titleIn(here) ? "listed" : "stored, not listed in view") : "not stored");
      await page.goto(PREVIEW_URL + `#/progress?ctx=${other}`, { waitUntil: "networkidle0", timeout: 60000 });
      await sleep(900);
      const there = await page.evaluate(() => (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "));
      record(lab.name, route, `Progress (${other}) does not show the run`, !titleIn(there));

      // 4. Full run (PK and Dose-response): two attempts, each from a clean lab.
      if (lab.fullRun && route === "pharmd") {
        let outcome = null;
        for (let attempt = 1; attempt <= 2 && !(outcome && outcome.ok); attempt++) {
          await page.goto(PREVIEW_URL + `#/lab/experiment/${lab.slug}?ctx=pharmd`, { waitUntil: "networkidle0", timeout: 60000 });
          await sleep(900);
          outcome = await fullRun(page, attempt === 2);
          record(lab.name, route, `full run to Result, attempt ${attempt}`, outcome.ok, outcome.at);
        }
      }

      // 5. Overflow at 390 on the lab page (kit helper).
      const rows = await overflowScan([{ name: lab.name, hash: `/lab/experiment/${lab.slug}?ctx=${scope}` }], [390]);
      record(lab.name, route, "no horizontal overflow at 390", rows[0].ok, `${rows[0].sw}/${rows[0].cw}`);
    } catch (e) {
      record(lab.name, route, "smoke run completed", false, String(e.message || e).slice(0, 160));
    } finally {
      await browser.close();
    }
  }
}

const failed = results.filter((r) => !r.ok);
for (const lab of LABS) {
  const mine = results.filter((r) => r.lab === lab.name && r.name !== undefined);
  const ok = mine.length > 0 && mine.every((r) => r.ok);
  labSummary.push(`${ok ? "PASS" : "FAIL"}  ${lab.name}`);
}
console.log("\n" + labSummary.join("\n"));
console.log(`${results.length - failed.length}/${results.length} smoke checks passed`);
process.exit(failed.length ? 1 : 0);
