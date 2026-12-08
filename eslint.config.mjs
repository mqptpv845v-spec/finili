import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import finaliRules from "./eslint-rules/no-raw-double-dash.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Finali typography: visible "--" must go through <Dash /> so the pair
  // never breaks across two lines. See docs/DESIGN_SYSTEM.md.
  {
    plugins: { finali: finaliRules },
    rules: { "finali/no-raw-double-dash": "error" },
  },
  // The helper itself is the one place a bare pair is correct.
  {
    files: ["src/components/Dash.tsx"],
    rules: { "finali/no-raw-double-dash": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".tmp/**",
  ]),
]);

export default eslintConfig;
