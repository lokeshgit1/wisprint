import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    ".agents/**",
    ".claude/**",
    ".hallmark/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
  ]),
  {
    rules: {
      "no-console": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
    },
  },
  {
    files: ["src/lib/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "@/server/*",
            "@/client/*",
            "@/app/*",
            "@/components/*",
            "@clerk/*",
            "@supabase/*",
          ],
        },
      ],
    },
  },
  {
    files: ["src/client/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["@/server/*", "@/app/*", "@/components/*"],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.type='MemberExpression'][callee.property.name='from']:not([callee.object.name='Array']):not([callee.object.name='Buffer']):not([callee.object.name='Set']):not([callee.object.name='Map'])",
          message:
            "Direct Supabase .from() queries are forbidden in client code (08-realtime-and-notifications.md §4.1).",
        },
      ],
    },
  },
  {
    files: ["src/app/(public)/**/*.{ts,tsx}", "src/components/customer/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "@clerk/*",
            "@tanstack/react-query",
            "@/client/supabaseBrowser",
            "@/server/infra/*",
            "@/server/repos/*",
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/app/(auth)/**/*.{ts,tsx}",
      "src/app/(dashboard)/**/*.{ts,tsx}",
      "src/app/(admin)/**/*.{ts,tsx}",
      "src/components/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["@/server/infra/*", "@/server/repos/*"],
        },
      ],
    },
  },
  {
    files: ["src/app/api/**/*.{ts,tsx}", "src/server/actions/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "@/server/repos/*",
            "@/server/infra/supabaseAdmin",
            "@/server/infra/storage",
            "@/server/infra/env",
            "@/server/infra/crypto",
            "@/server/infra/dbErrors",
          ],
        },
      ],
    },
  },
  {
    files: ["src/server/infra/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "@/server/services/*",
            "@/server/repos/*",
            "@/server/actions/*",
            "@/app/*",
            "@/components/*",
            "@/client/*",
          ],
        },
      ],
    },
  },
  {
    files: ["src/server/infra/logger.ts", "scripts/**/*.{js,mjs,ts}"],
    rules: {
      "no-console": "off",
    },
  },
  {
    files: ["**/*.test.ts", "**/*.test.tsx", "tests/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
]);

export default eslintConfig;
