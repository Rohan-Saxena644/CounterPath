import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { preparation, supportedNode } from "./forge-environment.ts";

function setup() {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== "--install"))
    throw Error(
      "Use npm run forge:setup to preview or append -- --install to run.",
    );
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const cli = spawnSync("forge", ["--version"], {
    stdio: "ignore",
    timeout: 15000,
  });
  if (
    cli.status !== 0 &&
    (cli.error as NodeJS.ErrnoException | undefined)?.code !== "ENOENT"
  )
    throw Error(
      "Existing Forge CLI could not start. Check forge --version in your terminal.",
    );
  const steps = preparation(pkg.dependencies, cli.status === 0);
  console.log(
    "Counterpath · prepare local Forge tooling · Node " + process.version,
  );
  for (const step of steps) console.log("  npm " + step.join(" "));
  console.log("No login, app registration, site installation or deployment.");
  const node = process.versions.node;
  if (!supportedNode(node) || !node.startsWith("24.")) {
    console.error(
      "Switch to Node 24.22.1 or later in the 24.x line with nvm install && nvm use.",
    );
    if (args.length) process.exitCode = 1;
    return;
  }
  if (!args.length) {
    console.log(
      "Review the commands, then run npm run forge:setup -- --install.",
    );
    return;
  }
  for (const step of steps) {
    const job = spawnSync("npm", step, { stdio: "inherit" });
    if (job.status !== 0)
      throw Error(
        "Stopped at npm " +
          step.join(" ") +
          ". Resolve the error before continuing.",
      );
  }
  console.log(
    "Build checks passed. Next use forge login privately, then forge whoami and npm run forge:doctor. Check app ownership before registering.",
  );
}
try {
  setup();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Setup failed");
  process.exitCode = 1;
}
