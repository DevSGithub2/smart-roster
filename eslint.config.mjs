// [CONFIG]
// What: Lint rules (Next.js + TypeScript + no 'any').
// Why:  Catches bugs and bad patterns before they ship (CLAUDE.md §9).

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Prettier owns formatting; this turns off ESLint rules that would fight it.
  prettier,
  {
    rules: {
      // CLAUDE.md §9: no `any`.
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwright's generated report and failure artefacts.
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
  ]),
]);

export default eslintConfig;
