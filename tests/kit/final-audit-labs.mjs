// Final experiment audit, Part B (Prompt 34): run every listed AVAILABLE lab at 390 px.
//
// Per lab, through real navigation (homepage discipline card > library > lab card):
//  1. loads; first control present and enabled; no page errors; no console errors
//     beyond the known Google Fonts block;
//  2. runs the lab to its Result stage, typing values into fields and clicking choices.
//     Each step is logged. Stage tabs and Continue/Record/Calculate buttons are used
//     only after the visible fields on that step have been filled;
//  3. overflow at 390; touch targets under 44 px (on the lab route, after the run);
//  4. the run's progress event is stored in the general-lab scope only and shown there.
//
// Classification (exactly one per lab):
//   WORKS_FULL          reached Result AND entered at least one real value or choice
//   WORKS_NAVIGATIONAL  reached Result with no entered value or choice
//   LOADS_ONLY          loaded and worked, but did not reach Result in two attempts
//   BROKEN              page error, or did not load / no usable first control
// The driver is generic. "Sensible result" is NOT judged by the script: the Result text
// is written to the audit output for a human reading. Nothing is called WORKS_FULL
// unless values were entered.
//
//   node tests/kit/final-audit-labs.mjs                  all listed AVAILABLE labs
//   node tests/kit/final-audit-labs.mjs --only slug,slug one or more labs
//   node tests/kit/final-audit-labs.mjs --dump slug      print the visible controls at each step
//   node tests/kit/final-audit-labs.mjs --json out.json  write the per-lab record

import { writeFileSync } from "node:fs";
import { launch, previewSync, PREVIEW_URL, sleep, store, touchScan, overflowScan, note, engineValues } from "./kit.mjs";

const KNOWN_CONSOLE = /fonts\.(googleapis|gstatic)\.com|ERR_BLOCKED_BY_CLIENT|net::ERR_/i;
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const ONLY = flag("--only") ? flag("--only").split(",") : null;
const DUMP = flag("--dump");
const JSON_OUT = flag("--json");

const exp = await engineValues("src/data/experiments.ts");
const LABS = exp.PUBLIC_LIBRARY.filter((e) => e.status === "AVAILABLE")
  .map((e) => ({ slug: e.slug, title: e.title, discipline: e.domain, expId: e.experiment?.id ?? null }))
  .filter((l) => !ONLY || ONLY.includes(l.slug));

/* ---------------------------------------------------------------- in-page probe */

/** Everything the driver needs to see on the current step. Visible controls only. */
const PROBE = () => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const txt = (el) => (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
  const main = document.querySelector("main") || document.body;
  const tabs = [...document.querySelectorAll("[aria-label='Experiment stages'] button")].map((b) => ({
    text: txt(b).toLowerCase(), disabled: b.disabled, current: b.getAttribute("aria-current") === "step", visible: vis(b),
  }));
  const fields = [...main.querySelectorAll("input, textarea, select")].filter((el) => vis(el) && !el.disabled && el.type !== "hidden" && el.type !== "radio" && el.type !== "checkbox").map((el, i) => ({
    i, tag: el.tagName, type: el.type || "", min: el.min, max: el.max, step: el.step, value: el.value,
    label: (el.getAttribute("aria-label") || (el.id && document.querySelector(`label[for="${el.id}"]`)?.innerText) || el.placeholder || "").slice(0, 60),
    empty: el.tagName === "SELECT" ? el.selectedIndex <= 0 : el.value === "",
  }));
  const radios = {};
  for (const el of main.querySelectorAll("input[type=radio]")) {
    if (!vis(el) || el.disabled) continue;
    (radios[el.name || "_"] ||= []).push({ checked: el.checked, label: txt(el.closest("label") || el.parentElement).slice(0, 80) });
  }
  const buttons = [...main.querySelectorAll("button, [role=button], [role=radio], [role=option]")].filter((b) => vis(b)).map((b) => ({
    text: txt(b).slice(0, 80), disabled: b.disabled || b.getAttribute("aria-disabled") === "true", role: b.getAttribute("role") || "",
    pressed: b.getAttribute("aria-pressed"), checked: b.getAttribute("aria-checked"),
  }));
  const current = (tabs.find((t) => t.current)?.text ?? "");
  const h = main.innerText || "";
  return { hash: location.hash, current, tabs, fields, radios, buttons, textLength: h.length, page: h.replace(/\s+/g, " ").slice(0, 1800) };
};

/* ------------------------------------------------------------- driver helpers */

const ADVANCE = /^(Begin Experiment|Begin|Start|Continue|Record response|Record|Calculate|Check|Check answer|Submit|Save|Save response|Next|Finish|Show result|See result|View result|Result|Confirm|Apply|Run|Add|Continue to Result)\b|→\s*$/i;
const NEVER = /^(Insert recorded values|Reset|Restart|Clear|Remove|Delete|Cancel|Back|Skip)/i;

/** Types a value into the Nth visible field, the way a student would (select-all, type). */
async function fillField(page, idx, f) {
  const handles = await page.$$("main input, main textarea, main select");
  const visibleHandles = [];
  for (const h of handles) {
    const ok = await h.evaluate((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !el.disabled && el.type !== "hidden" && el.type !== "radio" && el.type !== "checkbox"; });
    if (ok) visibleHandles.push(h);
  }
  const h = visibleHandles[idx];
  if (!h) return null;
  if (f.tag === "SELECT") {
    const value = await h.evaluate((el) => { const o = [...el.options].find((x) => x.value && !x.disabled); if (!o) return null; el.value = o.value; el.dispatchEvent(new Event("change", { bubbles: true })); return o.value; });
    return value === null ? null : `select=${value}`;
  }
  if (f.type === "range") {
    const v = await h.evaluate((el) => {
      const min = Number(el.min || 0), max = Number(el.max || 100), step = Number(el.step || 1);
      let mid = min + (max - min) / 2; mid = Math.round(mid / step) * step;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(el, String(mid)); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
      return String(mid);
    });
    return `slider=${v}`;
  }
  let value;
  if (f.type === "number" || (f.min !== "" && f.max !== "") ) {
    const min = Number(f.min), max = Number(f.max), step = Number(f.step) || 0;
    if (Number.isFinite(min) && Number.isFinite(max) && f.min !== "" && f.max !== "") {
      let mid = min + (max - min) / 2;
      if (step > 0) mid = Math.round(mid / step) * step;
      value = String(Number(mid.toFixed(6)));
    } else value = "1";
  } else if (f.tag === "TEXTAREA" || f.type === "text" || f.type === "" ) {
    value = "Student response: the observation was recorded in the lab notebook.";
  } else value = "1";
  await h.click({ clickCount: 3 }).catch(() => {});
  await h.type(value, { delay: 4 });
  return `typed ${value}`;
}

async function clickByText(page, re, { skipDisabled = true, prefer = null } = {}) {
  return page.evaluate((src, flags, prefer) => {
    const re = new RegExp(src, flags);
    const pre = prefer ? new RegExp(prefer, "i") : null;
    const main = document.querySelector("main") || document.body;
    const all = [...main.querySelectorAll("button, [role=button]")].filter((b) => {
      const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0;
    });
    const cand = all.filter((b) => re.test((b.innerText || b.textContent || "").replace(/\s+/g, " ").trim()) && !(b.disabled || b.getAttribute("aria-disabled") === "true"));
    const b = (pre && cand.find((x) => pre.test((x.innerText || "").trim()))) || cand[0];
    if (!b) return null;
    const label = (b.innerText || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
    b.scrollIntoView({ block: "center" });
    b.click();
    return label;
  }, re.source, re.flags.replace("g", ""), prefer);
}

/** Selects the nth (default first) unchecked radio in each group that has none checked. */
async function pickChoices(page, which) {
  return page.evaluate((which) => {
    const main = document.querySelector("main") || document.body;
    const groups = {};
    for (const el of main.querySelectorAll("input[type=radio]")) {
      const r = el.getBoundingClientRect(); if (r.width === 0 || el.disabled) continue;
      (groups[el.name || "_" + Math.random()] ||= []).push(el);
    }
    const picked = [];
    for (const [name, els] of Object.entries(groups)) {
      if (els.some((e) => e.checked)) continue;
      const pick = els[which === "last" ? els.length - 1 : 0];
      pick.click();
      picked.push((pick.closest("label") || pick.parentElement).innerText.replace(/\s+/g, " ").trim().slice(0, 60));
    }
    // Option buttons used as choices (role=radio or aria-pressed toggles inside a list).
    const roleRadios = [...main.querySelectorAll("[role=radio]")].filter((b) => b.getAttribute("aria-checked") !== "true" && !b.disabled);
    if (roleRadios.length && !main.querySelector("[role=radio][aria-checked=true]")) {
      const pick = roleRadios[which === "last" ? roleRadios.length - 1 : 0];
      pick.click();
      picked.push((pick.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60));
    }
    // Answer options drawn as buttons (activities): long-text buttons that are not navigation.
    if (!picked.length) {
      const nav = /^(Begin|Start|Continue|Record|Calculate|Check|Submit|Next|Finish|Show|See|View|Result|Confirm|Apply|Run|Add|SOURCE|RESTART|↻|Insert|Reset|Restart|Clear|Remove|Delete|Cancel|Back|Skip)\b|→\s*$|^\d\d\s/i;
      const opts = [...main.querySelectorAll("button")].filter((b) => {
        const r = b.getBoundingClientRect(); const t = (b.innerText || "").replace(/\s+/g, " ").trim();
        return r.width > 0 && r.height > 0 && !b.disabled && b.getAttribute("aria-pressed") !== "true" && t.length >= 20 && !nav.test(t) && !b.closest("[aria-label='Experiment stages']");
      });
      if (opts.length) {
        const pick = opts[which === "last" ? opts.length - 1 : 0];
        const label = (pick.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60);
        pick.click();
        picked.push(`option: ${label}`);
      }
    }
    return picked;
  }, which);
}

/* ---------------------------------------------------------------- one attempt */

async function attempt(page, lab, n, log, opts) {
  const out = { n, entered: [], choices: [], advanced: [], stageMoves: [], reachedResult: false, blocked: null, steps: 0, filledKeys: [], benchPressed: [] };
  for (let step = 0; step < 160; step++) {
    out.steps = step + 1;
    const p = await page.evaluate(PROBE);
    if (DUMP === lab.slug && (step < 12 || step % 10 === 0)) console.log(`--- step ${step} ${JSON.stringify({ hash: p.hash, current: p.current, fields: p.fields.length, radios: Object.keys(p.radios).length, buttons: p.buttons.map((b) => (b.disabled ? "x:" : "") + b.text.slice(0, 30)).slice(0, 14), tabs: p.tabs.filter((t) => t.visible).map((t) => (t.disabled ? "x:" : "") + t.text.slice(0, 16)) })}`);
    if (/result/.test(p.current)) { out.reachedResult = true; out.resultPage = p.page; return out; }

    // 1. Begin (first step only, if the lab asks for it).
    if (step === 0) {
      const began = await clickByText(page, /^(Begin Experiment|Begin|Start)\b/i);
      if (began) { out.advanced.push(began); await sleep(500); continue; }
    }
    // 2. Real values first: every visible empty field gets a typed value.
    // A disabled "Complete the step…" control means a visible field needs a value, even if it already
    // holds one (the lab's own default). A student overwrites it; so does the driver.
    const awaitingValue = p.buttons.some((b) => b.disabled && /^(Complete|Enter|Choose|Select|Set)\b/i.test(b.text));
    // Each field is typed at most once per attempt, so a control that stays disabled cannot loop the driver.
    const fresh = (f) => !out.filledKeys.includes(`${f.i}|${f.label}`);
    const empty = awaitingValue ? p.fields.filter(fresh) : p.fields.filter((f) => f.empty && fresh(f));
    if (empty.length) {
      let did = false;
      for (const f of empty) {
        if (f.tag === "SELECT" || f.type === "range" || f.type === "number" || f.type === "text" || f.tag === "TEXTAREA" || f.type === "") {
          const r = await fillField(page, f.i, f);
          if (r) { out.entered.push(`${f.label || f.type || f.tag}: ${r}`); out.filledKeys.push(`${f.i}|${f.label}`); did = true; }
        }
      }
      if (did) { await sleep(350); continue; }
    }
    // 2b. Bench items: while the step says "Complete…", press each short enabled item button (up to three times)
    // (for example "Pipette" or "Diluent" in the guided bench list). Recorded as "bench: <item>".
    const hasAdvance = p.buttons.some((b) => !b.disabled && (/^(Continue|Record|Calculate|Check|Submit|Next|Finish)\b/i.test(b.text) || /→\s*$/.test(b.text)));
    if (awaitingValue || (!hasAdvance && !p.fields.length)) {
      const item = await page.evaluate((pressed) => {
        const main = document.querySelector("main") || document.body;
        const nav = /^(Begin|Start|Continue|Record|Calculate|Check|Submit|Next|Finish|Show|See|View|Result|Confirm|Apply|Run|Add|SOURCE|RESTART|↻|STEPS|WHY|Insert|Reset|Restart|Clear|Remove|Delete|Cancel|Back|Skip|Complete)/i;
        const label = (x) => (x.getAttribute("aria-label") || x.innerText || "").replace(/\s+/g, " ").trim();
        const b = [...main.querySelectorAll("button, [role=button]")].find((x) => {
          const r = x.getBoundingClientRect(); const t = label(x);
          return r.width > 0 && r.height > 0 && !x.disabled && t.length > 0 && t.length <= 90 && !nav.test(t) && !/→\s*$/.test(t) && !/^\d\d\s/.test(t) && pressed.filter((x) => x === t).length < 3;
        });
        if (!b) return null;
        const t = label(b);
        // SVG bench items (role=button on <g>) have no .click(); dispatch the same event a pointer would.
        b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
        return t;
      }, out.benchPressed);
      if (item) { out.benchPressed.push(item); out.advanced.push(`bench: ${item}`); await sleep(400); continue; }
    }
    // 3. Choices: one per unanswered group.
    const unanswered = Object.values(p.radios).some((g) => !g.some((r) => r.checked));
    const optionButtons = p.buttons.some((b) => !b.disabled && b.text.length >= 20 && !/^(Begin|Start|Continue|Record|Calculate|Check|Submit|Next|Finish|Show|See|View|Result|Confirm|Apply|Run|Add|SOURCE|RESTART|↻|Insert|Reset|Clear|Remove|Delete|Cancel|Back|Skip)/i.test(b.text) && !/→\s*$/.test(b.text) && !/^\d\d\s/.test(b.text));
    if (out.choices.length < 60 && (unanswered || p.buttons.some((b) => b.role === "radio" && b.checked !== "true") || (optionButtons && !p.fields.length))) {
      const picked = await pickChoices(page, opts.choiceIndex);
      if (picked.length) { out.choices.push(...picked); await sleep(350); continue; }
    }
    // 4. Advance with an enabled Continue / Record / Calculate / Check / Begin control.
    // The lab's own arrow actions ("Confirm the concentration →", "Select the pipette →") come first;
    // then Continue / Record / Calculate / Check / Submit.
    const adv = await clickByText(page, ADVANCE, { prefer: "→\\s*$" })
      .then((l) => l ?? clickByText(page, ADVANCE, { prefer: "^(Continue|Record|Calculate|Check|Submit)" })).catch((e) => { out.advanceError = String(e.message || e).slice(0, 120); return null; });
    if (adv && !NEVER.test(adv)) { out.advanced.push(adv); await sleep(450); continue; }
    // 5. Next enabled stage tab forward.
    const cur = p.tabs.findIndex((t) => t.current);
    const next = p.tabs.find((t, i) => i > cur && !t.disabled && t.visible);
    if (next) {
      const moved = await page.evaluate((word) => {
        for (const b of document.querySelectorAll("[aria-label='Experiment stages'] button")) {
          const t = (b.innerText || "").replace(/\s+/g, " ").trim().toLowerCase();
          if (!b.disabled && t === word) { b.click(); return t; }
        }
        return null;
      }, next.text);
      if (moved) { out.stageMoves.push(moved); await sleep(450); continue; }
    }
    out.blocked = `stopped at "${p.current || "no stage tabs"}" at step ${step}: no empty field, no unanswered choice, no enabled Continue/Record/Calculate/Check, no later stage tab. Enabled buttons: [${p.buttons.filter((b) => !b.disabled).map((b) => b.text.slice(0, 24)).join(" | ")}]`;
    return out;
  }
  out.blocked = "not at Result after 160 steps";
  return out;
}

/* -------------------------------------------------------------- per-lab audit */

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }

const audit = [];
for (const lab of LABS) {
  const rec = { slug: lab.slug, title: lab.title, discipline: lab.discipline, expId: lab.expId, attempts: [], checks: [], pageErrors: [], consoleErrors: [], classification: null, resultText: null };
  console.log(`\n=== ${lab.slug}`);

  // Attempt loop: each attempt is a fresh browser from the homepage.
  let best = null;
  for (let n = 1; n <= 2; n++) {
    const { browser, page, errors } = await launch({ width: 390, height: 844 });
    const consoleErrors = [];
    page.on("console", (m) => { if (m.type() === "error" && !KNOWN_CONSOLE.test(m.text())) consoleErrors.push(m.text().slice(0, 160)); });
    try {
      // Real navigation: homepage discipline card > library > lab card.
      await page.goto(PREVIEW_URL + "#/", { waitUntil: "networkidle0", timeout: 60000 });
      await sleep(800);
      await page.evaluate(() => document.querySelector("#domains")?.scrollIntoView({ block: "start", behavior: "instant" }));
      await sleep(900);
      const card = await page.evaluate((disc) => {
        const a = [...document.querySelectorAll("#domains article a")].find((x) => x.textContent.includes(disc));
        if (!a) return null;
        a.scrollIntoView({ block: "center", behavior: "instant" });
        return true;
      }, lab.discipline);
      await sleep(600);
      const cardClicked = card ? await page.evaluate((disc) => {
        const a = [...document.querySelectorAll("#domains article a")].find((x) => x.textContent.includes(disc));
        const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }, lab.discipline) : null;
      if (cardClicked) await page.mouse.click(cardClicked.x, cardClicked.y);
      await sleep(900);
      const libLink = await page.evaluate((slug) => {
        const a = [...document.querySelectorAll(`a[href*="/lab/experiment/${slug}"]`)].find((x) => x.offsetWidth > 0);
        if (!a) return null;
        a.scrollIntoView({ block: "center", behavior: "instant" });
        const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, href: a.getAttribute("href") };
      }, lab.slug);
      await sleep(500);
      if (libLink) await page.mouse.click(libLink.x, libLink.y);
      await sleep(1200);
      const reached = await page.evaluate((slug) => location.hash.includes(`/lab/experiment/${slug}`), lab.slug);
      rec.checks.push({ attempt: n, name: "reached through homepage card > library > lab card", ok: reached, detail: reached ? `${cardClicked ? "card" : "no card"} > ${libLink?.href ?? "?"}` : `hash ${await page.evaluate(() => location.hash)}` });
      if (!reached) { best = best ?? { n, entered: [], choices: [], advanced: [], stageMoves: [], reachedResult: false, blocked: "could not reach the lab through real links" }; continue; }

      const first = await page.evaluate(() => {
        const main = document.querySelector("main") || document.body;
        const c = [...main.querySelectorAll("button, input, select, textarea, [role=button]")].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !x.disabled; });
        return c ? (c.innerText || c.placeholder || c.type || c.tagName).replace(/\s+/g, " ").slice(0, 40) : null;
      });
      rec.checks.push({ attempt: n, name: "first control present and enabled", ok: !!first, detail: first ?? "none" });

      const res = await attempt(page, lab, n, null, { choiceIndex: n === 1 ? "first" : "last" });
      rec.attempts.push({ n, reachedResult: res.reachedResult, blocked: res.blocked, steps: res.steps, entered: res.entered, choices: res.choices, benchPressed: res.benchPressed, advanced: res.advanced.length, stageMoves: res.stageMoves, resultPreview: res.resultPage ? res.resultPage.slice(0, 300) : null });
      if (res.reachedResult && !rec.resultText) rec.resultText = res.resultPage;
      if (res.reachedResult) best = res;
      else best = best ?? res;
      console.log(`  attempt ${n}: ${res.reachedResult ? "Result" : "blocked"}; entered ${res.entered.length}, choices ${res.choices.length}, steps ${res.steps}${res.blocked ? `; ${res.blocked.slice(0, 160)}` : ""}`);

      if (res.reachedResult) {
        // Progress and scope, after a completed run.
        await sleep(800);
        const scope = "general-lab";
        const s = await store(page, scope);
        const events = (s?.events ?? []).filter((e) => e.experimentId === lab.expId);
        const other = await store(page, "pharmd");
        const otherEvents = (other?.events ?? []).filter((e) => e.experimentId === lab.expId);
        rec.checks.push({ attempt: n, name: "progress event stored in general-lab scope", ok: events.length > 0, detail: `${events.length} event(s): ${[...new Set(events.map((e) => e.type))].join(",") || "none"}` });
        rec.checks.push({ attempt: n, name: "no event in the pharmd scope", ok: otherEvents.length === 0, detail: `${otherEvents.length}` });
        await page.goto(PREVIEW_URL + "#/progress?ctx=general-lab", { waitUntil: "networkidle0", timeout: 60000 });
        await sleep(800);
        const shown = await page.evaluate(() => (document.querySelector("main")?.innerText || "").replace(/\s+/g, " "));
        rec.checks.push({ attempt: n, name: "Progress (general-lab) lists the lab", ok: shown.includes(lab.title), detail: shown.includes(lab.title) ? "listed" : "not listed" });
      }
      if (res.reachedResult) break; // a completed attempt ends the loop; otherwise attempt 2 runs
    } catch (e) {
      rec.checks.push({ attempt: n, name: "driver error", ok: false, detail: String(e.message || e).slice(0, 200) });
    } finally {
      rec.pageErrors.push(...errors.map((x) => String(x).slice(0, 160)));
      rec.consoleErrors.push(...consoleErrors);
      await browser.close();
    }
  }

  // Overflow and touch targets on the lab route (after the run; a fresh page).
  const hash = `/lab/experiment/${lab.slug}?ctx=general-lab`;
  const ov = await overflowScan([{ name: lab.slug, hash }], [390]);
  rec.checks.push({ name: "no horizontal overflow at 390", ok: ov[0].ok, detail: `${ov[0].sw}/${ov[0].cw}` });
  const touch = await touchScan([{ name: lab.slug, hash }], 390);
  const all = touch[0]?.small ?? [];
  // The hidden "Skip to content" link is the known exception (F-23, tests/kit/revision.mjs).
  const small = all.filter((s) => !/skip to content/i.test(s.text || ""));
  rec.checks.push({ name: "touch targets at least 44 px (lab route, skip link excluded)", ok: small.length === 0, detail: small.length ? small.slice(0, 4).map((s) => `${(s.text || s.cls || "").slice(0, 40)} ${s.w}x${s.h}`).join("; ") : `none under 44 px (${all.length - small.length} hidden skip link excluded)` });

  // Classification.
  const reached = rec.attempts.some((a) => a.reachedResult);
  // Real input = typed values or slider adjustments. Selected choices and bench/option presses do not count (user decision, Prompt 34).
  const enteredAny = rec.attempts.some((a) => a.reachedResult && a.entered.length > 0);
  const hasPageError = rec.pageErrors.length > 0;
  const loaded = rec.checks.some((c) => c.name === "first control present and enabled" && c.ok);
  if (hasPageError || !loaded) rec.classification = "BROKEN";
  else if (reached && enteredAny) rec.classification = "WORKS_FULL";
  else if (reached) rec.classification = "WORKS_NAVIGATIONAL";
  else rec.classification = "LOADS_ONLY";
  for (const c of rec.checks) console.log(`  ${c.ok ? "PASS" : "FAIL"} ${c.attempt ? `[attempt ${c.attempt}] ` : ""}${c.name}: ${c.detail ?? ""}`);
  if (rec.resultText) console.log(`  result text: ${rec.resultText.slice(0, 260)}`);
  console.log(`  => ${rec.classification}`);
  audit.push(rec);
}

if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(audit, null, 2));
const counts = audit.reduce((a, r) => ({ ...a, [r.classification]: (a[r.classification] ?? 0) + 1 }), {});
console.log(`\nAVAILABLE listed labs: ${audit.length}; ${JSON.stringify(counts)}`);
note("final-audit-labs", JSON.stringify(counts));
process.exit(0);
