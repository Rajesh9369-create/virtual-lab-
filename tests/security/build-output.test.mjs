// Checks the production build output. Run after `npm run build`.
// Reads dist/index.html only. Prints no page content.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const file = process.argv[2] ?? "dist/index.html";
let pass = 0, fail = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log(`PASS  ${name}`); } catch (e) { fail++; console.log(`FAIL  ${name}  [${e.message}]`); } };

assert.ok(existsSync(file), `${file} missing; run npm run build first`);
const html = readFileSync(file, "utf8");
const csp = (html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] ?? "";
const scriptBlocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];

ok("a Content-Security-Policy meta tag is present", () => assert.ok(csp.length > 0));
ok("CSP restricts default-src to 'self'", () => assert.match(csp, /default-src 'self'/));
ok("script-src has no 'unsafe-inline'", () => assert.doesNotMatch(csp.match(/script-src[^;]*/)[0], /'unsafe-inline'/));
ok("script-src has no 'unsafe-eval'", () => assert.doesNotMatch(csp, /'unsafe-eval'/));
ok("object-src is 'none'", () => assert.match(csp, /object-src 'none'/));
ok("every inline script is allowed by hash", () => {
  for (const [, , body] of scriptBlocks) {
    const h = `'sha256-${createHash("sha256").update(body).digest("base64")}'`;
    assert.ok(csp.includes(h), "an inline script hash is missing from the CSP");
  }
});
ok("there are no external script tags", () => {
  for (const [, attrs] of scriptBlocks) assert.doesNotMatch(attrs, /\bsrc\s*=/);
});
ok("no sourceMappingURL comments in HTML", () => assert.doesNotMatch(html, /sourceMappingURL/));
ok("no .map files in the output folder", () => {
  const dir = file.replace(/\/[^/]+$/, "");
  const maps = readdirSync(dir).filter(f => f.endsWith(".map"));
  assert.equal(maps.length, 0, maps.join(", "));
});
ok("referrer policy meta is present", () => assert.match(html, /name="referrer" content="strict-origin-when-cross-origin"/));
ok("frame-ancestors is NOT in the meta tag (header-only directive)", () => assert.doesNotMatch(csp, /frame-ancestors/));
ok("no frame-ancestors/X-Frame directives leak into meta CSP", () => assert.doesNotMatch(csp, /X-Frame/i));

console.log(`\n${pass}/${pass + fail} passed`);
process.exitCode = fail ? 1 : 0;
