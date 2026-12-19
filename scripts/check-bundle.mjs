import { checkForgeUi } from "./forge-ui-smoke.mjs";
// Run the installed Forge CLI's Node webpack stage locally. Stop before
// runtime wrapper downloads, archive generation and deployment.
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import {
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import { delimiter, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";
import { promisify } from "node:util";

const executable = process.env.PATH.split(delimiter)
  .map((dir) => join(dir, "forge"))
  .find((p) => existsSync(p));
if (!executable) throw Error("Forge CLI required for the local bundle check");
const cli = createRequire(realpathSync(executable));
// This diagnostic uses CLI internals tested with @forge/cli 16.2.0 on Linux.
// Keep all intermediate output in a scratch directory owned by this process.
const scratch = mkdtempSync(join(tmpdir(), "counterpath-webpack-"));
process.env.TMPDIR = scratch;
try {
  const {
    getEntryPoints,
    getNodeBundler,
    getCompiler,
    handleWebpackCompilationResult,
  } = await import(pathToFileURL(cli.resolve("@forge/bundler")).href);
  const manifest = parse(readFileSync("manifest.yml", "utf8"));
  const handlers = manifest.modules.function.map(({ handler }) => {
    const [module, method] = handler.split(".");
    return { module, method };
  });
  const entryPoints = getEntryPoints(handlers);
  const bundler = await getNodeBundler(console, undefined, {
    readConfig: async () => manifest,
  }).getBundler();
  const configs = await bundler.getConfigs({
    appDirectory: process.cwd(),
    entryPoints,
  });
  assert(configs.length > 0 && entryPoints.length > 0);
  for (const config of configs) {
    const compiler = getCompiler(config);
    try {
      const stats = await promisify(compiler.run.bind(compiler))();
      handleWebpackCompilationResult(console, null, stats);
      for (const { name } of entryPoints) {
        const file = name + ".cjs";
        const size = statSync(join(config.output.path, file)).size;
        if (!size) throw Error("Empty backend bundle");
        console.log(
          "Forge Node webpack emitted " + file + " (" + size + " bytes)",
        );
        const bundle = cli(join(config.output.path, file));
        for (const handler of handlers.filter((h) => h.module === name)) {
          assert.equal(
            typeof bundle[handler.method],
            "function",
            "Missing export " + handler.method,
          );
        }
        if (name === "index") {
          await checkForgeUi(
            manifest.resources.find((resource) => resource.key === "workbench")
              .path,
            bundle.handler,
          );
          const input = { scenario: "procurement" };
          const result = await bundle.verifyExample(input);
          const trace = await bundle.witnessExample(input);
          const repairs = await bundle.repairExample(input);
          assert.equal(result.classification, "VIOLATION_FOUND");
          assert.equal(trace.id, result.id);
          assert.equal(repairs.id, result.id);
          assert.deepEqual(
            trace.witness.steps.map((step) => step.id),
            ["Approve", "Edit", "Issue"],
          );
          assert.ok(repairs.comparison.some((c) => c.viable && c.completion));
          console.log(
            "Local bundle check passed · procurement witness and repair reproduced",
          );
        }
      }
    } finally {
      await promisify(compiler.close.bind(compiler))();
    }
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
