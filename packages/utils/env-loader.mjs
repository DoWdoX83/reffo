// Loads selected variables from the monorepo root `.env` into process.env.
// Used from each app's next.config.ts so the single root .env is the source of truth,
// while every app only receives the variables it actually needs (least privilege).
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseEnv } from "node:util";

/**
 * @param {{ allow: string[], from?: string }} options
 *   allow: exact names, or prefixes ending with "*" (e.g. "NEXT_PUBLIC_*").
 *   from: directory to start searching for the monorepo root (defaults to cwd).
 */
export function loadRootEnv({ allow, from = process.cwd() }) {
  let dir = resolve(from);
  let file = null;
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(resolve(dir, "pnpm-workspace.yaml"))) {
      file = resolve(dir, ".env");
      break;
    }
    dir = dirname(dir);
  }
  // On Vercel, variables come from the project settings; no file is expected.
  if (!file || !existsSync(file)) return;

  const parsed = parseEnv(readFileSync(file, "utf8"));
  const allowed = (/** @type {string} */ key) =>
    allow.some((rule) => (rule.endsWith("*") ? key.startsWith(rule.slice(0, -1)) : key === rule));

  for (const [key, value] of Object.entries(parsed)) {
    if (allowed(key) && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}
