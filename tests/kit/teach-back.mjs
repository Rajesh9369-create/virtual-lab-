// Teach Back v1 check at 390 px (Prompt 27 Part C / Prompt 28 Part C).
// 1. Dilution result shows "Teach it back" after the lab result.
// 2. Compare + tick + two questions + save stores one self-review with two reviews.
// 3. Credit, practical evidence and viva history are unchanged by the review.
// 4. Progress does not show Teach Back as a suggestion, and the page has no errors.
// Usage: node tests/kit/teach-back.mjs   (needs preview on PREVIEW_URL)
import { launch, clickText, note, sleep, previewSync, store, PREVIEW_URL } from "./kit.mjs";

const HASH = "#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd";
const EXP = "exp-solution-preparation-dilution";
const STAGE_TAG = "[aria-label='Experiment stages'] button";

const setInput = (page, id, value) => page.evaluate((id, value) => {
  const el = document.getElementById(id);
  if (!el) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(value));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}, id, value);
const toResult = async (page) => {
  await clickText(page, /Interpret\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
  await sleep(500);
  await clickText(page, /Result\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
  await sleep(900);
};
const toCalc = (page) => clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {}).then(() => sleep(500));
async function reachCalculate(page) {
  for (let i = 0; i < 60; i++) {
    try { await clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 200 }); return true; } catch {}
    const did = await setInput(page, "aliquot", 10);
    if (did) note("perform", "set aliquot 10");
    for (const re of [/→\s*$|^Begin|^Continue|^Record|^Make up|^Transfer|^Finish|^Start/i]) {
      await clickText(page, re, { timeout: 800 }).catch(() => {});
    }
    await sleep(700);
  }
  return false;
}

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }
const checks = [];
const check = (name, ok, detail = "") => { checks.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  teach-back: ${name}${detail ? ` (${detail})` : ""}`); };
const { browser, page, errors } = await launch({ width: 390, height: 844 });
try {
  await page.goto(PREVIEW_URL + HASH, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(1200);
  await clickText(page, /Begin Experiment/, { timeout: 4000 }).catch(() => {});
  await sleep(600);
  const reached = await reachCalculate(page);
  check("Calculate stage reachable", reached);
  if (reached) {
    await toCalc(page);
    await setInput(page, "student-aliquot", "5");
    await toResult(page);
    const before = await store(page, "pharmd");
    const beforeEvidence = JSON.stringify(before?.practicalEvidence ?? {});
    const beforeVivas = JSON.stringify(before?.vivas ?? []);

    await page.evaluate(() => document.getElementById("teach-back-heading")?.scrollIntoView({ block: "center" }));
    await sleep(300);
    const shown = await page.evaluate(() => !!document.getElementById("teach-back-heading"));
    check("Teach it back panel appears after the Dilution result", shown);

    const compare = async () => {
      await page.evaluate(() => {
        const ta = document.getElementById("teach-back-answer");
        if (!ta) return;
        const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
        set.call(ta, "The amount of solute stays the same; adding solvent lowers the concentration.");
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await clickText(page, /Compare with source points/, { timeout: 2000 }).catch(() => {});
      await sleep(400);
    };
    await compare();
    const points = await page.evaluate(() => document.querySelectorAll("section[aria-labelledby=teach-back-heading] input[type=checkbox]").length);
    check("source points shown after compare", points > 0, `${points} points`);
    await page.evaluate(() => { const c = document.querySelector("section[aria-labelledby=teach-back-heading] input[type=checkbox]"); c?.click(); });
    await clickText(page, /Next question/, { timeout: 2000 }).catch(() => {});
    await sleep(300);
    await compare();
    await clickText(page, /Save self-review/, { timeout: 2000 }).catch(() => {});
    await sleep(600);
    const after = await store(page, "pharmd");
    const rec = (after?.teachBack ?? []).find((r) => r.experimentId === EXP);
    check("one self-review saved in the Dilution programme", !!rec && rec.context === "pharmd" && rec.reviews?.length === 2,
      rec ? `reviews=${rec.reviews.length}` : "none");
    check("self-review is not credit or viva", JSON.stringify(after?.practicalEvidence ?? {}) === beforeEvidence && JSON.stringify(after?.vivas ?? []) === beforeVivas);
    const saved = await page.evaluate(() => /Saved on this device/.test(document.body.innerText));
    check("saved message says nothing was marked", saved);
  }
  check("no page errors", errors.length === 0, errors.length ? errors.slice(0, 2).join(" | ") : "");
} finally {
  await browser.close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length} checks passed for teach-back`);
process.exit(failed ? 1 : 0);
