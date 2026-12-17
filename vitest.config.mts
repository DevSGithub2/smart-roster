import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

// The scheduler is pure TypeScript, so tests run in plain Node (no browser/DOM needed).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": fromRoot("./src"),
      // Lets tests import server modules; see the stub for why this is safe.
      "server-only": fromRoot("./test/stubs/server-only.ts"),
    },
  },
});
