// SQL test harness (Prompt 31, Part B). Runs against an IN-MEMORY PGlite
// database. Never connects to a remote database.
//
// Steps:
//   1. supabase/tests/stub_auth.sql   (a STUB, not real Supabase)
//   2. supabase/migrations/*.sql in filename order (0001 ... 0006 when present)
//   3. supabase/tests/rls_regression.sql, one assertion per statement
//
// Each statement runs on its own (autocommit), so one failure does not hide
// the others. Each `pg_temp.expect('<name>', ...)` is reported as PASS or FAIL.
// A failing migration statement is reported with its text and the error.
//
// Usage: npm run verify:sql   (exit 0 only if every assertion and migration passes)

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SUPA = join(ROOT, "supabase");

/**
 * Splits SQL text into single statements. Understands -- comments, '...'
 * strings (with ''), "..." identifiers, and $tag$...$tag$ dollar quoting.
 * Returns [{ sql, line }] for statements that contain code (not just comments).
 */
export function splitSql(text) {
  const out = [];
  let buf = "";
  let line = 1;
  let startLine = 1;
  let i = 0;
  const n = text.length;
  const code = () => buf.replace(/--[^\n]*/g, "").trim().length > 0;
  const push = () => {
    if (code()) out.push({ sql: buf.trim(), line: startLine });
    buf = "";
  };
  while (i < n) {
    const c = text[i];
    if (buf.trim() === "" && !/\s/.test(c)) startLine = line;
    if (c === "-" && text[i + 1] === "-") {
      const eol = text.indexOf("\n", i);
      const end = eol === -1 ? n : eol;
      buf += text.slice(i, end);
      i = end;
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < n) {
        if (text[j] === c) {
          if (text[j + 1] === c) { j += 2; continue; }
          break;
        }
        j++;
      }
      buf += text.slice(i, j + 1);
      line += (text.slice(i, j + 1).match(/\n/g) || []).length;
      i = j + 1;
      continue;
    }
    if (c === "$") {
      const m = /^\$([A-Za-z_]\w*)?\$/.exec(text.slice(i));
      if (m) {
        const tag = m[0];
        const close = text.indexOf(tag, i + tag.length);
        const end = close === -1 ? n : close + tag.length;
        buf += text.slice(i, end);
        line += (text.slice(i, end).match(/\n/g) || []).length;
        i = end;
        continue;
      }
    }
    if (c === ";") {
      push();
      i++;
      continue;
    }
    if (c === "\n") line++;
    buf += c;
    i++;
  }
  push();
  return out;
}

const firstLine = (s) => s.replace(/\s+/g, " ").slice(0, 150);

async function main() {
  const db = new PGlite({ extensions: { pgcrypto } });
  const problems = [];
  const assertions = [];
  let setupErrors = 0;

  // Runs every statement of a file inside one transaction. Each statement has
  // its own savepoint: a failure rolls back only that statement, so later
  // assertions still run. `commit` keeps the file's effects (stub, migrations);
  // `rollback` discards them (the regression file, which is synthetic).
  async function runFile(label, path, { end = "commit" } = {}) {
    const statements = splitSql(readFileSync(path, "utf8"));
    console.log(`\n-- ${label} (${statements.length} statements)`);
    await db.query("begin");
    let idx = 0;
    for (const st of statements) {
      idx++;
      const name = (/pg_temp\.expect\('([^']+)'/.exec(st.sql) || [])[1];
      const skip = /^rollback$/i.test(st.sql.trim());
      if (skip) {
        console.log(`SKIP  line ${st.line}: rollback (the harness discards the in-memory database)`);
        continue;
      }
      const sp = `h_${idx}`;
      await db.query(`savepoint ${sp}`);
      try {
        await db.query(st.sql);
        // The savepoint is kept (not released): the file's own savepoints nest inside it.
        if (name) {
          assertions.push({ name, ok: true });
          console.log(`PASS  ${name}`);
        }
      } catch (e) {
        await db.query(`rollback to savepoint ${sp}`).catch(() => {});
        const reason = String(e.message || e).slice(0, 220);
        if (name) {
          assertions.push({ name, ok: false, reason });
          console.log(`FAIL  ${name}  (${reason})`);
        } else {
          setupErrors++;
          problems.push({ label, line: st.line, sql: firstLine(st.sql), reason });
          console.log(`ERROR ${label} line ${st.line}: ${firstLine(st.sql)}\n      reason: ${reason}`);
        }
      }
    }
    await db.query(end);
  }

  await runFile("stub auth schema (STUB, not Supabase)", join(SUPA, "tests", "stub_auth.sql"));

  const migrations = readdirSync(join(SUPA, "migrations"))
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort();
  for (const f of migrations) {
    await runFile(`migration ${f}`, join(SUPA, "migrations", f));
  }

  await runFile("rls regression", join(SUPA, "tests", "rls_regression.sql"), { end: "rollback" });

  // Summary.
  const passed = assertions.filter((a) => a.ok).length;
  const failed = assertions.filter((a) => !a.ok);
  const v = assertions.filter((a) => /^V\d+ /.test(a.name));
  const vPass = v.filter((a) => a.ok).length;
  console.log(`\nassertions: ${passed}/${assertions.length} passed`);
  console.log(`0005 checks (V1-V13): ${vPass}/${v.length} passed`);
  if (problems.length) console.log(`statement errors outside assertions: ${setupErrors}`);
  const ok = failed.length === 0 && setupErrors === 0 && assertions.length > 0;
  console.log(`${ok ? "PASS" : "FAIL"}  sql suite (PGlite, in-memory, stub auth)`);
  await db.close();
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.log(`FAIL  sql harness crashed: ${String(e.message || e).slice(0, 300)}`);
  process.exit(1);
});
