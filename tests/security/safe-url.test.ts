import assert from "node:assert/strict";
import { test, runAll } from "./harness.ts";
import { safeExternalUrl } from "../../src/utils/safeUrl.ts";

test("https URL is returned normalised", () => {
  assert.equal(safeExternalUrl("https://ipc.gov.in/mandates/x.html"), "https://ipc.gov.in/mandates/x.html");
});
test("surrounding whitespace is trimmed", () => {
  assert.equal(safeExternalUrl("  https://example.test/a  "), "https://example.test/a");
});
test("javascript: URLs are rejected", () => {
  assert.equal(safeExternalUrl("javascript:alert(1)"), null);
  assert.equal(safeExternalUrl("JaVaScRiPt:alert(1)"), null);
});
test("data: and vbscript: URLs are rejected", () => {
  assert.equal(safeExternalUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(safeExternalUrl("vbscript:msgbox(1)"), null);
});
test("plain http is rejected", () => {
  assert.equal(safeExternalUrl("http://example.test/"), null);
});
test("relative, empty and missing values are rejected", () => {
  assert.equal(safeExternalUrl("/relative/path"), null);
  assert.equal(safeExternalUrl(""), null);
  assert.equal(safeExternalUrl(null), null);
  assert.equal(safeExternalUrl(undefined), null);
});

await runAll();
