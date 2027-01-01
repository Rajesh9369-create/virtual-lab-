import assert from "node:assert/strict";
import { test, runAll } from "./harness.ts";
import { purgeLegacyAuthTokens, sessionAuthStorage } from "../../src/backend/sessionAuthStorage.ts";
import { createUnavailableBackend, BACKEND_UNAVAILABLE_MESSAGE } from "../../src/backend/unavailableAdapter.ts";

// In-memory Storage stand-in, so the test runs without a browser.
class MemStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
}
function installWindow(opts: { throwOnSession?: boolean } = {}) {
  const local = new MemStorage();
  const session = new MemStorage();
  if (opts.throwOnSession) {
    const boom = () => { throw new Error("storage blocked"); };
    Object.assign(session, { getItem: boom, setItem: boom, removeItem: boom });
  }
  (globalThis as any).window = { localStorage: local, sessionStorage: session };
  return { local, session };
}

test("legacy Supabase tokens are removed from localStorage", () => {
  const { local } = installWindow();
  local.setItem("sb-synthetic-project-auth-token", "{}");
  local.setItem("sb-synthetic-project-auth-token-code-verifier", "{}");
  purgeLegacyAuthTokens();
  assert.equal(local.getItem("sb-synthetic-project-auth-token"), null);
  assert.equal(local.getItem("sb-synthetic-project-auth-token-code-verifier"), null);
});
test("unrelated localStorage keys are preserved (device progress data)", () => {
  const { local } = installWindow();
  local.setItem("pvl.student-progress.v1", "{}");
  local.setItem("sb-looks-like-but-not-auth", "keep");
  purgeLegacyAuthTokens();
  assert.equal(local.getItem("pvl.student-progress.v1"), "{}");
  assert.equal(local.getItem("sb-looks-like-but-not-auth"), "keep");
});
test("session tokens are written to sessionStorage, never to localStorage", () => {
  const { local, session } = installWindow();
  sessionAuthStorage.setItem("sb-synthetic-project-auth-token", "{\"synthetic\":true}");
  assert.equal(session.getItem("sb-synthetic-project-auth-token"), "{\"synthetic\":true}");
  assert.equal(local.length, 0);
  sessionAuthStorage.removeItem("sb-synthetic-project-auth-token");
  assert.equal(session.getItem("sb-synthetic-project-auth-token"), null);
});
test("reads fail safe to null when storage is blocked", () => {
  installWindow({ throwOnSession: true });
  assert.equal(sessionAuthStorage.getItem("anything"), null);
});
test("writes fail loudly when storage is blocked (not silently dropped)", () => {
  installWindow({ throwOnSession: true });
  assert.throws(() => sessionAuthStorage.setItem("k", "v"), /storage blocked/);
});

test("unavailable backend reports no user and is not thenable", async () => {
  const b: any = createUnavailableBackend();
  assert.equal(b.kind, "unavailable");
  assert.equal(b.isRealDatabase, false);
  assert.equal(await b.getCurrentUserId(), null);
  const resolved = await Promise.resolve(b); // must not hang or call "then"
  assert.equal(resolved.kind, "unavailable");
});
test("unavailable backend refuses sign-in with the explicit message", async () => {
  const b: any = createUnavailableBackend();
  await assert.rejects(() => b.signIn("a@synthetic.test", "x"), (e: Error) => e.message === BACKEND_UNAVAILABLE_MESSAGE);
  await assert.rejects(() => b.signUp("a@synthetic.test", "x", "y"), (e: Error) => e.message === BACKEND_UNAVAILABLE_MESSAGE);
});

await runAll();
