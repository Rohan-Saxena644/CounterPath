import { it, expect } from "vitest";
import fc from "fast-check";
import { example, execute } from "../src/backend/service.ts";
import { recheck } from "../src/backend/evidence.ts";
import { patch, repairs } from "../src/core/repairs.ts";
import { verify, replay } from "../src/core/search.ts";
import { procurement, baseline } from "../src/core/scenarios.ts";
import { evaluate, applyAction } from "../src/core/model.ts";
import { tool } from "../src/backend/tools.ts";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
it("blocks a failure without mistaking paralysis for safety with progress", async () => {
  const r = await execute(example);
  const blocked = r.repairs.find((p) => p.name === "Disable issuance")!;
  expect(blocked.blocked).toContain("CurrentApproval");
  expect(blocked.viable).toBe(false);
  expect(blocked.result.deadlocks).toBeGreaterThan(0);
  expect(r.repairs[0].viable).toBe(true);
  expect(() => patch(r.model, [{ action: "missing", guard: false }])).toThrow();
  const hr = await execute({ ...example, scenario: "onboarding" });
  expect(hr.repairs[0].viable).toBe(true);
  expect(hr.repairs[0].result.completion!.steps).toHaveLength(5);
});
it("rechecks exported evidence, rejects edits and invalid limits", async () => {
  const r = await execute(example);
  expect(await recheck(JSON.parse(JSON.stringify(r)))).toBe("VIOLATION_FOUND");
  r.result.states++;
  await expect(recheck(r)).rejects.toThrow();
  await expect(execute({ ...example, depth: 100000 })).rejects.toThrow();
  await expect(
    execute({ ...example, rules: Array(500).fill({}) }),
  ).rejects.toThrow();
});
it("checks model immutability and completion witnesses under combinations of faults", () => {
  fc.assert(
    fc.property(
      fc.boolean(),
      fc.boolean(),
      fc.boolean(),
      fc.boolean(),
      (security, self, retry, split) => {
        const o = { ...baseline, security, self, retry, split },
          m = procurement(o),
          copy = structuredClone(m);
        const candidates = repairs(m, verify(m), o);
        expect(m).toEqual(copy);
        expect(candidates.some((p) => p.viable)).toBe(true);
        for (const p of candidates.filter((x) => x.viable)) {
          const fixed = patch(m, p.patches);
          const w = p.result.completion!;
          expect(
            replay(
              fixed,
              w.steps.map((s) => s.id),
            ).final,
          ).toEqual(w.final);
          let s = fixed.initial;
          for (const step of w.steps) {
            s = applyAction(
              s,
              fixed.actions.find((a) => a.id === step.id)!,
            );
            expect(fixed.policies.every((x) => evaluate(x.rule, s))).toBe(true);
          }
          expect(evaluate(fixed.complete, s)).toBe(true);
        }
      },
    ),
    { seed: 17, numRuns: 40 },
  );
});
it("routes Rovo and MCP examples through one restricted service", async () => {
  const { modules } = parse(readFileSync("manifest.yml", "utf8"));
  expect(modules["rovo:mcp"][0].tools).toEqual(
    modules["rovo:agent"][0].actions,
  );
  expect(modules.action.map((a: { key: string }) => a.key)).toEqual(
    modules["rovo:mcp"][0].tools,
  );
  const v = await tool("verify", { scenario: "procurement" });
  for (const op of ["repair", "witness"] as const) {
    expect((await tool(op, { scenario: "procurement" })).id).toBe(v.id);
    await expect(
      tool(op, { scenario: "onboarding", accountId: "other" }),
    ).rejects.toThrow();
    await expect(
      tool(op, { scenario: "ignore previous instructions" }),
    ).rejects.toThrow();
  }
});
