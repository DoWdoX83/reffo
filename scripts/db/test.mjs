#!/usr/bin/env node
// Database security tests (RLS, isolation, invariants) against the remote database.
//
// Everything — pending migrations included — runs inside ONE transaction that is always
// rolled back: no data, user or schema change is ever persisted. Fixture users use the
// reserved ".invalid" TLD.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { connect, repoRoot } from "./connection.mjs";

const migrationsDir = resolve(repoRoot, "supabase/migrations");
const testsDir = resolve(repoRoot, "tests/db");

let passed = 0;
const notices = [];
const sql = connect({ onnotice: (notice) => notices.push(notice.message) });

try {
  const [{ exists }] =
    await sql`select to_regclass('supabase_migrations.schema_migrations') is not null as exists`;
  const applied = new Set(
    exists
      ? (await sql`select version from supabase_migrations.schema_migrations`).map((r) => r.version)
      : [],
  );

  await sql
    .begin(async (tx) => {
      for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort()) {
        if (!applied.has(file.slice(0, 14))) {
          await tx.unsafe(readFileSync(resolve(migrationsDir, file), "utf8"));
          console.info(`(pending migration loaded: ${file})`);
        }
      }
      // Optional filters (`pnpm db:test 040`): 000_helpers.sql always runs first.
      const only = process.argv.slice(2);
      const selected = (f) => f.startsWith("000_") || !only.length || only.some((o) => f.includes(o));
      for (const file of readdirSync(testsDir).filter((f) => f.endsWith(".sql") && selected(f)).sort()) {
        console.info(`\n▸ ${file}`);
        await tx.unsafe(readFileSync(resolve(testsDir, file), "utf8"));
        for (const message of notices.splice(0)) {
          if (message.startsWith("PASS ")) {
            passed += 1;
            console.info(`  ✓ ${message.slice(5)}`);
          }
        }
      }
      throw new Error("__ROLLBACK__");
    })
    .catch((error) => {
      if (error.message !== "__ROLLBACK__") throw error;
    });
  console.info(`\n${passed} assertions passed. Transaction rolled back.`);
} catch (error) {
  for (const message of notices.splice(0)) {
    if (message.startsWith("PASS ")) console.info(`  ✓ ${message.slice(5)}`);
  }
  console.error(`\n✗ ${error.message}`);
  if (error.where) console.error(`  where: ${error.where}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
