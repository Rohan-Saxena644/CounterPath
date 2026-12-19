import { it, expect } from "vitest";
import {
  supportedNode,
  preparation,
  sdk,
} from "../scripts/forge-environment.ts";
import {
  checkTransport,
  checkOutput,
} from "../static/counterpath-ui/target.ts";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

it("checks the CLI runtime floor independently of the local engine", () => {
  for (const node of ["24.22.1", "24.23.0", "22.23.4", "22.24.0"])
    expect(supportedNode(node)).toBe(true);
  for (const node of ["22.23.3", "24.22.0", "24.22.1-rc", "26.13.1"])
    expect(supportedNode(node)).toBe(false);
});

it("plans only missing tooling and local builds before login", () => {
  expect(preparation({}, false)).toEqual([
    ["install", "--save-exact", ...sdk],
    ["install", "-g", "@forge/cli"],
    ["run", "build:forge"],
    ["run", "verify:local"],
  ]);
  expect(
    preparation(Object.fromEntries(sdk.map((id) => [id, "1.0.0"])), true),
  ).toEqual([["install"], ["run", "build:forge"], ["run", "verify:local"]]);
});

it("keeps the standalone workbench out of the manifest resource directory", () => {
  const { modules, resources } = parse(readFileSync("manifest.yml", "utf8"));
  const page = modules["jira:globalPage"][0];
  expect(
    resources.find((r: { key: string }) => r.key === page.resource).path,
  ).toBe("static/counterpath-ui/dist");
  checkOutput("/repo/ui", "preview", false);
  checkOutput("/repo/ui", "dist", true);
  expect(() => checkOutput("/repo/ui", "./dist", false)).toThrow();
  expect(() => checkOutput("/repo/ui", "preview", true)).toThrow();
  const bridge = "/repo/node_modules/@forge/bridge/out/index.js",
    local = "/repo/static/counterpath-ui/src/local.ts",
    hosted = "/repo/static/counterpath-ui/src/forge.ts";
  checkTransport([hosted, bridge], true);
  checkTransport([local], false);
  for (const ids of [
    [local],
    [hosted],
    [hosted, bridge, local],
    [hosted, bridge, "/repo/fixtures/procurement/context.ts"],
  ])
    expect(() => checkTransport(ids, true)).toThrow();
  expect(() => checkTransport([bridge, local], false)).toThrow();
});

it("uses distinct Forge module keys and connects every action to its intended handler", () => {
  const { modules } = parse(readFileSync("manifest.yml", "utf8")) as {
    modules: Record<
      string,
      Array<{
        key: string;
        handler: string;
        function: string;
        resolver: { function: string };
      }>
    >;
  };
  const keys = Object.values(modules)
    .flat()
    .map((m) => m.key);
  expect(keys.filter((key, i) => keys.indexOf(key) !== i)).toEqual([]);
  const handlers = new Map(modules.function.map((f) => [f.key, f.handler]));
  expect(handlers.get(modules["jira:globalPage"][0].resolver.function)).toBe(
    "index.handler",
  );
  const targets = Object.fromEntries(
    modules.action.map((a) => [a.key, handlers.get(a.function)]),
  );
  expect(targets).toEqual({
    "verify-workflow": "index.verifyExample",
    "get-counterexample": "index.witnessExample",
    "evaluate-repair": "index.repairExample",
  });
});

it("provides the required Rovo discovery metadata for Counterpath MCP", () => {
  const { app, modules } = parse(readFileSync("manifest.yml", "utf8"));
  expect(modules["rovo:mcp"]).toHaveLength(1);
  expect(app.rovo).toBeDefined();
  const { tag, description, keywords } = app.rovo;
  for (const [value, max] of [
    [tag, 8],
    [description, 100],
  ] as const) {
    expect(typeof value).toBe("string");
    expect(value.trim().length).toBeGreaterThan(0);
    expect(value.length).toBeLessThanOrEqual(max);
  }
  expect(Array.isArray(keywords)).toBe(true);
  expect(keywords.length).toBeGreaterThan(0);
  for (const keyword of keywords) expect(keyword).toMatch(/\S/);
  expect(keywords.join("").length).toBeLessThanOrEqual(50);
});
