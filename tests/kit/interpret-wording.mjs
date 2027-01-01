// Interpret wording scenario (Prompt 31, E-1).
// PK and Dose-response, 390 px, Pharm.D route.
//   1. Skip Calculate (go straight to the Interpret stage tab): the Interpret
//      stage must not say that a calculated result is shown.
//   2. Enter a value on Calculate, then return to Interpret: the sentence
//      "calculated result" must appear.
// Navigation is never blocked by this scenario; it only reads the text.
// Run: npm run verify:smoke (chained after smoke-five-labs.mjs).

import { launch, note, sleep, previewSync, PREVIEW_URL } from "./kit.mjs";

// Advance through the procedure as a student would, until Calculate is the current stage.
const STAGE_ORDER = ["intro", "prepare", "perform", "observe", "calc", "interpret", "result"];

const LABS = [
  { name: "PK", slug: "one-compartment-pharmacokinetics" },
  { name: "Dose-response", slug: "dose-response" },
];

const results = [];
const record = (lab, name, ok, detail = "") => {
  results.push({ lab, name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${lab}  ${name}${detail ? `  (${detail})` : ""}`);
};

const stageTabs = (page) => page.evaluate(() =>
  [...document.querySelectorAll("[aria-label='Experiment stages'] button")].map((b) => ({
    text: (b.innerText || "").replace(/\s+/g, " ").trim().toLowerCase(),
    disabled: b.disabled,
    current: b.getAttribute("aria-current") === "step",
  })));

/** Click the first enabled, visible stage tab whose text contains `word`. */
const clickTab = (page, word) => page.evaluate((word) => {
  for (const b of document.querySelectorAll("[aria-label='Experiment stages'] button")) {
    const box = b.getBoundingClientRect();
    const t = (b.innerText || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!b.disabled && box.width > 0 && t.includes(word)) { b.click(); return t; }
  }
  return null;
}, word);

async function clickButton(page, re, timeout = 3000) {
  const src = re.source;
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const hit = await page.evaluate((src) => {
      const re = new RegExp(src, "i");
      for (const b of document.querySelectorAll("button,[role=button]")) {
        const box = b.getBoundingClientRect();
        if (box.width === 0 || box.height === 0 || b.disabled) continue;
        const text = `${b.getAttribute("aria-label") || ""} ${b.innerText || ""}`.replace(/\s+/g, " ").trim();
        if (!re.test(text)) continue;
        b.scrollIntoView({ block: "center" });
        b.click();
        return text;
      }
      return null;
    }, src);
    if (hit) { await sleep(600); return hit; }
    await sleep(200);
  }
  return null;
}

/** Continue or arrow until the current stage is Calculate. Returns true if reached. */
async function advanceToCalculate(page) {
  for (let i = 0; i < 60; i++) {
    const tabs = await stageTabs(page);
    const cur = (tabs.find((t) => t.current)?.text ?? "");
    if (/calc/.test(cur)) return true;
    const hit =
      (await clickButton(page, /^Continue/i, 1000)) ??
      (await clickButton(page, /→\s*$/, 1000)) ??
      (await clickButton(page, /^Record response$/, 1000));
    if (hit) continue;
    const idx = STAGE_ORDER.findIndex((w) => cur.includes(w));
    let moved = false;
    for (const w of STAGE_ORDER.slice(idx + 1, STAGE_ORDER.indexOf("calc") + 1)) {
      if (tabs.some((t) => !t.disabled && t.text.includes(w)) && (await clickTab(page, w))) { moved = true; break; }
    }
    if (!moved) return false;
    await sleep(400);
  }
  return false;
}

const mainText = (page) => page.evaluate(() =>
  (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "));

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }

for (const lab of LABS) {
  const { browser, page } = await launch({ width: 390, height: 844 });
  try {
    await page.goto(PREVIEW_URL + `#/lab/experiment/${lab.slug}?ctx=pharmd`, { waitUntil: "networkidle0", timeout: 60000 });
    await sleep(900);

    // 1. Advance to Calculate, then skip it: open Interpret from the stage tabs.
    const reachedCalc = await advanceToCalculate(page);
    const jumped = reachedCalc ? await clickTab(page, "interpret") : null;
    await sleep(600);
    const cur1 = (await stageTabs(page)).find((t) => t.current)?.text ?? "";
    const text1 = await mainText(page);
    const atInterpret = /interpret/.test(cur1);
    record(lab.name, "Interpret reachable without Calculate", atInterpret && reachedCalc,
      reachedCalc ? (jumped ? `tab: ${jumped.slice(0, 20)}` : "Interpret tab not enabled") : "could not reach Calculate");
    record(lab.name, "without values: no \"calculated\" wording on Interpret",
      atInterpret && !/calculated/i.test(text1),
      /No values have been entered/.test(text1) ? "neutral sentence shown" : "neutral sentence not found");

    // 2. Enter a value on Calculate, then return to Interpret.
    const calc = await clickTab(page, "calc");
    await sleep(600);
    const typed = calc ? await page.evaluate(() => {
      const main = document.querySelector("main");
      const input = [...(main?.querySelectorAll("input") ?? [])].find((i) => i.offsetParent !== null && !i.disabled && i.type !== "hidden");
      return input ? (input.focus(), true) : false;
    }) : false;
    if (typed) {
      await page.keyboard.type("1.5");
      await sleep(300);
    }
    const back = await clickTab(page, "interpret");
    await sleep(600);
    const text2 = await mainText(page);
    record(lab.name, "entered value on Calculate: Interpret says calculated result",
      typed && !!back && /calculated result/.test(text2),
      typed ? "typed 1.5 into first Calculate input" : "no Calculate input found");
  } catch (e) {
    record(lab.name, "scenario completed", false, String(e.message || e).slice(0, 160));
  } finally {
    await browser.close();
  }
}

const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} interpret wording checks passed`);
note("interpret-wording", failed.length ? "FAIL" : "PASS");
process.exit(failed.length ? 1 : 0);
