import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { checkOutput, checkTransport } from "./target.ts";

export default defineConfig(({ mode }) => {
  const hosted = mode === "forge";
  return {
    build: { outDir: hosted ? "dist" : "preview" },
    resolve: {
      alias: {
        "@transport": fileURLToPath(
          new URL(
            hosted ? "./src/forge.ts" : "./src/local.ts",
            import.meta.url,
          ),
        ),
      },
    },
    plugins: [
      {
        name: "counterpath-build-boundary",
        apply: "build",
        configResolved(config) {
          checkOutput(config.root, config.build.outDir, hosted);
        },
        generateBundle() {
          checkTransport(this.getModuleIds(), hosted);
        },
      },
    ],
  };
});
