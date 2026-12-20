// Responsive regression: document-level overflow across viewports and experiment stages.
// Run: PUPPETEER_CORE=<path to puppeteer-core> CHROMIUM_PKG=<path to @sparticuz/chromium> node tests/responsive/overflow.cjs
// Overflow + touch-target survey. Usage: LABEL=before VP=390x844 ROUTES=home node measure.cjs
const puppeteer = require(process.env.PUPPETEER_CORE || 'puppeteer-core');
const chromium = require(process.env.CHROMIUM_PKG || '@sparticuz/chromium');
const fs = require('fs');
const APP = process.env.APP || 'http://127.0.0.1:4173/index.html';
const LABEL = process.env.LABEL || 'run';
const VIEWPORTS = (process.env.VP || '320x568,360x800,375x812,390x844,412x915,430x932,768x1024,1024x768,1366x768,1440x900,667x375,844x390')
  .split(',').map(v => v.split('x').map(Number));
const wait = ms => new Promise(r => setTimeout(r, ms));
const ROUTES = (process.env.ROUTES || '').split(',').filter(Boolean);
const EXP = [
  ['titration', 'lab/experiment/acid-base-titration'],
  ['dilution', 'lab/experiment/solution-preparation-by-dilution'],
  ['pk-iv', 'lab/experiment/one-compartment-pharmacokinetics'],
  ['pk-oral', 'lab/experiment/pharmacokinetics-over-time'],
  ['dose-response', 'lab/experiment/dose-response'],
];
const STATIC = [['home', ''], ['curriculum', 'curriculum'], ['lab', 'lab'], ['progress', 'progress'],
  ['clinical', 'clinical'], ['hospital', 'hospital'], ['resources', 'resources'], ['signin', 'signin']];
const MEASURE = `(() => {
  const vw = document.documentElement.clientWidth;
  const doc = { sw: document.documentElement.scrollWidth, cw: vw };
  const offenders = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (getComputedStyle(el).position === 'fixed') continue;
    if (r.right > vw + 1 || r.left < -1) {
      const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '';
      offenders.push({ tag: el.tagName.toLowerCase(), id: (el.id || '') + (cls ? '.' + cls : ''), right: Math.round(r.right), w: Math.round(r.width) });
    }
  }
  offenders.sort((a, b) => b.right - a.right);
  const small = [...document.querySelectorAll('button, a, input, [role=button]')].filter(el => {
    const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
  }).length;
  return { doc, offenders: offenders.slice(0, 4), offenderCount: offenders.length, smallTargets: small };
})()`;

(async () => {
  const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true, defaultViewport: { width: 1440, height: 900 } });
  const out = [];
  const page = await browser.newPage();
  await page.goto(APP + '#/curriculum', { waitUntil: 'networkidle0', timeout: 60000 }).catch(() => {});
  await wait(800);
  const subjects = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))
    .filter(h => h && /^#\/curriculum\/\d+\//.test(h)))]).catch(() => []);
  const targets = [...STATIC, ...EXP];
  if (subjects[0]) targets.push(['subject', subjects[0].replace(/^#\//, '')]);
  for (const [vw, vh] of VIEWPORTS) {
    await page.setViewport({ width: vw, height: vh });
    for (const [name, route] of targets) {
      if (ROUTES.length && !ROUTES.includes(name)) continue;
      await page.goto(APP + '#/' + route, { waitUntil: 'networkidle0', timeout: 60000 }).catch(() => {});
      await wait(500);
      out.push({ vp: `${vw}x${vh}`, page: name, stage: 'entry', ...(await page.evaluate(MEASURE)) });
      if (EXP.some(([n]) => n === name)) {
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Begin Experiment/i.test(x.innerText)); if (b) b.click(); });
        await wait(600);
        for (const st of ['Prepare', 'Perform', 'Observe', 'Calculate', 'Interpret', 'Result', 'Viva']) {
          await page.evaluate(st => {
            const b = [...document.querySelectorAll('button')].find(x => new RegExp('\\d\\d\\s*' + st + '$').test(x.innerText.replace(/\s+/g, ' ').trim()));
            if (b) b.click();
          }, st);
          await wait(450);
          out.push({ vp: `${vw}x${vh}`, page: name, stage: st, ...(await page.evaluate(MEASURE)) });
        }
      }
    }
  }
  await browser.close();
  fs.mkdirSync('/tmp/responsive-results', { recursive: true });
  fs.writeFileSync(`/tmp/responsive-results/${LABEL}.json`, JSON.stringify({ subjects: subjects.slice(0, 3), records: out }, null, 1));
  const bad = out.filter(r => r.doc.sw > r.doc.cw);
  console.log(`LABEL=${LABEL} records=${out.length} pageOverflowRecords=${bad.length}`);
  const byKey = {};
  for (const r of bad) { const k = r.vp + ' ' + r.page; (byKey[k] = byKey[k] || []).push(r.stage + ' +' + (r.doc.sw - r.doc.cw) + 'px'); }
  for (const [k, v] of Object.entries(byKey)) console.log('  ' + k + ': ' + [...new Set(v)].slice(0, 5).join(', '));
  if (bad.length) { console.error('FAIL: document-level horizontal overflow'); process.exit(1); }
  console.log('PASS: no document-level horizontal overflow');
})().catch(e => { console.error('ERR', e); process.exit(1); });
