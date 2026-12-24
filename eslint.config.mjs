import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  globalIgnores(["**/.next/**", "**/next-env.d.ts", "**/dist/**", "playwright-report/**", "test-results/**"]),
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    settings: { next: { rootDir: "apps/web" } },
    rules: {
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      eqeqeq: "error",
    },
  },
]);
