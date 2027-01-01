// Prompt 28 Part B item 4, at 390 px.
// (a) Titration: Calculate with EMPTY working inputs, Result pressed. Captures the exact message.
// (b) Dilution: credited practical, viva with ONE wrong first attempt, finish,
//     Progress -> Revision shows that question, and its link opens the lab.
// Usage: node tests/kit/titration-empty-and-viva-revision.mjs   (needs preview on PREVIEW_URL)
import { launch, clickText, note, sleep, previewSync, engineValues, store, PREVIEW_URL } from "./kit.mjs";

const TIT = { hash: "#/lab/experiment/acid-base-titration", id: "exp-acid-base-titration" };
const DIL = { hash: "#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd", id: "exp-solution-preparation-dilution" };
const STAGE_TAG = "[aria-label='Experiment stages'] button";
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const primaryLabel = (page) => page.evaluate(() => {
  const btns = [...document.querySelectorAll("button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  const p = btns.find((b) => /→\s*$/.test((b.innerText || "").trim()) || /^(Select|Record|Continue|Begin)/.test((b.innerText || "").trim()));
  return p ? (p.innerText || "").trim().replace(/\s+/g, " ") : null;
});
const setInput = (page, id, value) => page.evaluate((id, value) => {
  const el = document.getElementById(id);
  if (!el) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(value));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}, id, value);
const stopcockState = (page) => page.evaluate(() => {
  const r = document.getElementById("stopcock");
  return r && r.getBoundingClientRect().width > 0 ? { value: Number(r.value), max: Number(r.max) } : null;
});
const toResult = async (page) => {
  await clickText(page, /Interpret\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
  await sleep(500);
  await clickText(page, /Result\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
  await sleep(900);
};
const toCalc = (page) => clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {}).then(() => sleep(500));

/** Titration endpoint from the engine (chooses stopcock values only). */
async function titrationEndpoint() {
  const t = await engineValues("src/engine/titration.ts");
  const d = await engineValues("src/data/experiments.ts");
  return t.indicatorEndpointVolume(d.TITRATION_EXPERIMENT.simulation.model);
}

/** Dilution and Titration share the same primary-action walk; titration also steps the stopcock. */
async function reachCalculate(page, lab, endpoint) {
  for (let i = 0; i < 80; i++) {
    try { await clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 200 }); return true; } catch {}
    const lbl = await primaryLabel(page);
    const sel = lbl && lbl.match(/^Select the (.+?) →/);
    if (sel) {
      const what = esc(sel[1]);
      try { await clickText(page, new RegExp(`^.*${what}`), { tag: "[aria-label]", timeout: 800 }); } catch {}
      await sleep(600);
    }
    if (lab === "titration" && endpoint !== null && !lbl) {
      const s = await stopcockState(page);
      if (s) {
        const target = Math.round(endpoint * 100) / 100;
        const cur = Math.round(s.value * 100) / 100;
        if (cur < target - 0.5 - 1e-9) await setInput(page, "stopcock", (target - 0.5).toFixed(2));
        else if (cur < target - 1e-9) await setInput(page, "stopcock", (cur + 0.01).toFixed(2));
        await sleep(250);
        await clickText(page, /^Record|→\s*$/i, { timeout: 300 }).catch(() => {});
        await sleep(400);
        continue;
      }
    }
    try { await clickText(page, /→\s*$|^Begin|^Continue|^Record|^Make up|^Transfer|^Finish|^Start/i, { timeout: 4000 }); }
    catch {
      const did = lab === "dilution" && (await setInput(page, "aliquot", 10));
      for (const re of [/Transfer the aliquot/, /Make up/, /Record/]) await clickText(page, re, { timeout: 600 }).catch(() => {});
      if (!did && lab === "dilution") return false;
      if (lab === "titration" && !did) {
        // Titration rail: Record/Calc are reached through the stopcock loop above.
      }
    }
    await sleep(800);
  }
  return false;
}

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }
const checks = [];
const check = (name, ok, detail = "") => { checks.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` (${detail})` : ""}`); };

// ---------------------------------------------------------------- (a) Titration, empty inputs
{
  const { browser, page, errors } = await launch({ width: 390, height: 844 });
  try {
    await page.goto(PREVIEW_URL + TIT.hash, { waitUntil: "networkidle0", timeout: 60000 });
    await sleep(1200);
    await clickText(page, /Begin Experiment/, { timeout: 4000 }).catch(() => {});
    await sleep(600);
    const endpoint = await titrationEndpoint();
    const reached = await reachCalculate(page, "titration", endpoint);
    check("(a) Titration Calculate reachable", reached);
    if (reached) {
      await sleep(600);
      const calcText = await page.evaluate(() => (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "));
      const shownOnCalc = calcText.match(/Complete the calculation[^.]*\.|not valid[^.]*\.|Insert recorded values/);
      note("a", `Calculate screen, empty inputs: ${shownOnCalc ? shownOnCalc[0] : "(no message on Calculate)"}`);
      await toResult(page);
      const msg = await page.evaluate(() => {
        const p = document.querySelector("[data-titration-check] p");
        return p ? (p.innerText || "").replace(/\s+/g, " ").trim() : null;
      });
      console.log(`      exact message on Result with empty working inputs: "${msg}"`);
      check("(a) Result with empty working inputs shows a message", !!msg, msg ?? "none");
      check("(a) message does not print a correct value", msg === null || !/\d\.\d{3,}|mol\/L/.test(msg));
    }
    check("(a) no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
  }
}

// ---------------------------------------------------------------- (b) Dilution viva, one wrong first attempt
{
  const dm = (await engineValues("src/data/experiments.ts")).DILUTION_EXPERIMENT.simulation.model;
  const ref = (await engineValues("src/engine/dilution.ts")).requiredAliquot(dm, dm.targetConcentration.initial, dm.targetVolume.initial);
  const bankAll = (await engineValues("src/data/viva.ts")).VIVA_BANKS;
  const bank = bankAll[(await engineValues("src/data/experiments.ts")).DILUTION_EXPERIMENT.id].questions;

  const { browser, page, errors } = await launch({ width: 390, height: 844 });
  let wrongPrompt = null;
  try {
    await page.goto(PREVIEW_URL + DIL.hash, { waitUntil: "networkidle0", timeout: 60000 });
    await sleep(1200);
    await clickText(page, /Begin Experiment/, { timeout: 4000 }).catch(() => {});
    await sleep(600);
    const reached = await reachCalculate(page, "dilution", null);
    check("(b) Dilution Calculate reachable", reached);
    if (reached) {
      await toCalc(page);
      await setInput(page, "student-aliquot", ref.toFixed(2));
      await toResult(page);
      const ev = (await store(page, "pharmd"))?.practicalEvidence?.[DIL.id];
      check("(b) practical credited before the viva", ev?.creditable === true);

      await clickText(page, /Start the viva/, { timeout: 5000 }).catch(() => note("b", "no Start the viva button"));
      await sleep(900);
      for (let q = 0; q < 20; q++) {
        const text = await page.evaluate(() => document.querySelector('[aria-label="Viva question"]')?.innerText ?? null);
        if (!text) break;
        const item = bank.find((b) => norm(text).includes(norm(b.prompt)));
        if (!item) { note("b", `no bank match: ${norm(text).slice(0, 80)}`); break; }
        // First question: deliberately pick a wrong option, once, and do not retry it.
        const pick = q === 0 ? item.options.find((o) => !o.correct) : item.options.find((o) => o.correct);
        if (q === 0) wrongPrompt = item.prompt;
        await clickText(page, new RegExp(esc(norm(pick.text))), { timeout: 3000 });
        await sleep(250);
        await clickText(page, /Submit answer/, { timeout: 3000 });
        await sleep(400);
        await clickText(page, /Next question|See your result|Finish|See (the |your )?result/i, { timeout: 2500 }).catch(() => {});
        await sleep(500);
      }
      await page.waitForFunction(() => /Take the viva again|See your result|Recorded on this device/.test(document.body.innerText), { timeout: 8000 }).catch(() => {});
      check("(b) viva finished and recorded", /Recorded on this device/.test(await page.evaluate(() => document.body.innerText)));
      check("(b) one wrong first-attempt question chosen", !!wrongPrompt);

      // Progress, scope pharmd.
      await page.goto(PREVIEW_URL + "#/progress?ctx=pharmd", { waitUntil: "networkidle0", timeout: 60000 });
      await sleep(900);
      const rev = await page.evaluate(() => {
        const sec = document.getElementById("revision-heading")?.closest("section");
        return sec ? [...sec.querySelectorAll("[data-revision-item]")].map((li) => ({
          kind: li.getAttribute("data-revision-item"),
          text: (li.innerText || "").replace(/\s+/g, " ").trim(),
          href: li.querySelector("a")?.getAttribute("href") ?? null,
        })) : null;
      });
      const hit = (rev || []).find((i) => i.kind === "viva-question" && wrongPrompt && i.text.includes(norm(wrongPrompt).slice(0, 40)));
      check("(b) Revision shows the wrong question", !!hit, hit ? hit.text.slice(0, 120) : `items: ${(rev || []).map((i) => i.kind).join(",")}`);
      if (hit) {
        check("(b) its link is the scoped Dilution lab", hit.href === "#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd", hit.href);
        await page.evaluate((h) => { [...document.querySelectorAll("[data-revision-item] a")].find((x) => x.getAttribute("href") === h)?.click(); }, hit.href);
        await sleep(1200);
        const opened = await page.evaluate(() => location.hash.includes("solution-preparation-by-dilution"));
        check("(b) link opens the Dilution lab", opened, await page.evaluate(() => location.hash));
      }
    }
    check("(b) no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
  }
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length} checks passed for item 4`);
process.exit(failed ? 1 : 0);
