// Shared database connection for maintenance scripts (migrations, type generation).
// Reads the root .env without printing any secret.
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import postgres from "postgres";

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export function loadRootEnv() {
  const file = resolve(repoRoot, ".env");
  if (!existsSync(file)) return;
  const parsed = parseEnv(readFileSync(file, "utf8"));
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function connectionString() {
  loadRootEnv();
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const password = process.env.SUPABASE_DB_PASSWORD;
  if (!url || !password) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_DB_PASSWORD (or SUPABASE_DB_URL) in .env",
    );
  }
  const ref = new URL(url).hostname.split(".")[0];
  return `postgres://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`;
}

export function connect({ onnotice = () => {} } = {}) {
  return postgres(connectionString(), {
    ssl: "require",
    max: 1,
    onnotice,
    connection: { application_name: "reffo-scripts" },
  });
}
