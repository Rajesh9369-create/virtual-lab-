import assert from "node:assert/strict";
import { test, runAll } from "./harness.ts";
import { resolveBackendMode, isAcceptableSupabaseUrl } from "../../src/backend/mode.ts";

const GOOD_URL = "https://synthetic-project.supabase.co";
const KEY = "synthetic-anon-placeholder";

test("valid https URL and key select the real backend, even in dev", () => {
  assert.equal(resolveBackendMode({ supabaseUrl: GOOD_URL, supabaseAnonKey: KEY, isDevServer: true, demoModeFlag: undefined }), "supabase");
});
test("valid config selects the real backend in production", () => {
  assert.equal(resolveBackendMode({ supabaseUrl: GOOD_URL, supabaseAnonKey: KEY, isDevServer: false, demoModeFlag: undefined }), "supabase");
});
test("supabase takes precedence over the demo flag", () => {
  assert.equal(resolveBackendMode({ supabaseUrl: GOOD_URL, supabaseAnonKey: KEY, isDevServer: false, demoModeFlag: "true" }), "supabase");
});
test("production without configuration fails closed (unavailable)", () => {
  assert.equal(resolveBackendMode({ supabaseUrl: "", supabaseAnonKey: "", isDevServer: false, demoModeFlag: undefined }), "unavailable");
});
test("production never becomes dev mode silently", () => {
  for (const flag of [undefined, "", "1", "TRUE", "yes", "false"]) {
    assert.equal(resolveBackendMode({ supabaseUrl: "", supabaseAnonKey: "", isDevServer: false, demoModeFlag: flag }), "unavailable", `flag=${flag}`);
  }
});
test("dev server without configuration uses the development adapter", () => {
  assert.equal(resolveBackendMode({ supabaseUrl: "", supabaseAnonKey: "", isDevServer: true, demoModeFlag: undefined }), "dev");
});
test("explicit VITE_DEMO_MODE=true enables demo mode in a production build", () => {
  assert.equal(resolveBackendMode({ supabaseUrl: "", supabaseAnonKey: "", isDevServer: false, demoModeFlag: "true" }), "dev");
});
test("URL without key does not select the real backend in production", () => {
  assert.equal(resolveBackendMode({ supabaseUrl: GOOD_URL, supabaseAnonKey: "  ", isDevServer: false, demoModeFlag: undefined }), "unavailable");
});
test("whitespace-only configuration counts as missing", () => {
  assert.equal(resolveBackendMode({ supabaseUrl: "   ", supabaseAnonKey: "   ", isDevServer: false, demoModeFlag: undefined }), "unavailable");
});
test("plain http to a remote host is refused", () => {
  assert.equal(isAcceptableSupabaseUrl("http://synthetic-project.supabase.co"), false);
  assert.equal(resolveBackendMode({ supabaseUrl: "http://synthetic-project.supabase.co", supabaseAnonKey: KEY, isDevServer: false, demoModeFlag: undefined }), "unavailable");
});
test("http to loopback is accepted for local development", () => {
  assert.equal(isAcceptableSupabaseUrl("http://localhost:54321"), true);
  assert.equal(isAcceptableSupabaseUrl("http://127.0.0.1:54321"), true);
});
test("malformed URL is refused", () => {
  assert.equal(isAcceptableSupabaseUrl("not a url"), false);
  assert.equal(resolveBackendMode({ supabaseUrl: "not a url", supabaseAnonKey: KEY, isDevServer: false, demoModeFlag: undefined }), "unavailable");
});

await runAll();
