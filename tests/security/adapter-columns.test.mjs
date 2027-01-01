// Static check: every column named in an explicit select string in the Supabase
// adapter exists in the migrations for that table. SQL and source text only.
// Database behaviour is NOT tested here; nothing has run on a live Supabase project.
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'supabase/migrations/';
const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  .map((f) => readFileSync(dir + f, 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')).join('\n');
const adapter = readFileSync('src/backend/supabaseAdapter.ts', 'utf8');

// table -> Set(columns), from every `create table` block (quoted or not).
const columns = new Map();
const CONSTRAINT = /^(primary|unique|check|constraint|foreign|exclude)\b/i;
for (const m of sql.matchAll(/create table(?: if not exists)?\s+"?(\w+)"?\s*\(([\s\S]*?)\n\);/g)) {
  const cols = new Set();
  for (const line of m[2].split('\n')) {
    const c = line.trim().match(/^"?(\w+)"?\s+/);
    if (c && !CONSTRAINT.test(c[1])) cols.add(c[1]);
  }
  columns.set(m[1], cols);
}
// Columns added later by alter table ... add column (none expected).
for (const m of sql.matchAll(/alter table\s+"?(\w+)"?\s+add column(?: if not exists)?\s+"?(\w+)"?/gi)) {
  columns.get(m[1])?.add(m[2]);
}

const splitCols = (s) => s.split(',').map((c) => c.trim()).filter(Boolean);
const checks = [];

// 1. Literal table name followed by an explicit select string.
const literal = /\.from\("(\w+)"\)\s*\.select\("([^"*]+)"/g;
for (const m of adapter.matchAll(literal)) {
  const [, table, list] = m;
  checks.push([`${table}.select("${list}")`, () => {
    assert.ok(columns.has(table), `table ${table} not in migrations`);
    for (const col of splitCols(list)) {
      assert.ok(columns.get(table).has(col), `${table} has no column "${col}"`);
    }
  }]);
}
// 2. Content listing: the table array is read, and each table gets the column
//    list chosen for it (per-table override, else the default). Both must exist.
const listing = adapter.match(/const tables: Array<\{[\s\S]*?\}> = \[([\s\S]*?)\];/);
const listed = listing ? [...listing[1].matchAll(/table: "(\w+)"/g)].map((m) => m[1]) : [];
const listBlock = adapter.slice(adapter.indexOf('async listContent'), adapter.indexOf('async setContentStatus'));
const defaultList = listBlock.match(/columns =\s*table === "(\w+)"\s*\?\s*"([^"]+)"\s*:\s*"([^"]+)"/);
checks.push(['listContent: every listed table has the columns chosen for it', () => {
  assert.ok(listed.length > 0, 'content table list not found');
  assert.ok(defaultList, 'per-table column choice not found in listContent');
  const [, overrideTable, overrideCols, defaultCols] = defaultList;
  for (const table of listed) {
    const cols = table === overrideTable ? overrideCols : defaultCols;
    for (const col of splitCols(cols)) {
      assert.ok(columns.get(table)?.has(col), `${table} has no column "${col}" (listContent)`);
    }
  }
}]);
// 3. Single-column selects with a non-literal column name are checked above; a `.select("*")` is not a column list.
checks.push(['at least 10 explicit select strings were checked', () => {
  assert.ok(checks.length >= 10, `only ${checks.length} checks found`);
}]);

let failed = 0;
for (const [name, fn] of checks) {
  try { fn(); console.log(`PASS  ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split('\n')[0]}`); }
}
console.log(`${checks.length - failed}/${checks.length} passed`);
if (failed) process.exit(1);
