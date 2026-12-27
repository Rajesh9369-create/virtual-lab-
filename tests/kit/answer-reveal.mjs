// Answer-reveal scenario for Dilution and Titration (Prompt 25 Part E).
// Before acceptance, Calculate and Result must not print the correct value.
// Usage: node tests/kit/answer-reveal.mjs dilution|titration   (needs preview on PREVIEW_URL)
import { launch, clickText, note, sleep, previewSync, PREVIEW_URL } from "./kit.mjs";

const LABS = {
  dilution: { hash: "#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd" },
  titration: { hash: "#/lab/experiment/acid-base-titration?ctx=bpharm" },
};
const lab = process.argv[2];
if (!LABS[lab]) { console.log("usage: answer-reveal.mjs dilution|titration"); process.exit(2); }

const STAGE_TAG = "[aria-label='Experiment stages'] button";
const primaryLabel = (page) => page.evaluate(() => {
  const btns = [...document.querySelectorAll("button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  const p = btns.find((b) => /→\s*$/.test((b.innerText || "").trim()) || /^(Select|Record|Continue|Begin)/.test((b.innerText || "").trim()));
  return p ? (p.innerText || "").trim().replace(/\s+/g, " ") : null;
});

/** Advances the lab through its primary actions until the Calculate stage is reachable. */
async function reachCalculate(page) {
  for (let i = 0; i < 60; i++) {
    try { await clickText(page, /^\s*\d*\s*Calc\b/, { tag: STAGE_TAG, timeout: 200 }); return true; } catch {}
    const lbl = await primaryLabel(page);
    const sel = lbl && lbl.match(/^Select the (.+?) →/);
    if (sel) {
      const what = sel[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      try { await clickText(page, new RegExp(`^.*${what}`), { tag: "[aria-label]", timeout: 800 }); } catch {}
      await sleep(600);
    }
    try { await clickText(page, /→\s*$|^Begin|^Continue|^Record|^Make up|^Transfer|^Finish|^Start/i, { timeout: 4000 }); }
    catch {
      // Perform-stage controls that are not primary arrows: set the aliquot, then transfer and make up.
      const did = await page.evaluate(() => {
        const r = document.getElementById("aliquot");
        if (!r || r.getBoundingClientRect().width === 0) return false;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(r, "10");
        r.dispatchEvent(new Event("input", { bubbles: true }));
        r.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      });
      if (did) note("perform", "set aliquot 10");
      for (const re of [/Transfer the aliquot/, /Make up/, /Record/]) {
        await clickText(page, re, { timeout: 600 }).catch(() => {});
      }
      // Titration: deliver titrant through the stopcock range input (same engine action as the lab control).
      if (!did && lab === "titration") {
        const next = await page.evaluate(() => {
          const r = document.getElementById("stopcock");
          if (!r || r.getBoundingClientRect().width === 0) return null;
          const v = Math.min(Number(r.max), Number(r.value) + 5);
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(r, String(v));
          r.dispatchEvent(new Event("input", { bubbles: true }));
          r.dispatchEvent(new Event("change", { bubbles: true }));
          return { to: v, max: Number(r.max) };
        });
        if (next) { note("titrate", `stopcock set to ${next.to} (max ${next.max})`); await sleep(700); continue; }
      }
      if (!did) {
        const rail = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((b) => `${(b.innerText || "").replace(/\s+/g, " ").trim()}${b.disabled ? "[disabled]" : ""}`), STAGE_TAG);
        note("reach", `no primary action at step ${i} (${lbl}); rail: ${rail.join(" | ")}`);
        const vis = await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().width > 0).map((b) => `${(b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 50)}${b.disabled ? "[disabled]" : ""}`).filter(Boolean).slice(0, 30));
        note("diag", `visible buttons: ${vis.join(" | ")}`);
        return false;
      }
    }
    await sleep(800);
  }
  return false;
}

/** The big figure in the "Automatic working" box, plus the page's visible text in the stage. */
const automatic = (page) => page.evaluate(() => {
  for (const label of [...document.querySelectorAll("p")].filter((p) => /automatic working/i.test(p.innerText || ""))) {
    const big = label.nextElementSibling?.querySelector("p.text-3xl");
    if (big) return { found: true, big: big.innerText.trim() };
  }
  return { found: false, big: null };
});
const pageText = (page) => page.evaluate(() => (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "));

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }
const { browser, page, errors } = await launch({ width: 390, height: 844 });
const checks = [];
const check = (name, ok, detail = "") => { checks.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${lab}: ${name}${detail ? ` (${detail})` : ""}`); };
try {
  await page.goto(PREVIEW_URL + LABS[lab].hash, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(1200);
  await clickText(page, /Begin Experiment/, { timeout: 4000 }).catch(() => {});
  await sleep(600);
  const reached = await reachCalculate(page);
  check("Calculate stage reachable", reached);
  if (reached) {
    await sleep(900);
    const a = await automatic(page);
    check("automatic working shows no digits before acceptance", a.found && !/\d/.test(a.big || ""), `shows "${a.big}"`);
    if (!a.found) {
      const snip = await page.evaluate(() => { const m = (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "); const i = m.search(/Automatic|Calculate|Formula/); return m.slice(Math.max(0, i), Math.max(0, i) + 300); });
      note("diag", `calc text: ${snip}`);
    }
    await clickText(page, /^\s*\d*\s*Result/, { tag: STAGE_TAG, timeout: 1500 }).then(() => check("Result stage reachable", true), () => check("Result stage reachable", false));
    await sleep(900);
    const t = await pageText(page);
    const printed = t.match(/Reference V₁ = \d|From your readings: \d|reference \d|mL, the reference|Correct: V₁ = [\d.]+ × [\d.]+ ÷ [\d.]+ = [\d.]+ mL/);
    check("result shows no reference or correct value before acceptance", !printed, printed ? `found "${printed[0]}"` : "");
    const rendered = /Hint:|Assessment|Result/.test(t) && t.length > 200;
    check("result page rendered (not blank)", rendered, `${t.length} chars`);
  }
} catch (e) {
  check("scenario ran to completion", false, String(e.message || e).slice(0, 160));
} finally {
  await browser.close();
}
console.log(`${checks.filter((c) => c.ok).length}/${checks.length} checks passed for ${lab}${errors.length ? `; page errors: ${errors.length}` : ""}`);
process.exit(checks.every((c) => c.ok) && checks.length > 0 ? 0 : 1);
