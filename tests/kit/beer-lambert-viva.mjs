// Beer–Lambert viva scenario (Prompt 26 Part C).
// Run 1: credited practical -> result -> viva -> capture the completion text.
// Run 2: uncredited practical (blank taken late, after the readings) -> viva -> capture.
// Usage: node tests/kit/beer-lambert-viva.mjs   (needs preview on PREVIEW_URL)
import { launch, clickText, note, sleep, previewSync, engineValues, PREVIEW_URL } from "./kit.mjs";

const SLUG = "#/lab/experiment/beer-lambert-calibration";
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Bank questions for Beer–Lambert, read from the app's own data (answer key for the viva driver). */
async function vivaBank() {
  const d = await engineValues("src/data/beerLambert.ts");
  const v = await engineValues("src/data/viva.ts");
  const id = d.BEER_LAMBERT_DEFINITION.id;
  return { id, questions: v.VIVA_BANKS[id].questions };
}

async function pressControl(page, id) {
  const ok = await page.evaluate((id) => {
    const b = document.querySelector(`[data-bl-control="${id}"]`);
    if (!b || b.disabled) return false;
    b.click();
    return true;
  }, id);
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    const busy = await page.evaluate(() => document.querySelector("[data-bl-readout]")?.textContent.includes("…"));
    if (!busy) break;
  }
  await sleep(100);
  if (!ok) note("bl", `control not clickable: ${id}`);
  return ok;
}

/** Practical, then result, then viva. `late` takes the blank after the readings (uncredited). */
async function run(label, late) {
  const { browser, page, errors } = await launch({ width: 390, height: 844 });
  const out = { label, errors: errors.length };
  try {
    await page.goto(PREVIEW_URL + SLUG, { waitUntil: "networkidle0", timeout: 60000 });
    await sleep(800);
    await clickText(page, /Begin Experiment/, { timeout: 4000 });
    await sleep(800);
    for (const id of ["int-bl-pick-spectrophotometer", "int-bl-pick-cuvette", "int-bl-pick-standards", "int-bl-pick-blank", "int-bl-pick-unknown"]) await pressControl(page, id);
    if (!late) await pressControl(page, "int-bl-blank");
    for (let i = 0; i < 6; i++) await pressControl(page, `int-bl-read-${i}`);
    await pressControl(page, "int-bl-read-unknown");
    if (late) await pressControl(page, "int-bl-blank");
    const recorded = await page.evaluate(() => [...document.querySelectorAll("section li")].map((l) => l.textContent));
    const pts = recorded.slice(0, 6).map((t) => { const m = t.match(/^(\d+) mg\/L → ([\d.]+) AU/); return m ? [Number(m[1]), Number(m[2])] : null; });
    const unk = recorded[6]?.match(/([\d.]+) AU/);
    if (pts.some((p) => p === null) || !unk) throw new Error(`readings not parsed: ${JSON.stringify(recorded).slice(0, 200)}`);
    // The learner's own least-squares calculation from the recorded readings.
    const n = pts.length, mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
    const slope = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
    const b0 = my - slope * mx;
    const conc = (Number(unk[1]) - b0) / slope;
    await clickText(page, /Continue to Observe/, { timeout: 3000 }); await sleep(800);
    await clickText(page, /Continue to Calculate/, { timeout: 3000 }); await sleep(800);
    await page.evaluate((s, c) => {
      const set = (id, v) => { const el = document.getElementById(id); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
      set("bl-slope", s.toFixed(4)); set("bl-unknown", c.toFixed(2));
    }, slope, conc);
    await sleep(200);
    await page.evaluate(() => document.querySelector('input[value="c-interaction"]')?.click());
    await sleep(300);
    await clickText(page, /Continue to Interpret/, { timeout: 3000 }); await sleep(600);
    await clickText(page, /Continue to Result/, { timeout: 3000 }); await sleep(800);
    out.credit = await page.evaluate(() => document.querySelector("[data-bl-credit]")?.dataset.blCredit ?? null);
    out.typed = { slope: slope.toFixed(4), unknown: conc.toFixed(2) };
    await clickText(page, /Start the viva/, { timeout: 4000 });
    await sleep(900);

    // Answer every question from the bank's correct options.
    const bank = (await vivaBank()).questions;
    let answered = 0;
    for (let q = 0; q < 20; q++) {
      const text = await page.evaluate(() => document.querySelector('[aria-label="Viva question"]')?.innerText ?? null);
      if (!text) break;
      const item = bank.find((b) => norm(text).includes(norm(b.prompt)));
      if (!item) { note("viva", `no bank match for: ${norm(text).slice(0, 80)}`); break; }
      const correct = item.options.find((o) => o.correct);
      try {
        await clickText(page, new RegExp(esc(norm(correct.text))), { timeout: 3000 });
      } catch (e) {
        const vis = await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().width > 0).map((b) => `${(b.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60)}${b.disabled ? "[disabled]" : ""}`).slice(0, 25));
        note("viva", `option not clickable for "${norm(text).slice(0, 80)}" (wanted "${correct.text}"); visible buttons: ${vis.join(" | ")}`);
        throw e;
      }
      await sleep(250);
      await clickText(page, /Submit answer/, { timeout: 3000 });
      await sleep(400);
      answered++;
      await clickText(page, /Next question|See your result|Finish|Complete|See (the |your )?result/i, { timeout: 2500 }).catch(() => {});
      await sleep(500);
    }
    out.answered = answered;
    await page.waitForFunction(() => /Take the viva again/.test(document.body.innerText), { timeout: 8000 }).catch(() => {});
    out.completion = await page.evaluate(() => {
      const clean = (t) => (t || "").replace(/\s+/g, " ").trim();
      const paras = [...document.querySelectorAll("p")].map((p) => clean(p.innerText)).filter((t) => /Recorded on this device|Not counted toward completion|Not a completed assessment/.test(t));
      const label = document.querySelector("[data-bl-mastery-label]");
      return { statements: paras, mastery: label ? clean(label.innerText) : null };
    });
    out.complete = /Take the viva again/.test(await page.evaluate(() => document.body.innerText));
  } catch (e) {
    out.error = String(e.message || e).slice(0, 200);
  } finally {
    await browser.close();
  }
  return out;
}

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }
const bank = await vivaBank();
console.log(`bank: ${bank.id}, ${bank.questions.length} questions`);
const results = [];
results.push(await run("credited", false));
results.push(await run("uncredited (blank taken late)", true));
for (const r of results) console.log(JSON.stringify(r, null, 2));
const ok = results[0].credit && results[0].complete && results[0].completion?.mastery && results[1].complete;
console.log(ok ? "PASS  beer-lambert viva: both runs completed and labelled" : "FAIL  beer-lambert viva: see output");
process.exit(ok ? 0 : 1);
