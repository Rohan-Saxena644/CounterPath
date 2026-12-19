import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { sdk, supportedNode } from "./forge-environment.ts";
import { parse } from "yaml";
const resolve = createRequire(import.meta.url).resolve;
const manifest = parse(readFileSync("manifest.yml", "utf8"));
const packages = JSON.parse(readFileSync("package.json", "utf8"));

const issues: string[] = [];
function check(ok: boolean, message: string) {
  if (!ok) issues.push(message);
  console.log((ok ? "PASS  " : "BLOCK ") + message);
}
// See the CLI prerequisites linked in docs/ATLASSIAN_INTEGRATION.md.
const supported = supportedNode(process.versions.node);
check(
  supported,
  "Node " +
    process.version +
    " · Forge CLI needs 24.22.1+ on 24.x or 22.23.4+ on 22.x",
);
for (const dep of sdk) {
  let installed = false;
  try {
    installed = !!resolve(dep) && !!packages.dependencies[dep];
  } catch {}
  check(installed, dep + " installed and declared");
}
const cli =
  spawnSync("forge", ["--version"], { stdio: "ignore", timeout: 15000 })
    .status === 0;
check(cli, "Forge CLI executable");
if (cli && supported) {
  const auth = spawnSync("forge", ["whoami"], {
    stdio: "ignore",
    timeout: 20000,
  });
  check(auth.status === 0, "Forge login check");
} else console.log("SKIP  Forge login check");
check(
  typeof manifest.app?.id === "string" &&
    manifest.app.id.startsWith("ari:cloud:ecosystem::app/"),
  "Registered app ID in manifest.yml",
);
if (!supported || !cli || issues.some((i) => i.startsWith("@forge/"))) {
  console.log("Review npm run forge:setup in your network-enabled terminal.");
} else if (issues.includes("Forge login check")) {
  console.log(
    "Authenticate privately with forge login, then check forge whoami.",
  );
} else if (issues.includes("Registered app ID in manifest.yml")) {
  console.log(
    "Check your developer console for an existing Counterpath app. Register once only with owner approval.",
  );
}
if (issues.length) {
  console.error(
    "Resolve the blocked items in docs/ATLASSIAN_INTEGRATION.md. No registration or deployment attempted.",
  );
  process.exitCode = 1;
} else
  console.log(
    "Prerequisites found. Run npm run verify:forge before any approved deployment.",
  );
