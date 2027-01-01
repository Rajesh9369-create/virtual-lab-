// Personalised revision check at 390 px (Prompt 27 Part D).
// 1. Uncredited Dilution run (wrong aliquot)  -> Progress shows a practical suggestion with its reason.
// 2. Its link opens the Dilution lab.
// 3. Credited run (correct aliquot)           -> that suggestion is gone.
// 4. Touch-target scan on the Progress page at 390 px.
// Usage: node tests/kit/revision.mjs   (needs preview on PREVIEW_URL)
import { launch, clickText, note, sleep, previewSync, engineValues, store, PREVIEW_URL, touchScan } from "./kit.mjs";

const HASH = "#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd";
const PROGRESS = "#/progress?ctx=pharmd";
const EXP = "exp-solution-preparation-dilution";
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
const toResult = async (page) => {
  await clickText(page, /Interpret\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
  await sleep(500);
  await clickText(page, /Result\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {});
  await sleep(900);
};
const toCalc = (page) => clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 1500 }).catch(() => {}).then(() => sleep(500));

/** Advance the Dilution lab through its primary actions until Calculate is reachable. */
async function reachCalculate(page) {
  for (let i = 0; i < 60; i++) {
    try { await clickText(page, /Calc\b/, { tag: STAGE_TAG, timeout: 200 }); return true; } catch {}
    const lbl = await primaryLabel(page);
    const sel = lbl && lbl.match(/^Select the (.+?) →/);
    if (sel) {
      const what = sel[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      try { await clickText(page, new RegExp(`^.*${what}`), { tag: "[aria-label]", timeout: 800 }); } catch {}
      await sleep(600);
    }
    try { await clickText(page, /→\s*$|^Begin|^Continue|^Record|^Make up|^Transfer|^Finish|^Start/i, { timeout: 4000 }); }
    catch {
      const did = await setInput(page, "aliquot", 10);
      if (did) note("perform", "set aliquot 10");
      for (const re of [/Transfer the aliquot/, /Make up/, /Record/]) await clickText(page, re, { timeout: 600 }).catch(() => {});
      if (!did) return false;
    }
    await sleep(800);
  }
  return false;
}

/** Progress page: the revision list as the student sees it. */
async function revisionItems(page) {
  await page.goto(PREVIEW_URL + PROGRESS, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(900);
  return page.evaluate(() => {
    const sec = document.getElementById("revision-heading")?.closest("section");
    if (!sec) return { found: false, items: [], empty: false, text: "" };
    return {
      found: true,
      empty: !!sec.querySelector("[data-revision-empty]"),
      items: [...sec.querySelectorAll("[data-revision-item]")].map((li) => ({
        kind: li.getAttribute("data-revision-item"),
        text: (li.innerText || "").replace(/\s+/g, " ").trim(),
        href: li.querySelector("a")?.getAttribute("href") ?? null,
      })),
      text: (sec.innerText || "").replace(/\s+/g, " ").trim(),
    };
  });
}

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }
const checks = [];
const check = (name, ok, detail = "") => { checks.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  revision: ${name}${detail ? ` (${detail})` : ""}`); };
const { browser, page, errors } = await launch({ width: 390, height: 844 });
try {
  // Empty state first: nothing recorded yet on this device.
  const empty = await revisionItems(page);
  const emptyText = await page.evaluate(() => (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "));
  check("empty store shows 'Nothing to revise yet.'", /Nothing to revise yet\./.test(emptyText));

  // 1. Uncredited Dilution run.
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
    const ev = (await store(page, "pharmd"))?.practicalEvidence?.[EXP];
    check("uncredited run recorded (procedure complete, not creditable)", ev?.procedureComplete === true && ev?.creditable === false,
      `procedureComplete=${ev?.procedureComplete} creditable=${ev?.creditable} measurement=${ev?.measurementCode} calc=${ev?.calculationCode}`);

    // 2. Progress shows the suggestion with its reason, and the link opens the lab.
    const after = await revisionItems(page);
    const item = after.items.find((i) => i.kind === "practical" && /Dilution/.test(i.text));
    check("Progress shows a practical suggestion for Dilution", !!item, item ? item.text.slice(0, 120) : `items: ${after.items.map((i) => i.kind).join(",")}`);
    check("suggestion gives the reason in plain words", !!item && /Last run not credited: [^.]+\./.test(item.text), item?.text.match(/Last run not credited: [^.]+\./)?.[0] ?? "");
    check("suggestion is labelled self-study, not an assessment", /not an assessment/.test(after.text));
    if (item) {
      const expected = "#/lab/experiment/solution-preparation-by-dilution?ctx=pharmd";
      check("suggestion links to the scoped Dilution lab", item.href === expected, item.href);
      await page.evaluate((h) => { const a = [...document.querySelectorAll("[data-revision-item] a")].find((x) => x.getAttribute("href") === h); a?.click(); }, expected);
      await sleep(1200);
      const opened = await page.evaluate(() => location.hash.includes("solution-preparation-by-dilution") && /Dilution|dilution/.test(document.querySelector("main")?.innerText ?? ""));
      check("clicking the link opens the Dilution lab", opened, await page.evaluate(() => location.hash));
    }

    // 3. Credited run removes the practical suggestion.
    await page.goto(PREVIEW_URL + HASH, { waitUntil: "networkidle0", timeout: 60000 });
    await sleep(1200);
    const dm = (await engineValues("src/data/experiments.ts")).DILUTION_EXPERIMENT.simulation.model;
    const ref = (await engineValues("src/engine/dilution.ts")).requiredAliquot(dm, dm.targetConcentration.initial, dm.targetVolume.initial);
    const back = await reachCalculate(page);
    if (back) {
      await toCalc(page);
      await setInput(page, "student-aliquot", ref.toFixed(2));
      await toResult(page);
      const ev2 = (await store(page, "pharmd"))?.practicalEvidence?.[EXP];
      check("correct run credited", ev2?.creditable === true, `creditable=${ev2?.creditable}`);
      const later = await revisionItems(page);
      const still = later.items.some((i) => i.kind === "practical" && /Dilution/.test(i.text));
      check("credited run removes the practical suggestion", !still, still ? "suggestion still shown" : "");
    } else {
      check("returned to Calculate for the credited run", false);
    }
  }

  // 4. Touch targets on the Progress page at 390 px (kit scan, separate browser).
  const rows = await touchScan([{ name: "progress", hash: "/progress?ctx=pharmd" }], 390);
  const small = rows[0].small.filter((t) => !/Skip to content/i.test(t.text ?? t.label ?? JSON.stringify(t)));
  check("touchScan on Progress at 390: nothing under 44px except the skip link", small.length === 0, `${rows[0].small.length} total, ${small.length} non-skip: ${small.map((t) => `${t.tag}\"${t.text}\" ${t.w}x${t.h}`).join("; ")}`);
  check("no page errors", errors.length === 0, errors.length ? errors.slice(0, 2).join(" | ") : "");
} finally {
  await browser.close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length} checks passed for revision`);
process.exit(failed ? 1 : 0);
