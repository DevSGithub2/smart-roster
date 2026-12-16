import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The scheduler is pure TypeScript, so tests run in plain Node (no browser/DOM needed).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
