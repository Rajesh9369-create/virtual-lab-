// Static regression checks for the faculty-privacy migration (0004).
// Reads the SQL only. No database, no network. Database behaviour is tested in
// supabase/tests/rls_regression.sql (section 6).
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const sql = readFileSync('supabase/migrations/0004_faculty_assignment_privacy.sql', 'utf8');
// Remove SQL comments so only executable text is checked.
const code = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');

const checks = [
  ['0004 defines the assignment table with row-level security enabled', () => {
    assert.match(code, /create table if not exists faculty_assignments/);
    assert.match(code, /alter table faculty_assignments enable row level security/);
  }],
  ['0004 does not reintroduce the faculty-wide helper in any policy', () => {
    assert.doesNotMatch(code, /is_faculty\(\)/);
  }],
  ['the access rule covers self, administrators and assigned faculty only', () => {
    const fn = code.slice(code.indexOf('create or replace function can_access_student'));
    assert.match(fn, /p_student = auth\.uid\(\)/);
    assert.match(fn, /is_admin\(\)/);
    assert.match(fn, /faculty_assignments/);
    assert.match(fn, /fp\.role = 'FACULTY'/);
    assert.doesNotMatch(fn.slice(0, fn.indexOf('$$;', 10)), /is_faculty/);
  }],
  ['the access rule is restricted from anonymous callers', () => {
    assert.match(code, /revoke all on function can_access_student\(uuid\) from public, anon;/);
  }],
  ['faculty audit-log access is removed', () => {
    assert.match(code, /drop policy if exists audit_read_faculty on audit_logs/);
  }],
  ['student-record reads use the access rule', () => {
    const reads = code.match(/for select using \(can_access_student\(user_id\)\)/g) ?? [];
    assert.equal(reads.length, 14); // 12 learning tables + profiles + credits_ledger
  }],
  ['faculty never receive student write or delete policies', () => {
    // Every write policy on a student record must be owner-scoped.
    const writes = code.match(/create policy \S+ on \S+\n\s+for (insert|update|delete)[^;]*;/g) ?? [];
    assert.equal(writes.length, 36, `expected 36 owner-scoped write policies (12 tables x insert/update/delete), found ${writes.length}`);
    for (const w of writes) {
      assert.match(w, /auth\.uid\(\)/, `write policy is not owner-scoped: ${w}`);
      assert.doesNotMatch(w, /can_access_student/, `write policy uses the read rule: ${w}`);
    }
  }],
  ['the migration is non-destructive', () => {
    assert.doesNotMatch(code, /\bdrop\s+table\b/i);
    assert.doesNotMatch(code, /\btruncate\b/i);
    assert.doesNotMatch(code, /\bdelete\s+from\s+(profiles|experiment_|credits_ledger|audit_logs)/i);
  }],
];

let passed = 0;
for (const [name, fn] of checks) {
  try { fn(); passed++; console.log(`PASS  ${name}`); }
  catch (e) { console.log(`FAIL  ${name}\n      ${e.message.split('\n')[0]}`); }
}
console.log(`\n${passed}/${checks.length} passed`);
process.exit(passed === checks.length ? 0 : 1);
