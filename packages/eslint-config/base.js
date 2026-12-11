import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

/** Shared rules for every TypeScript package of the monorepo. */
export const baseRules = {
  "@typescript-eslint/no-unused-vars": [
    "error",
    { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
  ],
  "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
  "@typescript-eslint/no-explicit-any": "error",
  "no-console": ["warn", { allow: ["warn", "error", "info"] }],
  eqeqeq: ["error", "always"],
};

export default defineConfig([
  globalIgnores(["dist/**", "coverage/**", "src/generated/**"]),
  ...tseslint.configs.recommended,
  { rules: baseRules },
]);
