import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Architecture rule 1: src/core is pure business logic.
  // No framework, database or app imports, so it stays unit-testable and reusable.
  {
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["next", "next/*"], message: "src/core must not depend on Next.js." },
            {
              group: ["react", "react-dom", "react/*"],
              message: "src/core must not depend on React.",
            },
            {
              group: ["@prisma/*", "@/generated/*"],
              message: "src/core must not touch the database.",
            },
            {
              group: ["@/server/*", "@/app/*", "@/components/*", "@/lib/*", "@/hooks/*"],
              message: "src/core must not import app code.",
            },
          ],
        },
      ],
    },
  },
  // Architecture rule 2: only src/server may use the database client directly.
  // Pages and components go through tenant-scoped repositories / the DAL.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/**", "src/generated/**", "src/core/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/server/db",
                "@/generated/prisma",
                "@/generated/prisma/*",
                "@prisma/client",
                "@prisma/adapter-pg",
              ],
              message:
                "Use a repository in src/server/repositories instead of the database client.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
    "coverage/**",
    "public/widget.js",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
