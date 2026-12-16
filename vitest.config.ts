import path from "node:path";
import { defineConfig } from "vitest/config";

// The scheduler is pure TypeScript, so tests run in plain Node (no browser/DOM needed).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
});
