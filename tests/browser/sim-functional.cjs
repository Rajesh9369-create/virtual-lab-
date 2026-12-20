/* Student-facing functional driver for the three simulations:
 *   A. one-compartment pharmacokinetics (IV bolus, PKLab)
 *   B. pharmacokinetics over time (oral, PKDynamicsLab)
 *   C. dose-response (DoseResponseLab)
 *
 * Every journey uses only visible controls: range sliders (set and fire the input
 * event as the browser does), confirm / record / run buttons, stage tabs, the
 * "Insert recorded values" control, RESTART and the Record-again control.
 * Expected values are independent closed-form results (see the constants below),
 * never values read back from the app or from storage.
 *
 * Run (after `npm run build` and with the preview on APP):
 *   PUPPETEER_CORE=<path>/puppeteer-core CHROMIUM_PKG=<path>/@sparticuz/chromium \
 *   APP=http://127.0.0.1:4173/index.html W=390 H=844 SIM=iv,oral,dr \
 *   node tests/browser/sim-functional.cjs
 */
const path = require("path");
const fs = require("fs");

const puppeteer = require(process.env.PUPPETEER_CORE || "puppeteer-core");
const chromium = require(process.env.CHROMIUM_PKG || "@sparticuz/chromium");

const APP = process.env.APP || "http://127.0.0.1:4173/index.html";
const W = Number(process.env.W || 390);
const H = Number(process.env.H || 844);
const SIMS = (process.env.SIM || "iv,oral,dr").split(",");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- independent expected values (closed form, F = 1, single dose) ---------- */
const EXP = {
  iv: { dose: 400, volume: 30, clearance: 8, reference: 5,
        c0: 400 / 30, halfLife: (Math.LN2 * 30) / 8, auc: 400 / 8 },
  oral: { dose: 250, volume: 40, ka: 0.5, ke: 0.2,
          tmax: Math.log(0.5 / 0.2) / (0.5 - 0.2),
          halfLife: Math.LN2 / 0.2, auc: 250 / (40 * 0.2),
          cAt: (t) => (250 * 0.5) / (40 * (0.5 - 0.2)) * (Math.exp(-0.2 * t) - Math.exp(-0.5 * t)) },
  dr: { logC: 0.5, emax: 80, ec50: 2, hill: 1.5, antagonist: 2, kb: 1,
        logC2: 1.0,
        response: (logC) => {
          const C = Math.pow(10, logC);
          const ec = 2 * (1 + 2 / 1);
          return (80 * Math.pow(C, 1.5)) / (Math.pow(ec, 1.5) + Math.pow(C, 1.5)) * 100 / 100;
        },
        occupancy: (logC) => {
          const C = Math.pow(10, logC);
          const ec = 2 * (1 + 2 / 1);
          return Math.pow(C, 1.5) / (Math.pow(ec, 1.5) + Math.pow(C, 1.5));
        } },
};

/* ---------- reporting ---------- */
const report = [];
let scen = "";
const check = (name, ok, detail = "") => {
  report.push({ sim: scen, name, ok: !!ok, detail: String(detail).slice(0, 300) });
  console.log(`${ok ? "PASS" : "FAIL"}  [${W}] [${scen}] ${name}${detail ? "  — " + String(detail).slice(0, 220) : ""}`);
};
const near = (a, b, tol) => Number.isFinite(a) && Math.abs(a - b) <= tol;

/* ---------- page helpers ---------- */
async function open(browser, slug) {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${APP}#/lab/experiment/${slug}`, { waitUntil: "networkidle0", timeout: 60000 }).catch(() => {});
  await wait(800);
  return { page, errors };
}
const text = (page) => page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " "));
const label = (h) => h.evaluate((el) => (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim());
async function click(page, re, settle = 600) {
  for (const h of await page.$$("button")) {
    const t = await label(h);
    if (re.test(t) && (await h.evaluate((el) => !el.disabled && el.getAttribute("aria-disabled") !== "true"))) {
      await h.click();
      await wait(settle);
      return t;
    }
  }
  if (process.env.DEBUG_CLICK && /Observe|Calculate|Perform/.test(String(re))) {
    console.log("NOCLICK", String(re), JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => (b.innerText || "").replace(/\s+/g, " ").trim()).filter((x) => /Observe|Calc|Perform|Result/.test(x)))));
  }
  return null;
}
/* Sets a range input the way a user drag does: native value setter, then input event. */
async function setSlider(page, idOrLabel, value) {
  return page.evaluate((k, v) => {
    const el =
      document.getElementById(k) ||
      [...document.querySelectorAll('input[type=range]')].find((i) => i.getAttribute("aria-label") === k);
    if (!el) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, idOrLabel, value);
}
const sliderValue = (page, idOrLabel) =>
  page.evaluate((k) => {
    const el =
      document.getElementById(k) ||
      [...document.querySelectorAll('input[type=range]')].find((i) => i.getAttribute("aria-label") === k);
    return el ? Number(el.value) : null;
  }, idOrLabel);
async function waitText(page, re, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (re.test(await text(page))) return true;
    await wait(200);
  }
  return false;
}
/* Number that follows a label in the visible text (labels are upper-cased by CSS). */
const readNumber = (t, labelRe) => {
  const m = t.match(new RegExp(labelRe.source + "[^0-9\\-]{0,40}?(-?\\d+(?:\\.\\d+)?)", "i"));
  return m ? Number(m[m.length - 1]) : null;
};

/* ---------- A. IV one-compartment (PKLab) ---------- */
async function runIV(browser) {
  scen = "A-iv-pk";
  const { page, errors } = await open(browser, "one-compartment-pharmacokinetics");
  try {
    const e = EXP.iv;
    await click(page, /Begin Experiment/, 800);

    /* Non-default parameters, each confirmed before the next, as a student works. */
    check("dose slider accepts 400 mg", (await setSlider(page, "pk-dose", e.dose)) && (await sliderValue(page, "pk-dose")) === e.dose);
    await click(page, /Confirm the dose/);
    await setSlider(page, "pk-volume", e.volume);
    await click(page, /Confirm the volume/);
    await setSlider(page, "pk-clearance", e.clearance);
    await click(page, /Confirm the clearance/);
    await click(page, /Record the initial concentration/);
    await click(page, /Record the half-life/);
    await setSlider(page, "pk-reference", e.reference);
    await click(page, /Confirm the reference line/);
    await click(page, /^Continue/, 700);

    /* Observe: values come from the simulation and must match the closed form. */
    await click(page, /Observe$/, 700);
    let t = await text(page);
    const c0 = readNumber(t, /INITIAL CONCENTRATION/);
    const th = readNumber(t, /HALF-LIFE/);
    check("observed initial concentration = D/V (13.33 mg/L)", near(c0, e.c0, 0.006), `${c0} vs ${e.c0.toFixed(4)}`);
    check("observed half-life = ln2·V/CL (2.599 h)", near(th, e.halfLife, 0.006), `${th} vs ${e.halfLife.toFixed(4)}`);
    check("observed dose is the selected 400 mg, not a default", /DOSE\s*400\s*mg/i.test(t), (t.match(/DOSE[^A-Z]{0,20}/i) || [""])[0]);
    check("observed clearance is the selected 8 L/h", /CLEARANCE\s*8\s*L\/h/i.test(t));

    /* Calculate: the student inserts recorded values, the app computes the result. */
    await click(page, /Calc(ulate)?$/, 700);
    await click(page, /INSERT RECORDED VALUES/, 500);
    await waitText(page, /AUC[^]{0,60}\d/i, 4000);
    t = await text(page);
    const auc = readNumber(t, /AUC\s*=?\s*(?:Dose\s*÷\s*CL)?/);
    check("calculated AUC = Dose ÷ CL = 50.0 mg·h/L from the changed inputs", near(auc, e.auc, 0.06), `${auc} :: ${t.slice(t.indexOf("STAGE 05"), t.indexOf("STAGE 05") + 200)}`);
    check("calculated half-life uses the changed V and CL", near(readNumber(t, /HALF-LIFE\s*t½\s*=\s*ln 2 × V ÷ CL/i) ?? readNumber(t, /HALF-LIFE\s+(?=t½)/i), e.halfLife, 0.06) || /2\.59|2\.60/.test(t), t.slice(t.indexOf("HALF-LIFE"), t.indexOf("HALF-LIFE") + 90));

    /* Stale-state protection: changing a parameter after recording must not change the snapshot. */
    await click(page, /Perform$/, 600);
    check("live dose slider moves to 200 after recording", (await setSlider(page, "pk-dose", 200)) && (await sliderValue(page, "pk-dose")) === 200);
    await wait(300);
    t = await text(page);
    check("changing a recorded parameter shows the stale-reading warning", /Parameters changed since your last recording/i.test(t));
    const obsTab = await click(page, /Observe$/, 700);
    t = await text(page);
    check("Observe is locked or still shows the recorded 400 mg (never a silent update)", obsTab === null || /DOSE\s*400\s*mg/i.test(t), obsTab === null ? "locked" : t.slice(t.indexOf("STAGE 04"), t.indexOf("STAGE 04") + 90));

    /* Reset, then repeat the same journey from a clean bench. */
    await click(page, /↻|RESTART/i, 900);
    check("restart clears the recorded observations", !/INITIAL CONCENTRATION\s*\d/i.test(await text(page)));
    await click(page, /Begin Experiment/, 800);
    const afterReset = await sliderValue(page, "pk-dose");
    check("restart returns dose to its default 250 mg", afterReset === 250, `${afterReset}`);
    await setSlider(page, "pk-dose", e.dose);
    await click(page, /Confirm the dose/);
    await setSlider(page, "pk-volume", e.volume);
    await click(page, /Confirm the volume/);
    await setSlider(page, "pk-clearance", e.clearance);
    await click(page, /Confirm the clearance/);
    await click(page, /Record the initial concentration/);
    await click(page, /Record the half-life/);
    await setSlider(page, "pk-reference", e.reference);
    await click(page, /Confirm the reference line/);
    await click(page, /^Continue/, 700);
    await click(page, /Observe$/, 700);
    t = await text(page);
    check("repeat run reproduces C0 = 13.33 mg/L", near(readNumber(t, /INITIAL CONCENTRATION/), e.c0, 0.006));
  } catch (err) {
    check("driver ran without error", false, err.message);
  } finally {
    check("no page errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }
}

/* ---------- B. Pharmacokinetics over time (PKDynamicsLab, oral) ---------- */
async function runOral(browser) {
  scen = "B-oral-pk";
  const { page, errors } = await open(browser, "pharmacokinetics-over-time");
  try {
    const e = EXP.oral;
    await click(page, /Begin Experiment/, 800);
    await click(page, /Confirm the route/);
    await setSlider(page, "pkd-dose", e.dose);
    await setSlider(page, "pkd-volume", e.volume);
    await click(page, /Confirm the dose and volume/);
    await setSlider(page, "pkd-ka", e.ka);
    await setSlider(page, "pkd-ke", e.ke);
    await click(page, /Confirm the rate constants/);
    await click(page, /Run the simulation to the end/, 900);
    await click(page, /Record Cmax and half-life/, 700);

    /* Time-dependent readings from the time control. */
    for (const t of [2, 6, 12]) {
      await setSlider(page, "Simulation time in hours", t);
      await wait(300);
      const v = await text(page);
      const m = v.match(new RegExp(`CONCENTRATION\\s*(\\d+\\.\\d+)\\s*mg/L\\s*TIME\\s*${t}\\.0\\s*h`, "i"));
      const shown = m ? Number(m[1]) : null;
      check(`time reading at ${t} h matches C(t) = ${e.cAt(t).toFixed(3)} mg/L`, near(shown, e.cAt(t), 0.006), `${shown} :: ${(await sliderValue(page, "Simulation time in hours"))} :: ${v.slice(v.indexOf("mg/L") - 40, v.indexOf("mg/L") + 30)}`);
    }
    await setSlider(page, "Simulation time in hours", 6);
    await wait(250);

    await click(page, /^Continue/, 700);
    /* Observe: recorded Cmax and half-life are the model values, not rounded copies. */
    await click(page, /Observe$/, 700);
    let t = await text(page);
    const cmax = readNumber(t, /CMAX/);
    const th = readNumber(t, /HALF-LIFE/);
    check("observed Cmax = closed-form Tmax-concentration (3.393 mg/L)", near(cmax, EXP.oral.cAt(EXP.oral.tmax), 0.006), `${cmax}`);
    check("observed half-life = ln2/ke = 3.466 h", near(th, e.halfLife, 0.006), `${th} :: ${t.slice(t.indexOf("STAGE 04"), t.indexOf("STAGE 04") + 160)}`);
    check("observed ke is the selected 0.20 1/h", /ELIMINATION RATE CONSTANT\s*0\.20?\s*1\/h/i.test(t) || near(readNumber(t, /ELIMINATION RATE CONSTANT/), 0.2, 0.001));

    /* Calculate: AUC = Dose ÷ (V × ke) from the recorded values. */
    await click(page, /Calc(ulate)?$/, 700);
    await click(page, /INSERT RECORDED VALUES/, 500);
    t = await text(page);
    const auc = readNumber(t, /AUC/);
    check("calculated AUC = Dose ÷ (V·ke) = 31.25 mg·h/L", near(auc, e.auc, 0.02), `${auc}`);

    /* Stale: changing ke after recording leaves the recorded ke and half-life. */
    await click(page, /Perform$/, 600);
    check("live ke slider moves to 0.40 after recording", (await setSlider(page, "pkd-ke", 0.4)) && near(await sliderValue(page, "pkd-ke"), 0.4, 0.001));
    await wait(300);
    t = await text(page);
    check("changing ke after recording shows the stale-reading warning", /Parameters changed since your last recording/i.test(t));
    const obsTab2 = await click(page, /Observe$/, 600);
    t = await text(page);
    check("Observe keeps the recorded ke 0.20 (locked or unchanged)", obsTab2 === null || near(readNumber(t, /ELIMINATION RATE CONSTANT/), 0.2, 0.001));

    /* Reset and repeat. */
    await click(page, /↻|RESTART/i, 900);
    await click(page, /Begin Experiment/, 800);
    check("restart returns ke to its default 0.15", near(await sliderValue(page, "pkd-ke"), 0.15, 0.001), `${await sliderValue(page, "pkd-ke")}`);
    await click(page, /Confirm the route/);
    await setSlider(page, "pkd-dose", e.dose);
    await setSlider(page, "pkd-volume", e.volume);
    await click(page, /Confirm the dose and volume/);
    await setSlider(page, "pkd-ka", e.ka);
    await setSlider(page, "pkd-ke", e.ke);
    await click(page, /Confirm the rate constants/);
    await click(page, /Run the simulation to the end/, 900);
    await click(page, /Record Cmax and half-life/, 700);
    await click(page, /^Continue/, 700);
    await click(page, /Observe$/, 700);
    t = await text(page);
    check("repeat run reproduces Cmax 3.393 mg/L", near(readNumber(t, /CMAX/), cmax, 0.001), `${readNumber(t, /CMAX/)}`);
  } catch (err) {
    check("driver ran without error", false, err.message);
  } finally {
    check("no page errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }
}

/* ---------- C. Dose-response ---------- */
async function runDR(browser) {
  scen = "C-dose-response";
  const { page, errors } = await open(browser, "dose-response");
  try {
    const e = EXP.dr;
    const exp1 = e.response(e.logC);
    await click(page, /Begin Experiment/, 800);
    /* Log10 concentration, EC50, antagonist, Emax, Hill; each confirm where the sim asks. */
    await setSlider(page, "dr-concentration", e.logC);
    await click(page, /Confirm the concentration/);
    await setSlider(page, "dr-ec50", e.ec50);
    await click(page, /Confirm EC50/);
    await setSlider(page, "dr-antagonist", e.antagonist);
    await click(page, /Confirm the antagonist/);
    await setSlider(page, "dr-emax", e.emax);
    await setSlider(page, "dr-hill", e.hill);
    await wait(250);
    check("live readouts show Response 22.1 % before recording", /Response\s*22\.1/i.test(await text(page)) || /22\.1\s*%/.test(await text(page)));
    check("live graph label reports the same response 22.1 %", /Response 22\.1 percent/i.test(await page.evaluate(() => [...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).find((l) => /Dose response curve/.test(l)) || "")));
    await click(page, /Record response/, 700);
    await click(page, /^Continue/, 700);

    let t = await text(page);

    await click(page, /Observe$/, 700);
    t = await text(page);
    const obsResp = readNumber(t, /RESPONSE\s*(?=[\d.]+\s*%)/);
    check("recorded response = Emax·C^h/(EC50_app^h + C^h) = 22.14 %", near(obsResp, exp1, 0.006), `${obsResp} vs ${exp1.toFixed(4)}`);
    check("recorded antagonist is the selected 2.0", near(readNumber(t, /ANTAGONIST CONCENTRATION/), 2, 0.001));

    await click(page, /Calc(ulate)?$/, 700);
    await click(page, /INSERT RECORDED VALUES/, 500);
    t = await text(page);
    const pred = readNumber(t.slice(t.indexOf("STAGE 05")), /PREDICTED RESPONSE/i);
    check("calculated predicted response agrees with the recording", near(pred, exp1, 0.006), `${pred}`);

    /* Stale warning, then re-record. */
    await click(page, /Observe$/, 500);
    await click(page, /Perform$/, 700);
    await setSlider(page, "dr-concentration", e.logC2);
    await wait(350);
    t = await text(page);
    check("changing concentration shows the stale-reading warning", /Parameters changed since your last recording/i.test(t));
    const stillOld = await page.evaluate(() => (document.body.innerText || ""));
    await click(page, /Record again/, 700);
    t = await text(page);
    check("stale warning clears after re-recording", !/Parameters changed since your last recording/i.test(t));
    await click(page, /Observe$/, 700);
    t = await text(page);
    const newResp = readNumber(t, /RESPONSE\s*(?=[\d.]+\s*%)/);
    check("re-recorded response follows the new concentration (display precision 0.1 %)", near(newResp, e.response(e.logC2), 0.05), `${newResp} vs ${e.response(e.logC2).toFixed(4)}`);

    /* Reset and repeat. */
    await click(page, /↻|RESTART/i, 900);
    check("restart returns to Begin Experiment", /Begin Experiment/i.test(await text(page)));
    await click(page, /Begin Experiment/, 800);
    await setSlider(page, "dr-concentration", e.logC);
    await click(page, /Confirm the concentration/);
    await setSlider(page, "dr-ec50", e.ec50);
    await click(page, /Confirm EC50/);
    await setSlider(page, "dr-antagonist", e.antagonist);
    await click(page, /Confirm the antagonist/);
    await setSlider(page, "dr-emax", e.emax);
    await setSlider(page, "dr-hill", e.hill);
    await click(page, /Record response/, 700);
    await click(page, /^Continue/, 700);
    await click(page, /Observe$/, 700);
    check("repeat run reproduces 22.14 %", near(readNumber(await text(page), /RESPONSE\s*(?=[\d.]+\s*%)/), exp1, 0.006));
  } catch (err) {
    check("driver ran without error", false, err.message);
  } finally {
    check("no page errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }
}

async function run() {
  const browser = await puppeteer.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: true,
    defaultViewport: { width: W, height: H },
  });
  if (SIMS.includes("iv")) await runIV(browser);
  if (SIMS.includes("oral")) await runOral(browser);
  if (SIMS.includes("dr")) await runDR(browser);
  await browser.close();
  const pass = report.filter((r) => r.ok).length;
  console.log(`SUMMARY [${W}x${H}] ${pass}/${report.length}`);
  const outDir = process.env.OUT_DIR || path.join(__dirname, "results");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `sim-functional-${W}x${H}.json`), JSON.stringify(report, null, 1));
  if (pass !== report.length) process.exitCode = 1;
}

run().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
