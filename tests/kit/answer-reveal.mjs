// Answer-reveal scenario for Dilution and Titration (Prompt 25 Part E, extended in Prompt 26 Part B).
// Before acceptance, Calculate and Result must not print the correct value.
// After acceptance (credited), the reference value is shown.
// Usage: node tests/kit/answer-reveal.mjs dilution|titration   (needs preview on PREVIEW_URL)
import { launch, clickText, note, sleep, previewSync, engineValues, store, PREVIEW_URL } from "./kit.mjs";

const LABS = {
  dilution: { hash: "#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd", id: "exp-solution-preparation-dilution", scope: "pharmd" },
  titration: { hash: "#/lab/experiment/acid-base-titration", id: "exp-acid-base-titration", scope: "general-lab" },
};
const lab = process.argv[2];
if (!LABS[lab]) { console.log("usage: answer-reveal.mjs dilution|titration"); process.exit(2); }

const STAGE_TAG = "[aria-label='Experiment stages'] button";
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
  return r && r.getBoundingClientRect().width > 0 ? { value: Number(r.value), max: Number(r.max), step: Number(r.step) } : null;
});

/** Endpoint from the engine (not hand-typed). Used only to choose stopcock values. */
async function titrationEndpoint() {
  const t = await engineValues("src/engine/titration.ts");
  const d = await engineValues("src/data/experiments.ts");
  return t.indicatorEndpointVolume(d.TITRATION_EXPERIMENT.simulation.model);
}

/** Advances the lab through its primary actions until the Calculate stage is reachable. */
async function reachCalculate(page, endpoint) {
  for (let i = 0; i < 80; i++) {
    try { await clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 200 }); return true; } catch {}
    const lbl = await primaryLabel(page);
    const sel = lbl && lbl.match(/^Select the (.+?) →/);
    if (sel) {
      const what = sel[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      try { await clickText(page, new RegExp(`^.*${what}`), { tag: "[aria-label]", timeout: 800 }); } catch {}
      await sleep(600);
    }
    // Titration: approach the endpoint with the stopcock range input. Jump to 0.5 mL short, then 0.01 mL steps.
    // Stop as soon as a primary action (Record) is enabled. Never step past the endpoint.
    if (lab === "titration" && endpoint !== null && !lbl) {
      const s = await stopcockState(page);
      if (s) {
        const target = Math.round(endpoint * 100) / 100;
        const cur = Math.round(s.value * 100) / 100;
        if (cur < target - 0.5 - 1e-9) {
          await setInput(page, "stopcock", (target - 0.5).toFixed(2));
          note("titrate", `stopcock jump to ${(target - 0.5).toFixed(2)} (endpoint ${target})`);
        } else if (cur < target - 1e-9) {
          await setInput(page, "stopcock", (cur + 0.01).toFixed(2));
          note("titrate", `stopcock step to ${(cur + 0.01).toFixed(2)}`);
        }
        await sleep(250);
        try { await clickText(page, /^Record|→\s*$/i, { timeout: 300 }); } catch {}
        await sleep(400);
        continue;
      }
    }
    try { await clickText(page, /→\s*$|^Begin|^Continue|^Record|^Make up|^Transfer|^Finish|^Start/i, { timeout: 4000 }); }
    catch {
      // Dilution Perform-stage controls that are not primary arrows.
      const did = lab === "dilution" && (await setInput(page, "aliquot", 10));
      if (did) note("perform", "set aliquot 10");
      for (const re of [/Transfer the aliquot/, /Make up/, /Record/]) await clickText(page, re, { timeout: 600 }).catch(() => {});
      if (!did) {
        const rail = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((b) => `${(b.innerText || "").replace(/\s+/g, " ").trim()}${b.disabled ? "[disabled]" : ""}`), STAGE_TAG);
        note("reach", `no primary action at step ${i} (${lbl}); rail: ${rail.join(" | ")}`);
        return false;
      }
    }
    await sleep(800);
  }
  return false;
}

/** Interpret, then Result (the rail only enables Result after Interpret). */
const toResult = async (page) => {
  await clickText(page, /Interpret\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
  await sleep(500);
  await clickText(page, /Result\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
  await sleep(900);
};
const automatic = (page) => page.evaluate(() => {
  for (const label of [...document.querySelectorAll("p")].filter((p) => /automatic working/i.test(p.innerText || ""))) {
    const big = label.nextElementSibling?.querySelector("p.text-3xl");
    if (big) return { found: true, big: big.innerText.trim() };
  }
  return { found: false, big: null };
});
const pageText = (page) => page.evaluate(() => (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "));
/** Volume the learner recorded for the endpoint (from the Result observations list). */
const recordedVolume = (page) => page.evaluate(() => {
  for (const li of document.querySelectorAll("li")) {
    const spans = [...li.querySelectorAll("span")].map((s) => s.innerText.trim());
    if (spans.length >= 2 && /volume used|used/i.test(spans[0])) {
      const n = parseFloat(spans[1]);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
});

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }
const { browser, page, errors } = await launch({ width: 390, height: 844 });
const checks = [];
const check = (name, ok, detail = "") => { checks.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${lab}: ${name}${detail ? ` (${detail})` : ""}`); };
try {
  const endpoint = lab === "titration" ? await titrationEndpoint() : null;
  if (lab === "titration") check("engine endpoint computed", endpoint !== null, `endpoint ${endpoint} mL`);
  await page.goto(PREVIEW_URL + LABS[lab].hash, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(1200);
  await clickText(page, /Begin Experiment/, { timeout: 4000 }).catch(() => {});
  await sleep(600);
  const reached = await reachCalculate(page, endpoint);
  check("Calculate stage reachable", reached);
  if (reached) {
    await sleep(900);
    const a = await automatic(page);
    check("Calculate: automatic working prints no value before submission", a.found && !/\d/.test(a.big || ""), `shows "${a.big}"`);

    // A learner inserts recorded values into the working inputs. The working must still print no value.
    await clickText(page, /Insert recorded values/, { timeout: 1500 }).catch(() => note("reach", "no Insert recorded values button"));
    await sleep(700);
    const a2 = await automatic(page);
    check("Calculate: automatic working prints no value after inserting recorded values", a2.found && !/\d/.test(a2.big || ""), `shows "${a2.big}"`);

    if (lab === "titration") {
      // Wrong entry first, then the Result hint must carry no correct number.
      await toResult(page);
      let t = await pageText(page);
      check("Result before submission: no reference concentration", !/Reference concentration/.test(t));
      await clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
      await sleep(500);
      await setInput(page, "student-answer", "0.2");
      note("diag", `student-answer after wrong write: ${await page.evaluate(() => { const e = document.getElementById("student-answer"); return e ? `value=${e.value}` : "missing"; })}`);
      await sleep(300);
      await toResult(page);
      t = await pageText(page);
      const leakWrong = t.match(/Reference concentration: \S+|From your readings: \S+|reference \d/);
      if (!/Arithmetic check|Measurement check|Both checks/.test(t)) {
        const i = t.indexOf("Interpretation");
        note("diag", `result text after wrong entry: ${t.slice(Math.max(0, i - 200), i + 300)}`);
      }
      check("Result after wrong entry: hint shown, no correct number", !leakWrong && /Arithmetic check|Measurement check|Both checks/.test(t), leakWrong ? `leak "${leakWrong[0]}"` : "");

      // Correct entry from the recorded volume: c = M(base) × V(base) ÷ V(acid).
      const vUsed = await recordedVolume(page);
      const expected = vUsed === null ? null : (0.1 * vUsed) / 10;
      await clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
      await sleep(500);
      if (expected !== null) await setInput(page, "student-answer", expected.toFixed(4));
      await sleep(300);
      await toResult(page);
      t = await pageText(page);
      check("Result after correct entry: reference concentration shown", /Reference concentration: 0\.1000 mol\/L/.test(t));
      const s = await store(page, LABS[lab].scope);
      const ev = s?.practicalEvidence?.[LABS[lab].id];
      if (ev?.creditable !== true) note("diag", `evidence: ${JSON.stringify(ev)?.slice(0, 400)} scopes: ${Object.keys(s ?? {}).join(",")}`);
      check("accepted and credited (practicalEvidence.creditable)", ev?.creditable === true, `recorded volume ${vUsed} mL, typed ${expected?.toFixed(4)}`);
    } else {
      await clickText(page, /Result\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
      await sleep(900);
      let t = await pageText(page);
      const printed = t.match(/Reference V₁ = \d|From your readings: \d|reference \d|mL, the reference|Correct: V₁ = [\d.]+ × [\d.]+ ÷ [\d.]+ = [\d.]+ mL/);
      check("result shows no reference or correct value before acceptance", !printed, printed ? `found "${printed[0]}"` : "");
      check("result page rendered (not blank)", /Hint:|Assessment|Result/.test(t) && t.length > 200, `${t.length} chars`);

      // Wrong typed aliquot, then the correct one (reference from the engine, default target).
      const dm = (await engineValues("src/data/experiments.ts")).DILUTION_EXPERIMENT.simulation.model;
      const ref = (await engineValues("src/engine/dilution.ts")).requiredAliquot(dm, dm.targetConcentration.initial, dm.targetVolume.initial);
      await clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
      await sleep(500);
      await setInput(page, "student-aliquot", "5");
      await toResult(page);
      t = await pageText(page);
      const leakWrong = t.match(/Reference V₁ = \d|reference V₁|\(\d+\.\d\d mL\)/);
      check("Result after wrong aliquot: no reference volume", !leakWrong && /Arithmetic error|Conceptual error/.test(t), leakWrong ? `leak "${leakWrong[0]}"` : "");
      await clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
      await sleep(500);
      await setInput(page, "student-aliquot", ref.toFixed(2));
      await toResult(page);
      t = await pageText(page);
      check("Result after correct aliquot: reference volume shown", t.includes(`Reference V₁ = ${ref.toFixed(2)} mL`), `expected ${ref.toFixed(2)} mL`);
      const st = await store(page, LABS[lab].scope);
      const ev = st?.practicalEvidence?.[LABS[lab].id];
      if (ev?.creditable !== true) note("diag", `evidence: ${JSON.stringify(ev)?.slice(0, 300)}`);
      check("accepted and credited (practicalEvidence.creditable)", ev?.creditable === true);
    }
  }
} catch (e) {
  check("scenario ran to completion", false, String(e.message || e).slice(0, 160));
} finally {
  await browser.close();
}
console.log(`${checks.filter((c) => c.ok).length}/${checks.length} checks passed for ${lab}${errors.length ? `; page errors: ${errors.length}` : ""}`);
process.exit(checks.every((c) => c.ok) && checks.length > 0 ? 0 : 1);
