// Homepage discipline cards (Prompt 32, Part B). 390 px.
//
//   node tests/kit/homepage-cards.mjs --snapshot <file.json>
//       Records computed styles and rects of the nine cards (no assertions).
//       Used to compare the homepage before and after the change.
//
//   node tests/kit/homepage-cards.mjs
//       For each of the nine cards:
//         a. click it with the mouse: reaches its route, no page or unexpected
//            console errors, the library filter (if any) is selected, then Back
//            returns to the homepage;
//         b. Tab to it from the top of the page, press Enter: reaches the same route.
//       Plus one Tab-order pass over all nine cards, and overflow at 390.
//
// Known console noise: Google Fonts requests blocked by the sandbox (same
// filter as smoke-five-labs.mjs).

import { launch, note, sleep, previewSync, PREVIEW_URL, overflowScan } from "./kit.mjs";
import { writeFileSync, readFileSync } from "node:fs";

const KNOWN_CONSOLE = /fonts\.(googleapis|gstatic)\.com|ERR_BLOCKED_BY_CLIENT|net::ERR_/i;

// Expected targets: AVAILABLE public labs in the registry (Prompt 32 Part A findings).
// a discipline with an AVAILABLE public lab links to #/lab?domain=<name>; others to #/lab.
const CARDS = [
  { name: "Pharmaceutical Analysis", filter: "Pharmaceutical Analysis" },
  { name: "Pharmaceutics", filter: "Pharmaceutics" },
  { name: "Pharmacognosy", filter: null },
  { name: "Microbiology", filter: null },
  { name: "Pharmacology", filter: "Pharmacology" },
  { name: "Biopharmaceutics & Pharmacokinetics", filter: "Biopharmaceutics & Pharmacokinetics" },
  { name: "Clinical Pharmacy", filter: "Clinical Pharmacy" },
  { name: "Hospital Pharmacy", filter: "Hospital Pharmacy" },
  { name: "Clinical Research", filter: null },
];

const results = [];
const record = (card, name, ok, detail = "") => {
  results.push({ card, name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${card}  ${name}${detail ? `  (${detail})` : ""}`);
};

const args = process.argv.slice(2);
const snapIdx = args.indexOf("--snapshot");
const SNAPSHOT = snapIdx >= 0 ? args[snapIdx + 1] : null;

/* ---------- helpers ---------- */

async function openHome(page) {
  await page.goto(PREVIEW_URL + "#/", { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(900);
  await page.evaluate(() => document.querySelector("#domains")?.scrollIntoView({ block: "start" }));
  await sleep(1400); // Reveal animations settle
}

/** Computed styles and geometry of every card, read from the DOM. */
const snapshotCards = (page) => page.evaluate(() => {
  const cs = (el, props) => {
    const s = getComputedStyle(el);
    return Object.fromEntries(props.map((p) => [p, s.getPropertyValue(p)]));
  };
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  };
  return [...document.querySelectorAll("#domains article")].map((article) => {
    const title = [...article.querySelectorAll("span")].find((s) => s.childElementCount === 0 && s.textContent.trim() && s.className.includes("text-xl"));
    const line = [...article.querySelectorAll("span")].find((s) => s.childElementCount === 0 && s.className.includes("text-[13px]"));
    const number = [...article.querySelectorAll("span")].find((s) => s.childElementCount === 0 && s.className.includes("tracking-[0.22em]"));
    const img = article.querySelector("img");
    // The status badge (StatusTag): the pill, and its text label.
    const pill = article.querySelector("span.rounded-full.border-clay");
    const pillLabel = pill ? [...pill.querySelectorAll("span")].find((s) => s.childElementCount === 0 && s.textContent.trim()) : null;
    const pillDot = pill ? pill.querySelector("span[aria-hidden]") : null;
    const badge = pill
      ? {
          text: pillLabel ? pillLabel.textContent.trim() : "",
          rect: rect(pill),
          ...cs(pill, ["padding-top", "padding-right", "padding-bottom", "padding-left", "border-radius", "border-top-width", "border-top-color", "background-color", "display"]),
          label: pillLabel ? cs(pillLabel, ["font-size", "font-family", "font-weight", "letter-spacing", "color", "text-transform", "line-height"]) : null,
          dot: pillDot ? { rect: rect(pillDot), ...cs(pillDot, ["background-color", "border-radius"]) } : null,
        }
      : null;
    const anchor = article.querySelector("a");
    return {
      text: article.innerText.replace(/\s+/g, " ").trim(),
      article: { rect: rect(article), ...cs(article, ["padding-top", "padding-right", "padding-bottom", "padding-left", "border-radius", "border-top-width", "border-top-color", "background-color", "overflow"]) },
      title: title ? { rect: rect(title), ...cs(title, ["font-size", "font-weight", "color", "line-height", "font-family", "letter-spacing"]) } : null,
      line: line ? { rect: rect(line), ...cs(line, ["font-size", "color", "line-height"]) } : null,
      number: number ? { ...cs(number, ["font-size", "color"]) } : null,
      image: img ? { rect: rect(img), "object-fit": getComputedStyle(img).objectFit } : null,
      badge,
      anchor: anchor
        ? { href: anchor.getAttribute("href"), rect: rect(anchor), ...cs(anchor, ["display", "text-decoration-line", "color", "padding-top", "padding-left", "font-size", "border-radius"]) }
        : null,
    };
  });
});

/** Focus order: index (0-8) of the card anchor that has focus, or -1. */
const focusedCardIndex = (page) => page.evaluate(() => {
  const anchors = [...document.querySelectorAll("#domains article a")];
  return anchors.indexOf(document.activeElement);
});

/** Presses Tab from the current focus until card `index` has focus. */
async function tabToCard(page, index, maxPresses = 400) {
  for (let i = 0; i < maxPresses; i++) {
    await page.keyboard.press("Tab");
    if ((await focusedCardIndex(page)) === index) return true;
  }
  return false;
}

/** Scrolls the card into view instantly (the page uses smooth scrolling), then clicks its centre. */
async function clickCard(page, index) {
  const box = await page.evaluate((i) => {
    const a = document.querySelectorAll("#domains article a")[i];
    if (!a) return null;
    a.scrollIntoView({ block: "center", behavior: "instant" });
    const r = a.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, index);
  await sleep(600); // let scroll and Reveal settle before the coordinates are used
  if (!box) return false;
  const again = await page.evaluate((i) => {
    const a = document.querySelectorAll("#domains article a")[i];
    const r = a.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hitsCard: a.contains(document.elementFromPoint(x, y)) };
  }, index);
  if (!again.hitsCard) return false;
  await page.mouse.click(again.x, again.y);
  return true;
}

const routeOf = (page) => page.evaluate(() => decodeURIComponent(window.location.hash));

/** Checks that the library shows the card's discipline as selected (or All when no filter). */
const libraryState = (page) => page.evaluate(() => {
  const pressed = [...document.querySelectorAll("button[aria-pressed]")]
    .filter((b) => b.getAttribute("aria-pressed") === "true")
    .map((b) => b.textContent.trim());
  const main = (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ");
  return { pressed, mainLength: main.length };
});

/* ---------- compare mode (Prompt 33) ---------- */

/** Style fields compared between two snapshots. Positions (x, y) and badge text are excluded;
 * badge width and height are compared, because a change there is a visual change. */
const styleOnly = (value) => JSON.stringify(value, (k, v) => (k === "text" || k === "x" || k === "y" ? undefined : v));

const compareIdx = args.indexOf("--compare");
if (compareIdx >= 0) {
  const base = JSON.parse(readFileSync(args[compareIdx + 1], "utf8"));
  const sync = await previewSync();
  if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }
  const { browser, page } = await launch({ width: 390, height: 844 });
  let now;
  try {
    await openHome(page);
    now = await snapshotCards(page);
  } finally {
    await browser.close();
  }
  const diffs = [];
  base.forEach((b, i) => {
    const n = now[i];
    for (const key of ["article", "title", "line", "number", "image", "anchor", "badge"]) {
      if (key === "anchor") continue; // the anchor is new in Prompt 32; compared in Prompt 32's snapshot
      const bv = b[key], nv = n[key];
      if (key === "badge") {
        const bs = styleOnly({ ...bv, rect: bv && { w: bv.rect.w, h: bv.rect.h } });
        const ns = styleOnly({ ...nv, rect: nv && { w: nv.rect.w, h: nv.rect.h } });
        if (bs !== ns) diffs.push({ card: i + 1, part: "badge", before: bs.slice(0, 400), after: ns.slice(0, 400) });
        if (bv && nv && bv.text !== nv.text) console.log(`text  card ${i + 1}: "${bv.text}" -> "${nv.text}"`);
      } else if (styleOnly(bv) !== styleOnly(nv)) {
        diffs.push({ card: i + 1, part: key, before: styleOnly(bv).slice(0, 300), after: styleOnly(nv).slice(0, 300) });
      }
    }
  });
  if (diffs.length) console.log(JSON.stringify(diffs, null, 1));
  console.log(`compare: ${base.length} cards, ${diffs.length} style difference(s) outside badge text`);
  process.exit(diffs.length ? 1 : 0);
}

/* ---------- snapshot mode ---------- */

if (SNAPSHOT) {
  const sync = await previewSync();
  if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }
  const { browser, page } = await launch({ width: 390, height: 844 });
  try {
    await openHome(page);
    const data = await snapshotCards(page);
    writeFileSync(SNAPSHOT, JSON.stringify(data, null, 2));
    console.log(`snapshot: ${data.length} cards written to ${SNAPSHOT}`);
  } finally {
    await browser.close();
  }
  process.exit(0);
}

/* ---------- scenario mode ---------- */

const sync = await previewSync();
if (!sync.ok) { console.log("FAIL preview-sync"); process.exit(1); }

/** Attaches error listeners. Returns a list that receives page and console errors. */
function watch(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${String(e.message || e).slice(0, 160)}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !KNOWN_CONSOLE.test(m.text())) errors.push(`console: ${m.text().slice(0, 160)}`);
  });
  return errors;
}

for (let i = 0; i < CARDS.length; i++) {
  const card = CARDS[i];
  const expectHash = card.filter ? `#/lab?domain=${card.filter}` : "#/lab";

  // a. Mouse click, then Back.
  {
    const { browser, page } = await launch({ width: 390, height: 844 });
    const errors = watch(page);
    try {
      await openHome(page);
      const anchors = await page.evaluate(() => document.querySelectorAll("#domains article a").length);
      const clicked = await clickCard(page, i);
      await sleep(1200);
      const hash = await routeOf(page);
      record(card.name, "click reaches the library route", clicked && hash === expectHash, `${hash || "(none)"}; anchors on page: ${anchors}`);
      const state = await libraryState(page);
      const shown = card.filter ? state.pressed.includes(card.filter) : state.pressed.includes("All");
      record(card.name, card.filter ? "library shows the discipline filter selected" : "library shows All (no lab for this discipline)", shown, `pressed: ${state.pressed.join(", ") || "none"}`);
      record(card.name, "library page has content", state.mainLength > 200, `${state.mainLength} characters`);
      await page.goBack();
      await sleep(1200);
      const backOk = await page.evaluate(() => !!document.querySelector("#domains"));
      record(card.name, "Back returns to the homepage", backOk);
      record(card.name, "no page or unexpected console errors (click)", errors.length === 0, errors.slice(0, 2).join(" | "));
    } finally {
      await browser.close();
    }
  }

  // b. Keyboard: Tab to the card from the top of the page, press Enter.
  {
    const { browser, page } = await launch({ width: 390, height: 844 });
    const errors = watch(page);
    try {
      await openHome(page);
      await page.evaluate(() => document.activeElement?.blur());
      const reached = await tabToCard(page, i);
      const onCard = reached && (await focusedCardIndex(page)) === i;
      record(card.name, "Tab reaches the card", onCard);
      if (onCard) {
        await page.keyboard.press("Enter");
        await sleep(1200);
        const hash = await routeOf(page);
        record(card.name, "Enter opens the card", hash === expectHash, hash || "(none)");
      }
      record(card.name, "no page or unexpected console errors (keyboard)", errors.length === 0, errors.slice(0, 2).join(" | "));
    } finally {
      await browser.close();
    }
  }
}

// c. Focus ring on a card (own page, so the Tab starting point is clean).
{
  const { browser, page } = await launch({ width: 390, height: 844 });
  try {
    await openHome(page);
    await tabToCard(page, 0);
    const ring = await page.evaluate(() => {
      const s = getComputedStyle(document.activeElement);
      return { style: s.outlineStyle, width: s.outlineWidth, offset: s.outlineOffset, color: s.outlineColor };
    });
    record("all", "focus ring on a card is the site ember outline, inside the card",
      ring.style === "solid" && ring.width === "2px" && ring.offset === "-4px",
      `${ring.style} ${ring.width} offset ${ring.offset} ${ring.color}`);
  } finally {
    await browser.close();
  }
}

// d. One Tab pass over the nine cards in order (own page, from the top of the homepage).
{
  const { browser, page } = await launch({ width: 390, height: 844 });
  try {
    await openHome(page);
    await page.evaluate(() => document.activeElement?.blur());
    const order = [];
    for (let p = 0; p < 500 && order.length < CARDS.length; p++) {
      await page.keyboard.press("Tab");
      const idx = await focusedCardIndex(page);
      if (idx >= 0 && order[order.length - 1] !== idx) order.push(idx);
    }
    const expected = CARDS.map((_, i) => i);
    record("all", "one Tab pass visits the nine cards in order", JSON.stringify(order) === JSON.stringify(expected), order.join(","));
  } finally {
    await browser.close();
  }
}

// e. Geometry and overflow at 390 and 768.
{
  const { browser, page } = await launch({ width: 390, height: 844 });
  try {
    await openHome(page);
    const snap = await snapshotCards(page);
    const small = snap.filter((c) => c.anchor && (c.anchor.rect.h < 44 || c.anchor.rect.w < 44));
    record("all", "every card link is at least 44 px tall and wide", snap.length === 9 && small.length === 0, `${snap.filter((c) => c.anchor).length}/9 anchors; ${small.length} under 44 px`);
  } finally {
    await browser.close();
  }
  const rows = await overflowScan([{ name: "homepage", hash: "/" }], [390, 768]);
  for (const r of rows) record("all", `no horizontal overflow on the homepage at ${r.width}`, r.ok, `${r.sw}/${r.cw}`);
}

// f. Status badges (Prompt 33): text follows the lab registry; single line; same size class.
{
  const { browser, page } = await launch({ width: 390, height: 844 });
  try {
    await openHome(page);
    const snap = await snapshotCards(page);
    snap.forEach((c, i) => {
      const want = CARDS[i].filter ? "Labs available" : "In development";
      record(CARDS[i].name, `badge reads "${want}"`, c.badge?.text === want, c.badge?.text || "no badge");
    });
    const sizes = [...new Set(snap.map((c) => `${c.badge?.rect.w}x${c.badge?.rect.h}`))];
    record("all", "all nine badges are one line (same height as the single-line baseline, 23 px)", snap.every((c) => c.badge?.rect.h === 23), sizes.join(", "));
    record("all", "badge size is the same for both labels (one width in use)", sizes.length === 1, sizes.join(", "));
  } finally {
    await browser.close();
  }
}

const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} homepage card checks passed`);
note("homepage-cards", failed.length ? "FAIL" : "PASS");
process.exit(failed.length ? 1 : 0);
