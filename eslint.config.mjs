import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // La app solo lee (rol compi_lectura): la escritura y el scraping viven en scripts/.
    files: ["src/app/**", "src/components/**", "src/server/http/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/server/db-ingesta", "**/db-ingesta"], message: "Escritura en la BD: solo desde scripts/." },
            { group: ["@/server/firecrawl", "**/firecrawl"], message: "Firecrawl: solo desde scripts/ (ingesta en lote)." },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
