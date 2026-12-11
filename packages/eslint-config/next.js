import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { baseRules } from "./base.js";

/**
 * Next.js applications. Frontend apps additionally forbid importing
 * server-only packages (`@reffo/database`, `@reffo/auth/server` is allowed
 * only in server files, enforced by the `server-only` marker at runtime/build).
 */
export function nextConfig({ frontend = true } = {}) {
  return defineConfig([
    ...nextVitals,
    ...nextTs,
    globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
    { rules: baseRules },
    frontend
      ? {
          rules: {
            "no-restricted-imports": [
              "error",
              {
                paths: [
                  {
                    name: "@reffo/database",
                    message: "Frontends must go through the REST API (@reffo/api-client).",
                  },
                ],
                patterns: [
                  {
                    group: ["@reffo/database/*", "@reffo/api/*"],
                    message: "Frontends must go through the REST API (@reffo/api-client).",
                  },
                ],
              },
            ],
          },
        }
      : {},
  ]);
}

export default nextConfig();
