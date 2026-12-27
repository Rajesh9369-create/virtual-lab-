// Static SQL-text checks for the answer-key migration (0005) and the policies
// it must not weaken. Reads SQL only: no database, no network.
// Database behaviour is NOT tested here. Nothing has run on a live Supabase project.
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'supabase/migrations/';
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const strip = (s) => s.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
const all = Object.fromEntries(files.map((f) => [f, strip(readFileSync(dir + f, 'utf8'))]));
const m5 = all['0005_viva_answer_key_and_content_scope.sql'];
const m1 = all['0001_initial_schema.sql'];
const m2 = all['0002_rls_policies.sql'];
const everything = files.map((f) => all[f]).join('\n');
const statements = (s) => s.split(';').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);

const viva = m1.slice(m1.indexOf('create table viva_questions'));
const vivaCols = [...viva.slice(0, viva.indexOf(');')).matchAll(/^\s{2}(\w+)\s/gm)].map((m) => m[1]);

const checks = [
  ['migration set is exactly 0001-0006 (0006 added 2026-12-27; no other file)', () => {
    assert.ok(m5, 'missing 0005');
    const expected = [
      '0001_initial_schema.sql',
      '0002_rls_policies.sql',
      '0003_account_permissions.sql',
      '0004_faculty_assignment_privacy.sql',
      '0005_viva_answer_key_and_content_scope.sql',
      '0006_audited_admin_helpers.sql',
    ];
    assert.deepEqual(files, expected, `unexpected migration set: ${files.join(', ')}`);
  }],
  ['table-level privileges on viva_questions are revoked from anon and authenticated', () => {
    assert.match(m5, /revoke all on viva_questions from anon, authenticated;/);
  }],
  ['the only grant to anon or authenticated on viva_questions is a column list', () => {
    const grants = statements(m5).filter((s) => /^grant /i.test(s) && /viva_questions/.test(s));
    assert.equal(grants.length, 1, `expected one grant, found ${grants.length}`);
    assert.match(grants[0], /^grant select \(/i);
    assert.match(grants[0], /to anon, authenticated$/i);
  }],
  ['the granted columns are every viva_questions column except correct_answer', () => {
    assert.ok(vivaCols.length >= 14, `parsed only ${vivaCols.length} columns`);
    const granted = m5.match(/grant select \(([\s\S]*?)\) on viva_questions/)[1]
      .split(',').map((c) => c.trim()).filter(Boolean);
    assert.ok(!granted.includes('correct_answer'), 'correct_answer must not be granted');
    assert.deepEqual(granted, vivaCols.filter((c) => c !== 'correct_answer'));
  }],
  ['no statement in any migration grants correct_answer to anon or authenticated', () => {
    for (const s of statements(everything)) {
      if (/correct_answer/.test(s) && /\bgrant\b/i.test(s)) {
        assert.doesNotMatch(s, /\bto\b.*\b(anon|authenticated|public)\b/i, `unsafe grant: ${s.slice(0, 120)}`);
      }
    }
  }],
  ['no migration grants table-level select on viva_questions to anon, authenticated or public', () => {
    for (const s of statements(everything)) {
      if (/^grant\b/i.test(s) && /on viva_questions\b/i.test(s)) {
        assert.match(s, /^grant select \(/i, `table-level grant: ${s.slice(0, 120)}`);
      }
    }
  }],
  ['no policy refers to correct_answer', () => {
    for (const s of statements(everything)) {
      if (/^create policy/i.test(s)) assert.doesNotMatch(s, /correct_answer/, s.slice(0, 120));
    }
  }],
  ['the answer-key function is security definer, checks is_faculty(), and is refused to anon and public', () => {
    const fn = m5.slice(m5.indexOf('create or replace function viva_answer_key'), m5.indexOf('$$;', m5.indexOf('create or replace function viva_answer_key') + 10));
    assert.match(fn, /security definer/);
    assert.match(fn, /if not is_faculty\(\) then/);
    assert.match(m5, /revoke all on function viva_answer_key\(text\) from public, anon;/);
    assert.match(m5, /grant execute on function viva_answer_key\(text\) to authenticated;/);
  }],
  ['the answer-key function reads correct_answer only for the requested experiment', () => {
    assert.match(m5, /where v\.experiment_id = p_experiment_id/);
  }],
  ['0005 does not weaken security: no RLS disabled, no permissive true, no public grant', () => {
    assert.doesNotMatch(m5, /disable row level security/i);
    assert.doesNotMatch(m5, /using \(true\)/i);
    assert.doesNotMatch(m5, /\bto public\b/i);
    assert.doesNotMatch(m5, /alter policy/i);
  }],
  ['0005 drops only the content_versions policy', () => {
    const drops = [...m5.matchAll(/drop policy if exists (\w+)/g)].map((m) => m[1]);
    assert.deepEqual(drops, ['content_versions_read_own']);
  }],
  ['content_versions read is administrator-only after 0005', () => {
    assert.match(m5, /create policy content_versions_read_admin on content_versions\s+for select using \(is_admin\(\)\);/);
    assert.doesNotMatch(m5.slice(m5.indexOf('content_versions_read_admin')), /is_faculty/);
  }],
  ['audit_logs faculty read: created in 0002, dropped in 0004, never recreated later', () => {
    const creates = files.filter((f) => /create policy audit_read_faculty on audit_logs/.test(all[f]));
    assert.deepEqual(creates, ['0002_rls_policies.sql']);
    assert.match(all['0004_faculty_assignment_privacy.sql'], /drop policy if exists audit_read_faculty on audit_logs;/);
    assert.doesNotMatch(m5, /audit_logs/);
  }],
  ['the published-content viva row policy from 0002 is still present and unchanged', () => {
    assert.match(m2, /create policy content_read_published_viva on viva_questions\s+for select using \(content_status = 'PUBLISHED' or is_admin\(\)\);/);
    assert.ok(!/drop policy[^;]*content_read_published_viva/.test(everything));
  }],
];

let failed = 0;
for (const [name, fn] of checks) {
  try { fn(); console.log(`PASS  ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split('\n')[0]}`); }
}
console.log(`${checks.length - failed}/${checks.length} passed`);
if (failed) process.exit(1);
