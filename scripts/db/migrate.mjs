#!/usr/bin/env node
// Applies pending SQL migrations from supabase/migrations to the remote Supabase database.
//
//   pnpm db:status            list applied / pending migrations
//   pnpm db:migrate:dry-run   run every pending migration inside ONE transaction, then ROLLBACK
//   pnpm db:migrate           apply pending migrations (one transaction per file)
//
// Safety rules
//   * Never resets, never drops the schema, never seeds.
//   * Uses the same tracking table as the Supabase CLI (supabase_migrations.schema_migrations),
//     so `supabase migration list --db-url ...` stays consistent.
//   * Refuses to run if a migration already applied has been edited locally (checksum drift
//     is detected by comparing the stored statements).
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { connect, repoRoot } from "./connection.mjs";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const statusOnly = args.has("--status");

const dir = resolve(repoRoot, "supabase/migrations");
const files = readdirSync(dir)
  .filter((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f))
  .sort();

const sql = connect();

try {
  const [{ exists }] =
    await sql`select to_regclass('supabase_migrations.schema_migrations') is not null as exists`;
  const applied = new Map(
    exists
      ? (await sql`select version, name, statements from supabase_migrations.schema_migrations`).map(
          (r) => [r.version, r],
        )
      : [],
  );

  const pending = [];
  for (const file of files) {
    const version = file.slice(0, 14);
    const content = readFileSync(resolve(dir, file), "utf8");
    const row = applied.get(version);
    if (!row) {
      pending.push({ file, version, name: file.slice(15, -4), content });
    } else if (row.statements?.[0] && row.statements[0] !== content) {
      throw new Error(
        `Migration ${file} was modified after being applied. Create a new migration instead.`,
      );
    }
  }

  console.info(`Applied: ${applied.size} — Pending: ${pending.length}`);
  for (const m of pending) console.info(`  • ${m.file}`);
  if (statusOnly || pending.length === 0) process.exit(0);

  if (dryRun) {
    await sql
      .begin(async (tx) => {
        for (const m of pending) {
          process.stdout.write(`dry-run ${m.file} … `);
          await tx.unsafe(m.content);
          console.info("ok");
        }
        throw new Error("__ROLLBACK__");
      })
      .catch((error) => {
        if (error.message !== "__ROLLBACK__") throw error;
      });
    console.info("Dry run succeeded. Everything was rolled back.");
  } else {
    await sql`create schema if not exists supabase_migrations`;
    await sql`
      create table if not exists supabase_migrations.schema_migrations (
        version text primary key,
        statements text[],
        name text
      )`;
    for (const m of pending) {
      process.stdout.write(`apply ${m.file} … `);
      await sql.begin(async (tx) => {
        await tx.unsafe(m.content);
        await tx`
          insert into supabase_migrations.schema_migrations (version, name, statements)
          values (${m.version}, ${m.name}, ${[m.content]})`;
      });
      console.info("ok");
    }
    // Ask PostgREST to reload its schema cache.
    await sql`notify pgrst, 'reload schema'`;
    console.info("Migrations applied.");
  }
} catch (error) {
  console.error(`\nMigration failed: ${error.message}`);
  if (error.position) console.error(`  at character ${error.position}`);
  if (error.where) console.error(`  where: ${error.where}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
