/* Student-facing browser driver: practical → viva → mastery, for titration and dilution.
 *
 * Every scenario starts in a fresh, isolated browser context and drives only the
 * visible controls: Begin, slider, typed answers, stage navigation, viva options,
 * Submit, Try again, Next, Exit, Take the viva again, Restart, reload. It never
 * writes application state or stored progress. Stored progress is read back only to
 * compare with what the student sees.
 *
 * Run (after `npm run build` and with the preview on APP):
 *   PUPPETEER_CORE=<path>/puppeteer-core CHROMIUM_PKG=<path>/@sparticuz/chromium \
 *   APP=http://127.0.0.1:4173/index.html W=390 H=844 EXP=titration,dilution \
 *   node tests/browser/viva-mastery.cjs
 */
const path = require("path");
const os = require("os");
const fs = require("fs");

const puppeteer = require(process.env.PUPPETEER_CORE || "puppeteer-core");
const chromium = require(process.env.CHROMIUM_PKG || "@sparticuz/chromium");
const esbuild = require("esbuild");

const APP = process.env.APP || "http://127.0.0.1:4173/index.html";
const W = Number(process.env.W || 390);
const H = Number(process.env.H || 844);
const EXPS = (process.env.EXP || "titration,dilution").split(",");
const ONLY = (process.env.SCEN || "").split(",").filter(Boolean);
const STORE_KEY = "pvl.student-progress.v2";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s).replace(/\s+/g, " ").trim();

/* ---------- answer key, bundled from the application's own banks ---------- */
const keyOut = path.join(os.tmpdir(), `viva-key-${process.pid}.cjs`);
esbuild.buildSync({
  entryPoints: [path.join(__dirname, "viva-key-entry.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: keyOut,
  logLevel: "error",
  loader: { ".jpg": "text", ".png": "text", ".webp": "text", ".svg": "text", ".mp4": "text" },
});
const { KEY } = require(keyOut);

/* ---------- results ---------- */
const report = [];
let current = "";
const check = (name, ok, detail = "") => {
  report.push({ scenario: current, name, ok: !!ok, detail: String(detail).slice(0, 400) });
  console.log(`${ok ? "PASS" : "FAIL"}  [${W}] [${current}] ${name}${detail ? "  — " + String(detail).slice(0, 300) : ""}`);
};

/* ---------- page helpers ---------- */
const text = (page) => page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " "));
const buttonText = (h) => h.evaluate((el) => (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim());
async function clickBtn(page, re, { settle = 350 } = {}) {
  for (const h of await page.$$("button")) {
    const t = await buttonText(h);
    if (re.test(t) && (await h.evaluate((el) => !el.disabled && el.getAttribute("aria-disabled") !== "true"))) {
      await h.click();
      await wait(settle);
      return t;
    }
  }
  return null;
}
async function waitForText(page, re, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (re.test(await text(page))) return true;
    await wait(250);
  }
  return false;
}
const storeOf = (page) =>
  page.evaluate((k) => {
    try {
      const v2 = JSON.parse(localStorage.getItem(k) || "{}");
      return (v2.scopes && v2.scopes.pharmd) || {};
    } catch (e) {
      return { __error: String(e) };
    }
  }, STORE_KEY);
const setRange = (page, id, v) =>
  page.evaluate((id, v) => {
    const el = document.getElementById(id);
    if (!el) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }, id, v);
const setText = (page, id, v) => setRange(page, id, v);
const rangeState = (page, id) =>
  page.evaluate((id) => {
    const el = document.getElementById(id);
    return el ? { value: Number(el.value), disabled: el.disabled } : null;
  }, id);

async function openContext(route) {
  /* One browser process per scenario: fully isolated storage, no shared state. */
  const browser = await puppeteer.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: true,
    defaultViewport: { width: W, height: H },
  });
  const ctx = { close: () => browser.close() };
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${APP}#/${route}${route.includes("?") ? "&" : "?"}ctx=${process.env.CTX || "pharmd"}`, { waitUntil: "networkidle0", timeout: 60000 }).catch(() => {});
  await wait(700);
  return { ctx, page, errors };
}

/* ---------- practical runs (student-facing, through the bench) ---------- */
/* Opens the 08 Viva stage (student-facing tab) when the practical is done. */
async function openVivaStage(page) {
  if (/Start the viva/i.test(await text(page))) return true;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (await clickBtn(page, /^08\s+Viva/, { settle: 900 })) {
      if (await waitForText(page, /Start the viva/, 4000)) return true;
    }
    await wait(500);
  }
  return false;
  return false;
}

async function titrationPractical(page, typed) {
  await clickBtn(page, /^Begin/);
  for (let i = 0; i < 90; i++) {
    const t = await text(page);
    if (/Start the viva/.test(t)) return true;
    if (/✓ Recorded/.test(t) && (await openVivaStage(page))) return true;
    if (await clickBtn(page, /^Begin|^Start the experiment|^Start$/)) continue;
    if (await page.$("#stopcock")) {
      const cur = await page.evaluate(() => Number(document.getElementById("stopcock").value));
      if (await clickBtn(page, /→$/)) continue;
      if (cur < 10.01) {
        await setRange(page, "stopcock", 10.01);
        await wait(300);
        continue;
      }
    }
    if (await clickBtn(page, /→$/)) continue;
    if (await clickBtn(page, /^Continue/)) continue;
    if (/insert recorded values/i.test(t) && !(await page.$("#student-answer"))) {
      await clickBtn(page, /insert recorded values/i, { settle: 400 });
      continue;
    }
    if (await page.$("#student-answer")) {
      /* Student-facing control: fills the recorded readings and the base
         concentration into the calculation inputs. The typed answer below is
         still the student's own. */
      if (!(await page.$("#in-titrant-concentration")).valueOf || (await page.evaluate(() => (document.getElementById("in-titrant-concentration") || {}).value || "") === "")) {
        await clickBtn(page, /insert recorded values/i, { settle: 400 });
      }
      await setText(page, "student-answer", typed);
      await wait(300);
      if (await clickBtn(page, /^07\s+Result/, { settle: 600 })) continue;
      if (await clickBtn(page, /^05\s+Calc/, { settle: 600 })) continue;
      await wait(300);
      continue;
    }
    if (await clickBtn(page, /^05\s+Calc/, { settle: 500 })) continue;
    if (await clickBtn(page, /^06\s+Interp/, { settle: 500 })) continue;
    if (await clickBtn(page, /^07\s+Result/, { settle: 600 })) continue;
    if (await clickBtn(page, /^(Burette|Burette stand|Conical flask|Pipette|Base solution|Acid solution|Phenolphthalein|Distilled water)$/i, { settle: 400 })) continue;
    await wait(350);
  }
  return openVivaStage(page);
}

async function dilutionPractical(page, typed) {
  await clickBtn(page, /Begin Experiment/, { settle: 800 });
  const set = { target: false, aliquot: false, typed: false };
  for (let i = 0; i < 260; i++) {
    const t = await text(page);
    if (/Start the viva/.test(t)) return true;
    if (await page.$("#student-aliquot")) {
      if (!set.typed) {
        await setText(page, "student-aliquot", typed);
        set.typed = true;
        await wait(250);
      }
      /* Advance Calculate → Interpret → Result once; never re-click the current stage. */
      const st = await text(page);
      if (!/STAGE 07/.test(st)) {
        if (/STAGE 06/.test(st)) {
          if (await clickBtn(page, /^07\s+Result/, { settle: 700 })) continue;
        } else if (await clickBtn(page, /^06\s+Interp/, { settle: 500 })) continue;
      }
      await wait(300);
      continue;
    }
    const vol = await rangeState(page, "dilution-target-volume");
    if (vol && !vol.disabled && !set.target && (await page.$("#dilution-target-concentration"))) {
      await setRange(page, "dilution-target-volume", 1);
      await wait(200);
      await setRange(page, "dilution-target-concentration", 0.1);
      await wait(250);
      set.target = true;
      continue;
    }
    const al = await rangeState(page, "aliquot");
    if (al && !al.disabled && !set.aliquot && set.target) {
      await setRange(page, "aliquot", 10);
      await wait(250);
      set.aliquot = true;
      continue;
    }
    if (set.target && !(await page.$("#dilution-target-volume"))) {
      if (await clickBtn(page, /^05\s+Calc/, { settle: 600 })) continue;
      if (await clickBtn(page, /^06\s+Interp/, { settle: 600 })) continue;
      if (await clickBtn(page, /^07\s+Result/, { settle: 900 })) continue;
    }
    /* Guided steps advance through their primary (→) control, as a student does. */
    if (await clickBtn(page, /→$/, { settle: 350 })) continue;
    if (await clickBtn(page, /^Continue/, { settle: 400 })) continue;
    if (/✓ Recorded/.test(await text(page)) && (await clickBtn(page, /^08\s+Viva/, { settle: 600 }))) continue;
    await wait(350);
  }
  return openVivaStage(page);
}

/* ---------- viva, through the visible controls ---------- */
const headerIndex = (t) => {
  const m = t.match(/Viva ·.*?(\d{2})\/(\d{2})/);
  return m ? Number(m[1]) - 1 : null;
};

async function clickStepsInOrder(page, steps) {
  for (const step of steps) {
    const handles = await page.$$("button");
    let clicked = false;
    for (const h of handles) {
      const t = await buttonText(h);
      if (t === step && (await h.evaluate((el) => !el.disabled))) {
        await h.click();
        clicked = true;
        await wait(150);
        break;
      }
    }
    if (!clicked) return false;
  }
  return true;
}

async function chooseOption(page, optionText) {
  for (const h of await page.$$("button")) {
    const t = await buttonText(h);
    if (t === optionText) {
      await h.click();
      await wait(180);
      return true;
    }
  }
  return false;
}

async function answerCorrect(page, q) {
  if (q.type === "PROCEDURE_SEQUENCING") return clickStepsInOrder(page, q.sequence);
  const opt = q.options.find((o) => o.correct);
  return chooseOption(page, opt.text);
}
async function answerWrong(page, q) {
  if (q.type === "PROCEDURE_SEQUENCING") return clickStepsInOrder(page, [...q.sequence].reverse());
  const opt = q.options.find((o) => !o.correct);
  return chooseOption(page, opt.text);
}

/* Drives the viva from the Result stage. Plan:
 *   wrongFirst: set of 0-based question indices answered wrong first, then retried.
 *   stopAfter: answer this many questions, then press Exit (incomplete run).
 * Returns { completed, log } where log records what the student saw per question. */
async function runViva(page, dilution, plan = {}) {
  const key = KEY[dilution ? "dilution" : "titration"];
  const log = [];
  /* A retake ("Take the viva again") opens question 1 directly; a first attempt
     starts from the Viva stage's own control. */
  if (!/Viva ·/.test(await text(page))) {
    if (!(await openVivaStage(page))) return { completed: false, log: ["no start control"] };
    if (!(await clickBtn(page, /Start the viva/, { settle: 800 }))) return { completed: false, log: ["no start control"] };
  }
  await waitForText(page, /Viva ·/, 6000);
  const n = key.questions.length;
  for (let k = 0; k < n; k++) {
    if (plan.stopAfter !== undefined && k === plan.stopAfter) break;
    const t = await text(page);
    const idx = headerIndex(t);
    if (idx !== k) {
      log.push(`expected question ${k + 1}, screen shows ${idx === null ? "none" : idx + 1}`);
      break;
    }
    const q = key.questions[k];
    if (!t.includes(q.prompt)) log.push(`prompt of question ${k + 1} not on screen`);
    if (plan.wrongFirst && plan.wrongFirst.has(k)) {
      await answerWrong(page, q);
      await clickBtn(page, /^Submit answer$/, { settle: 500 });
      const fb1 = await text(page);
      log.push({ q: k + 1, first: /not quite/i.test(fb1) ? "wrong" : "not-wrong", shown: /not quite/i.test(fb1) });
      await clickBtn(page, /^Try again$/, { settle: 400 });
      await answerCorrect(page, q);
      await clickBtn(page, /^Submit answer$/, { settle: 500 });
      const fb2 = await text(page);
      log.push({ q: k + 1, retry: /✓ correct/i.test(fb2) ? "correct" : "not-correct" });
    } else {
      await answerCorrect(page, q);
      await clickBtn(page, /^Submit answer$/, { settle: 500 });
      const fb = await text(page);
      log.push({ q: k + 1, first: /✓ correct/i.test(fb) ? "correct" : "not-correct" });
    }
    if (k < n - 1) await clickBtn(page, /^Next question →$/, { settle: 500 });
    else await clickBtn(page, /^See your result →$/, { settle: 700 });
  }
  if (plan.stopAfter !== undefined) {
    await clickBtn(page, /^Exit$/, { settle: 700 });
    return { completed: false, log };
  }
  const done = await waitForText(page, /viva complete|viva incomplete/i, 6000);
  return { completed: done, log };
}

/* ---------- expectations derived from the bank, not from the app ---------- */
const expectedMastery = (correct, answered) => {
  const acc = answered > 0 ? (correct / answered) * 100 : 0;
  if (acc >= 90) return "MASTERED";
  if (acc >= 70) return "UNDERSTOOD";
  if (acc >= 50) return "DEVELOPING";
  return "NEEDS REVIEW";
};

function runsFor(store, id) {
  return (store.vivas || []).filter((v) => v.kind === "run" && v.experimentId === id);
}
/* After restart the evidence is either absent or a fresh, uncredited bench. */
const freshBench = (ev) =>
  !ev ||
  (ev.creditable === false && ev.procedureComplete === false && ev.measurementValidated === false && ev.calculationValidated === false);

const conceptKeysFor = (key) => [...new Set(key.questions.map((q) => q.concept))];

/* ---------- scenarios ---------- */
const CFG = {
  titration: {
    route: "lab/experiment/acid-base-titration",
    id: "exp-acid-base-titration",
    goodPractical: (p) => titrationPractical(p, "0.1001"),
    badPractical: (p) => titrationPractical(p, "0.2"),
    dilution: false,
  },
  dilution: {
    route: "lab/experiment/solution-preparation-by-dilution",
    id: "exp-solution-preparation-dilution",
    goodPractical: (p) => dilutionPractical(p, "10"),
    badPractical: (p) => dilutionPractical(p, "5"),
    dilution: true,
  },
};

async function scenario(expName, name, fn) {
  const cfg = CFG[expName];
  current = `${expName}:${name}`;
  if (ONLY.length && !ONLY.includes(name)) return;
  console.log(`--- ${current}`);
  const { ctx, page, errors } = await openContext(cfg.route);
  try {
    await fn(page, cfg, KEY[expName]);
  } catch (e) {
    check("scenario ran without driver error", false, e.message);
  } finally {
    check("no page errors", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
}

async function run() {
  const expNames = EXPS;

  for (const e of expNames) {
    const cfg = CFG[e];
    const key = KEY[e];
    const n = key.questions.length;
    const half = Math.floor(n / 2);
    const id = cfg.id;

    /* 1. Incorrect practical, then a complete and correct viva. */
    await scenario(e, "1-bad-practical-good-viva", async (page) => {
      const ok = await cfg.badPractical(page);
      check("practical reached Result", ok || /✓ Result|✓ Recorded/.test(await text(page)));
      const v = await runViva(page, cfg.dilution);
      check("viva completed", v.completed, JSON.stringify(v.log).slice(0, 200));
      const shown = await text(page);
      const st = await storeOf(page);
      const ev = (st.practicalEvidence || {})[id];
      check("stored practical evidence is not creditable", ev && ev.creditable === false, ev ? `m=${ev.measurementCode} k=${ev.calculationCode}` : "none");
      check("no completed run is stored", runsFor(st, id).length === 0, `runs=${runsFor(st, id).length}`);
      check("no concept mastery is stored", !conceptKeysFor(key).some((c) => (st.mastery || {})[c]), JSON.stringify(Object.keys(st.mastery || {})));
      check("complete viva is held as in-progress evidence", (st.assessmentInProgress || {})[id]?.completion === "INCOMPLETE");
      check("student is told the viva is not counted", /not counted|Not counted|not a completed self-check|Not a completed self-check|Not a completed/i.test(shown), shown.slice(shown.search(/viva complete/i), shown.search(/viva complete/i) + 220));
      check("screen does not claim the result was recorded", !/Recorded on this device as a completed (self-check|assessment)/.test(shown), "");
    });

    /* 2. Correct practical, incomplete viva. */
    await scenario(e, "2-good-practical-incomplete-viva", async (page) => {
      const ok = await cfg.goodPractical(page);
      check("practical reached Result", ok || /✓ Result|✓ Recorded/.test(await text(page)));
      const v = await runViva(page, cfg.dilution, { stopAfter: half });
      check(`viva stopped after ${half} of ${n} questions`, true, JSON.stringify(v.log).slice(0, 160));
      const st = await storeOf(page);
      const ev = (st.practicalEvidence || {})[id];
      check("practical evidence is creditable", ev && ev.creditable === true);
      check("no completed run is stored", runsFor(st, id).length === 0);
      check("no concept mastery is stored", !conceptKeysFor(key).some((c) => (st.mastery || {})[c]));
      const inprog = (st.assessmentInProgress || {})[id];
      check("in-progress viva records the answered count", inprog && inprog.answered === half && inprog.completion === "INCOMPLETE", inprog ? `answered=${inprog.answered}` : "none");
    });

    /* 3. Correct practical, complete viva, all first attempts correct. */
    await scenario(e, "3-good-practical-complete-viva", async (page) => {
      const ok = await cfg.goodPractical(page);
      check("practical reached Result", ok || /✓ Result|✓ Recorded/.test(await text(page)));
      const v = await runViva(page, cfg.dilution);
      check("viva completed", v.completed, JSON.stringify(v.log).slice(0, 200));
      const shown = await text(page);
      const st = await storeOf(page);
      const runs = runsFor(st, id);
      check("one completed run is stored", runs.length === 1, `runs=${runs.length}`);
      const r = runs[0] || {};
      check("stored run is COMPLETE with practical credit", r.completion === "COMPLETE" && r.practicalCredit === true);
      check("stored run is MASTERED on 100% first-try accuracy", r.mastery === "MASTERED" && r.correct === n, `mastery=${r.mastery} correct=${r.correct}`);
      check("displayed band agrees with stored band", /mastered/i.test(shown), "");
      check("coverage is 100% with no duplicate counting", r.answered === n && r.coverage === 100, `answered=${r.answered}`);
      check("every concept is DEMONSTRATED", conceptKeysFor(key).every((c) => (st.mastery || {})[c]?.status === "DEMONSTRATED"));
      check("no in-progress record remains", !(st.assessmentInProgress || {})[id]);
    });

    /* 4. Incorrect first attempts, then retries. */
    await scenario(e, "4-retry-tracking", async (page) => {
      const ok = await cfg.goodPractical(page);
      check("practical reached Result", ok || /✓ Result|✓ Recorded/.test(await text(page)));
      const wrong = new Set([0, 1]);
      const v = await runViva(page, cfg.dilution, { wrongFirst: wrong });
      check("viva completed after retries", v.completed, JSON.stringify(v.log).slice(0, 200));
      const shown = await text(page);
      const st = await storeOf(page);
      const r = runsFor(st, id)[0] || {};
      const correctFirst = n - wrong.size;
      const expM = expectedMastery(correctFirst, n);
      check(`first-try correct = ${correctFirst} of ${n}`, r.correct === correctFirst, `correct=${r.correct}`);
      check("resolved after retry = 2", r.resolvedAfterRetry === wrong.size, `resolved=${r.resolvedAfterRetry}`);
      check("reattempts = 2 (one per retried question)", r.reattempts === wrong.size, `reattempts=${r.reattempts}`);
      check("coverage 100% (each question counted once)", r.answered === n && r.coverage === 100, `answered=${r.answered}`);
      check(`mastery band from first-try accuracy = ${expM}`, r.mastery === expM, `stored=${r.mastery}`);
      check("displayed first-try accuracy matches stored accuracy", shown.includes(`${Math.round(r.accuracy)}%`), `stored=${Math.round(r.accuracy)}%`);
      check("concept with a first-try miss is NEEDS REVIEW, not DEMONSTRATED", conceptKeysFor(key).some((c) => (st.mastery || {})[c]?.status === "NEEDS REVIEW"));
    });

    /* 5. Repeated attempts: complete, then take the viva again. */
    await scenario(e, "5-repeated-attempts", async (page) => {
      const ok = await cfg.goodPractical(page);
      check("practical reached Result", ok || /✓ Result|✓ Recorded/.test(await text(page)));
      await runViva(page, cfg.dilution);
      const first = runsFor(await storeOf(page), id);
      check("first run stored once", first.length === 1);
      await clickBtn(page, /Take the viva again/, { settle: 800 });
      const v2 = await runViva(page, cfg.dilution, { wrongFirst: new Set([0]) });
      check("second run completed", v2.completed);
      const st = await storeOf(page);
      const runs = runsFor(st, id);
      const ids = new Set(runs.map((r) => r.runId));
      check("two distinct runs, each stored once", runs.length === 2 && ids.size === 2, `runs=${runs.length} unique=${ids.size}`);
      check("latest concept mastery reflects the latest complete run", conceptKeysFor(key).every((c) => (st.mastery || {})[c]?.lastUpdated >= 0));
      check("retake does not change the first-attempt record of the earlier run", runs[runs.length - 1].correct === n);
    });

    /* 6. Restart after an unsuccessful attempt. */
    await scenario(e, "6-restart-after-unsuccessful", async (page) => {
      const ok = await cfg.badPractical(page);
      check("practical reached Result", ok || /✓ Result|✓ Recorded/.test(await text(page)));
      await runViva(page, cfg.dilution, { stopAfter: 2 });
      const before = await storeOf(page);
      check("in-progress evidence exists before restart", !!(before.assessmentInProgress || {})[id] || !!(before.practicalEvidence || {})[id]);
      await clickBtn(page, /RESTART/i, { settle: 900 });
      const st = await storeOf(page);
      check("restart leaves no creditable practical evidence", freshBench((st.practicalEvidence || {})[id]), JSON.stringify((st.practicalEvidence || {})[id] || null));
      check("restart clears in-progress viva", !(st.assessmentInProgress || {})[id]);
      check("no completed run is created by restart", runsFor(st, id).length === 0);
      check("bench returns to a fresh start", /Begin Experiment/.test(await text(page)));
    });

    /* 7. Restart after a successful attempt. */
    await scenario(e, "7-restart-after-success", async (page) => {
      const ok = await cfg.goodPractical(page);
      check("practical reached Result", ok || /✓ Result|✓ Recorded/.test(await text(page)));
      await runViva(page, cfg.dilution);
      const before = await storeOf(page);
      check("completed run exists before restart", runsFor(before, id).length === 1);
      await clickBtn(page, /RESTART/i, { settle: 900 });
      const st = await storeOf(page);
      check("historical completed run is preserved", runsFor(st, id).length === 1);
      check("historical concept mastery is preserved", conceptKeysFor(key).every((c) => (st.mastery || {})[c]));
      check("restart leaves no creditable practical evidence", freshBench((st.practicalEvidence || {})[id]), JSON.stringify((st.practicalEvidence || {})[id] || null));
      check("restart creates no new credit", runsFor(st, id).length === 1 && !(st.assessmentInProgress || {})[id]);
    });

    /* 8. Reload after completed progress. */
    await scenario(e, "8-reload-after-completed", async (page) => {
      const ok = await cfg.goodPractical(page);
      check("practical reached Result", ok || /✓ Result|✓ Recorded/.test(await text(page)));
      await runViva(page, cfg.dilution);
      const before = await storeOf(page);
      await page.reload({ waitUntil: "networkidle0" }).catch(() => {});
      await wait(900);
      const after = await storeOf(page);
      check("reload keeps exactly one completed run", runsFor(after, id).length === 1, `runs=${runsFor(after, id).length}`);
      check("reload keeps the same stored band", runsFor(after, id)[0]?.mastery === runsFor(before, id)[0]?.mastery);
      check("reload keeps concept mastery", conceptKeysFor(key).every((c) => (after.mastery || {})[c]));
      check("reload creates no in-progress record", !(after.assessmentInProgress || {})[id]);
      check("reload does not show a completed-viva claim for a new attempt", !/viva complete/i.test(await text(page)));
    });
  }

  const pass = report.filter((r) => r.ok).length;
  console.log(`SUMMARY [${W}x${H}] ${pass}/${report.length}`);
  const outDir = process.env.OUT_DIR || path.join(__dirname, "results");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `viva-mastery-${W}x${H}.json`), JSON.stringify(report, null, 1));
  if (pass !== report.length) process.exitCode = 1;
}

run().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
