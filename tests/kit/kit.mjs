// Reusable browser test kit. No dependencies beyond the repo's esbuild.
// Env: PUPPETEER_CORE (puppeteer-core package dir), CHROMIUM_PKG (@sparticuz/chromium
// package dir), LD_LIBRARY_PATH (if the Chromium build needs it). See README.md.
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, cpSync, rmSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname, resolve, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync, spawn } from "node:child_process";
import http from "node:http";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const req = createRequire(import.meta.url);
export const PREVIEW_DIR = "/tmp/preview-final";
export const PREVIEW_PORT = Number(process.env.PREVIEW_PORT || 4173);
export const PREVIEW_URL = process.env.PREVIEW_URL || `http://127.0.0.1:${PREVIEW_PORT}/`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- logging */
export const actions = [];
export function note(kind, detail) {
  actions.push({ kind, detail });
  if (process.env.KIT_QUIET !== "1") console.log(`    kit ${kind}: ${detail}`);
}

/* ------------------------------------------------------------ 1. launch */
function fromEnv(name) {
  const p = process.env[name];
  if (!p) throw new Error(`${name} is not set (see tests/kit/README.md)`);
  const m = req(p);
  return m.default ?? m;
}
/** A fresh browser per scenario. Page errors are collected in `errors`. */
export async function launch({ width = 390, height = 844 } = {}) {
  const puppeteer = fromEnv("PUPPETEER_CORE");
  const chromium = fromEnv("CHROMIUM_PKG");
  const browser = await puppeteer.launch({
    executablePath: await chromium.executablePath(),
    args: [...chromium.args, "--no-sandbox"],
    headless: true,
    defaultViewport: { width, height, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  return { browser, page, errors, close: () => browser.close() };
}

/* -------------------------------------------------------- 2. click helpers */
/** Finds the first visible, enabled element matching `re` and acts on it. */
async function act(page, re, { kind, tag, mode, timeout = 6000 }) {
  const flags = re.flags.includes("i") ? re.flags : re.flags + "i";
  const spec = { source: re.source, flags, kind, tag, mode };
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const label = await page.evaluate((spec) => {
      const r = new RegExp(spec.source, spec.flags);
      for (const el of document.querySelectorAll(spec.tag)) {
        const box = el.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const text =
          spec.kind === "aria"
            ? el.getAttribute("aria-label") || ""
            : `${el.getAttribute("aria-label") || ""} ${el.innerText || el.textContent || ""}`;
        if (!r.test(text.trim())) continue;
        if (el.disabled || el.getAttribute("aria-disabled") === "true") continue;
        el.scrollIntoView({ block: "center" });
        const after = el.getBoundingClientRect();
        const out = text.replace(/\s+/g, " ").trim().slice(0, 80);
        if (spec.mode === "element") { el.click(); return { label: out }; }
        if (spec.mode === "svg") {
          el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
          return { label: out };
        }
        return { label: out, x: after.left + after.width / 2, y: after.top + after.height / 2 };
      }
      return null;
    }, spec);
    if (label && label.x !== undefined) {
      await page.mouse.click(label.x, label.y);
      note(`mouse:${mode}`, label.label);
      return label.label;
    }
    if (label) { note(`click:${mode}`, label.label); return label.label; }
    await sleep(150);
  }
  throw new Error(`no enabled element matched ${re} (${mode})`);
}
/** Case-insensitive text match on buttons, links and labels. */
export const clickText = (page, re, opts = {}) =>
  act(page, re, { kind: "text", tag: opts.tag || "button,a,[role=button],label,input,summary", mode: "element", timeout: opts.timeout });
/** Case-insensitive aria-label match. */
export const clickAria = (page, re, opts = {}) =>
  act(page, re, { kind: "aria", tag: "[aria-label]", mode: "element", timeout: opts.timeout });
/** SVG element (e.g. a <g>) by aria-label, activated with a dispatched click event. */
export const clickSvg = (page, re, opts = {}) =>
  act(page, re, { kind: "aria", tag: "g[aria-label],[aria-label]", mode: "svg", timeout: opts.timeout });
/** Real mouse click at the element's centre (after scrolling it into view). */
export const clickMouse = (page, re, opts = {}) =>
  act(page, re, { kind: "text", tag: opts.tag || "button,a,[role=button]", mode: "mouse", timeout: opts.timeout });

/* ----------------------------------------------------------- 3. reload */
/** A real reload: leaves the page for about:blank, then loads the URL fresh. */
export async function reload(page, url) {
  await page.goto("about:blank", { waitUntil: "load" });
  await page.goto(url, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(600);
}

/* ------------------------------------------------------------ 4. store */
export const STORE_KEY = "pvl.student-progress.v2";
/** The scoped bucket of the progress store (e.g. "general-lab", "pharmd", "bpharm"). */
export async function store(page, scope) {
  return page.evaluate((key, scope) => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data?.scopes?.[scope] ?? null;
  }, STORE_KEY, scope);
}

/* ------------------------------------------------------- 5. engineValues */
/** Bundles an engine module with esbuild (image imports stubbed) and imports it. */
export async function engineValues(entryRel) {
  const esbuild = req("esbuild");
  const dir = mkdtempSync(join(tmpdir(), "kit-engine-"));
  const outfile = join(dir, "bundle.mjs");
  await esbuild.build({
    entryPoints: [resolve(ROOT, entryRel)],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    logLevel: "silent",
    loader: { ".jpg": "empty", ".jpeg": "empty", ".png": "empty" },
  });
  return import(pathToFileURL(outfile).href);
}

/* ---------------------------------------------------------- 6. overflowScan */
const OVERFLOW_JS = () => ({
  sw: document.documentElement.scrollWidth,
  cw: document.documentElement.clientWidth,
});
/** routes: [{ name, hash }]. Returns one row per route and width. */
export async function overflowScan(routes, widths, base = PREVIEW_URL) {
  const rows = [];
  for (const width of widths) {
    const { browser, page, errors } = await launch({ width, height: 900 });
    try {
      for (const r of routes) {
        await reload(page, base + "#" + r.hash);
        const m = await page.evaluate(OVERFLOW_JS);
        rows.push({ name: r.name, width, sw: m.sw, cw: m.cw, ok: m.sw <= m.cw, errors: errors.length });
        note("overflow", `${r.name} @${width}: ${m.sw}/${m.cw}`);
      }
    } finally {
      await browser.close();
    }
  }
  return rows;
}

/* ------------------------------------------------------------ 7. touchScan */
const TOUCH_JS = () => {
  const sel = "button,a[href],input,select,textarea,[role=button],summary,[role=tab]";
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (getComputedStyle(el).visibility === "hidden") continue;
    if (r.width >= 44 && r.height >= 44) continue;
    // Inline links inside running text are exempt (WCAG-style inline exception).
    if (el.tagName === "A" && el.closest("p")) continue;
    const text = (el.getAttribute("aria-label") || el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    out.push({
      tag: el.tagName.toLowerCase(),
      text: text.slice(0, 60),
      w: Math.round(r.width),
      h: Math.round(r.height),
      cls: (typeof el.className === "string" ? el.className : "").split(/\s+/).slice(0, 2).join("."),
    });
  }
  return out;
};
/** Interactive elements under 44x44 CSS px on a route (inline links in paragraphs excluded). */
export async function touchScan(routes, width = 390, base = PREVIEW_URL) {
  const { browser, page } = await launch({ width, height: 844 });
  const result = [];
  try {
    for (const r of routes) {
      await reload(page, base + "#" + r.hash);
      const small = await page.evaluate(TOUCH_JS);
      result.push({ name: r.name, small });
      note("touch", `${r.name} @${width}: ${small.length} under 44px`);
    }
  } finally {
    await browser.close();
  }
  return result;
}

/* ----------------------------------------------------------- 8. previewSync */
/** SHA-256 over every file's path and content, in sorted order. */
export function dirHash(dir) {
  const h = createHash("sha256");
  const walk = (d) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else { h.update(relative(dir, p)); h.update(readFileSync(p)); }
    }
  };
  walk(dir);
  return h.digest("hex").slice(0, 16);
}
const fileHash = (p) => createHash("sha256").update(readFileSync(p)).digest("hex").slice(0, 16);

async function fetchText(url) {
  return new Promise((resolveP) => {
    const req2 = http.get(url, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (body += c));
      res.on("end", () => resolveP(body));
    });
    req2.on("error", () => resolveP(null));
    req2.setTimeout(4000, () => { req2.destroy(); resolveP(null); });
  });
}
const createHashText = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);

/** Serves a directory on 0.0.0.0 with no caching and SPA fallback. Used by the kit. */
export function startStaticServer(dir, port) {
  const html = join(dir, "index.html");
  const server = http.createServer((req2, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(readFileSync(html));
  });
  return new Promise((ok, fail) => server.listen(port, "0.0.0.0", () => ok(server)).on("error", fail));
}

/** Copies dist to PREVIEW_DIR, makes sure the served page is the same build, and checks hashes. */
export async function previewSync() {
  const dist = join(ROOT, "dist");
  if (!existsSync(join(dist, "index.html"))) throw new Error("dist/index.html missing: run npm run build first");
  rmSync(PREVIEW_DIR, { recursive: true, force: true });
  mkdirSync(PREVIEW_DIR, { recursive: true });
  cpSync(dist, PREVIEW_DIR, { recursive: true });
  const hDist = dirHash(dist);
  const hCopy = dirHash(PREVIEW_DIR);
  const indexHash = fileHash(join(dist, "index.html"));
  const servedHash = () => fetchText(PREVIEW_URL).then((t) => (t === null ? null : createHashText(t)));
  let served = await servedHash();
  let restarted = false;
  if (served !== indexHash) {
    // Stale or missing: stop the kit's own stale static server on this port, then start a fresh one.
    const pid = pidListening(PREVIEW_PORT);
    if (pid) {
      try { process.kill(pid, "SIGTERM"); } catch { /* already gone */ }
      await sleep(400);
    }
    const child = spawn(process.execPath, [join(ROOT, "tests", "kit", "static-server.mjs"), PREVIEW_DIR, String(PREVIEW_PORT)], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    restarted = true;
    await sleep(800);
    served = await servedHash();
  }
  return {
    hDist, hCopy, indexHash, servedHash: served, restarted,
    ok: hDist === hCopy && served === indexHash,
  };
}
function pidListening(port) {
  try {
    const out = execFileSync("ss", ["-ltnp"], { encoding: "utf8" });
    const line = out.split("\n").find((l) => l.includes(`:${port} `) || l.includes(`:${port}\n`));
    const m = line && line.match(/pid=(\d+)/);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}
