// Frame-embedding protection regression. Checks the HTTP-header configuration in
// vercel.json. A <meta> CSP cannot enforce frame-ancestors, so the header is the
// control that matters. This checks repository configuration only; it does not
// observe deployed headers.
// Usage: node tests/security/frame-headers.test.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const config = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
const rule = config.headers?.find((h) => h.source === "/(.*)");
assert.ok(rule, "vercel.json must apply headers to all routes");
const headers = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));

assert.equal(headers["X-Frame-Options"], "DENY", "X-Frame-Options must be DENY");
assert.match(headers["Content-Security-Policy"] ?? "", /frame-ancestors 'none'/, "header CSP must set frame-ancestors 'none'");

// The build-injected meta CSP must not be relied on for frame-ancestors.
const viteConfig = readFileSync(join(root, "vite.config.ts"), "utf8");
assert.ok(!/["'`]frame-ancestors/.test(viteConfig), "frame-ancestors must not be emitted by the meta-tag CSP");

console.log("PASS  header-level frame protection is configured (X-Frame-Options DENY; CSP frame-ancestors 'none')");
console.log("NOTE  deployed response headers were not observed in this check");
