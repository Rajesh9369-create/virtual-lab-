// Verifies the exact HTTP requests the Supabase adapter sends, using the real
// supabase-js client with fetch intercepted. Nothing leaves the process.
import assert from "node:assert/strict";
import { test, runAll } from "./harness.ts";

type Rec = { method: string; url: string; body: any; accept: string };
const requests: Rec[] = [];
let stub: {
  signupUser?: any; signupSession?: any; signupError?: any; profileRow?: any;
} = {};

// Synthetic in-memory Storage, so session persistence can be checked.
class MemStorage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
}
const localStore = new MemStorage();
const sessionStore = new MemStorage();
(globalThis as any).window = { localStorage: localStore, sessionStorage: sessionStore };

(globalThis as any).fetch = async (input: any, init: any = {}) => {
  const url = String(input);
  const method = String(init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers ?? {});
  let body: any;
  try { body = init.body ? JSON.parse(init.body) : undefined; } catch { body = init.body; }
  requests.push({ method, url, body, accept: headers.get("accept") ?? "" });
  const json = (status: number, obj: any) =>
    new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });
  if (url.includes("/auth/v1/signup")) {
    if (stub.signupError) return json(400, stub.signupError);
    const user = stub.signupUser ?? { id: "u1", identities: [{}] };
    return json(200, stub.signupSession ? { ...user, ...stub.signupSession } : user);
  }
  if (url.includes("/rest/v1/profiles")) {
    const row = stub.profileRow ?? null;
    if ((headers.get("accept") ?? "").includes("vnd.pgrst.object")) {
      return row ? json(200, row) : json(406, { code: "PGRST116", message: "no rows" });
    }
    return json(200, row ? [row] : []);
  }
  return json(200, {});
};

const { createSupabaseBackend } = await import("../../src/backend/supabaseAdapter.ts");
const be: any = createSupabaseBackend("https://synthetic-project.supabase.co", "synthetic-anon-placeholder");
const sess = { access_token: "synthetic-token", refresh_token: "synthetic-refresh", token_type: "bearer", expires_in: 3600, expires_at: 9999999999 };
const reqsTo = (frag: string) => requests.filter(r => r.url.includes(frag));
const reset = () => { requests.length = 0; };

test("sign-up request carries display_name in metadata and never a role", async () => {
  reset(); stub = { signupUser: { id: "u1", identities: [{}] } };
  await be.signUp("s@synthetic.test", "synthetic-pass-1", "Synthetic");
  const su = reqsTo("/auth/v1/signup")[0];
  assert.deepEqual(su.body?.data, { display_name: "Synthetic" });
  assert.ok(!JSON.stringify(su.body).includes("role"), "role must not be sent");
});
test("sign-up makes no browser write to profiles", async () => {
  reset(); stub = { signupUser: { id: "u1", identities: [{}] } };
  await be.signUp("s@synthetic.test", "synthetic-pass-1", "Synthetic");
  assert.ok(reqsTo("/rest/v1/profiles").every(r => r.method === "GET"));
});
test("no session means needsEmailConfirmation = true", async () => {
  stub = { signupUser: { id: "u1", identities: [{}] } };
  const r = await be.signUp("s@synthetic.test", "synthetic-pass-1", "Synthetic");
  assert.equal(r.needsEmailConfirmation, true);
});
test("already-registered address fails explicitly", async () => {
  stub = { signupUser: { id: "u2", identities: [] } };
  await assert.rejects(() => be.signUp("dup@synthetic.test", "synthetic-pass-1", "x"), /already exists/);
});
test("session without a profile row fails explicitly", async () => {
  stub = { signupUser: { id: "u3", identities: [{}] }, signupSession: sess, profileRow: null };
  await assert.rejects(() => be.signUp("m@synthetic.test", "synthetic-pass-1", "x"), /profile could not be set up/);
});
test("session with a profile succeeds", async () => {
  stub = { signupUser: { id: "u1", identities: [{}] }, signupSession: sess, profileRow: { user_id: "u1" } };
  const r = await be.signUp("ok@synthetic.test", "synthetic-pass-1", "x");
  assert.equal(r.needsEmailConfirmation, false);
});
test("session tokens are persisted to sessionStorage and not to localStorage", async () => {
  sessionStore.m.clear(); localStore.m.clear();
  stub = { signupUser: { id: "u1", identities: [{}] }, signupSession: sess, profileRow: { user_id: "u1" } };
  await be.signUp("ok@synthetic.test", "synthetic-pass-1", "x");
  const sessionKeys = [...sessionStore.m.keys()].filter(k => /^sb-.*-auth-token$/.test(k));
  assert.ok(sessionKeys.length >= 1, "session token should be in sessionStorage");
  assert.equal(localStore.m.size, 0, "localStorage must hold no auth data");
});
test("Supabase sign-up errors are surfaced, not swallowed", async () => {
  stub = { signupError: { code: "unexpected_failure", msg: "Database error saving new user", message: "Database error saving new user" } };
  await assert.rejects(() => be.signUp("e@synthetic.test", "synthetic-pass-1", "x"), /Database error saving new user/);
});
test("profile update is a PATCH carrying personal fields only", async () => {
  reset(); stub = { profileRow: { id: "p1", user_id: "u1", display_name: "Synthetic", pharmd_year: 3, avatar_url: null, role: "STUDENT", created_at: "2026-01-01T00:00:00Z" } };
  await be.upsertProfile("u1", { displayName: "Synthetic", pharmdYear: 3, role: "ADMIN" } as any);
  const patch = reqsTo("/rest/v1/profiles").find(r => r.method === "PATCH");
  assert.ok(patch, "expected a PATCH");
  assert.deepEqual(Object.keys(patch!.body).sort(), ["display_name", "pharmd_year"]);
  assert.ok(!reqsTo("/rest/v1/profiles").some(r => r.method === "POST"), "no upsert/insert");
});
test("profile update is scoped to the caller's id", async () => {
  reset(); stub = { profileRow: { id: "p1", user_id: "u1", display_name: "S", pharmd_year: null, avatar_url: null, role: "STUDENT", created_at: "x" } };
  await be.upsertProfile("u1", { displayName: "S" });
  assert.ok(reqsTo("/rest/v1/profiles").some(r => r.url.includes("user_id=eq.u1")));
});
test("empty profile patch sends no PATCH", async () => {
  reset(); stub = { profileRow: { id: "p1", user_id: "u1", display_name: "S", pharmd_year: null, avatar_url: null, role: "STUDENT", created_at: "x" } };
  await be.upsertProfile("u1", {});
  assert.ok(!reqsTo("/rest/v1/profiles").some(r => r.method === "PATCH"));
});

test("content status change rejects an entity type outside the allow-list", async () => {
  reset(); stub = {};
  await assert.rejects(() => be.setContentStatus("actor-1", "x", "profile", "PUBLISHED"), /Unsupported content type/);
  assert.equal(requests.length, 0, "no request may be sent for a rejected type");
});
test("content status change targets only the allow-listed table", async () => {
  reset(); stub = {};
  await be.setContentStatus("actor-1", "exp-synthetic", "experiment", "PUBLISHED");
  const patch = requests.find(r => r.method === "PATCH");
  assert.ok(patch && patch.url.includes("/rest/v1/experiments?"), patch?.url);
});

await runAll();
