import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // 'server-only' lanza un error fuera de React Server Components; en las pruebas es un módulo vacío.
      "server-only": fileURLToPath(new URL("./tests/vacio.ts", import.meta.url)),
    },
  },
  test: {
    // Las pruebas de componentes con user-event pasan de 5 s cuando la máquina está cargada (suite completa en paralelo).
    testTimeout: 15_000,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/**/*.test.ts"],
    environment: "node",
    setupFiles: ["tests/setup-dom.ts"],
  },
});
