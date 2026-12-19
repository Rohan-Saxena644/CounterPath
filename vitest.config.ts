import { defineConfig } from "vitest/config";
import { resolve } from "node:path";
export default defineConfig({
  resolve: {
    alias: { "@transport": resolve("static/counterpath-ui/src/local.ts") },
  },
});
