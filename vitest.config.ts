import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Server modules guard with `import "server-only"`; tests run them directly.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // The first database connection can take several seconds on a busy laptop.
    testTimeout: 20_000,
    // Tests never call a real AI service, whatever .env says.
    env: { AI_PROVIDER: "none" },
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      // The roadmap requires >= 90% on the business engine.
      include: [
        "src/core/pricing/**",
        "src/core/delivery/**",
        "src/core/districts/**",
        "src/core/money/**",
      ],
      exclude: ["**/*.test.ts"],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
