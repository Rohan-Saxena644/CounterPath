import { it, expect } from "vitest";
import { execute, example, originalRequest } from "../src/backend/service.ts";
import { recheck, report } from "../src/backend/evidence.ts";
import { sampleContext } from "../fixtures/procurement/context.ts";
import { binding } from "../src/backend/context.ts";

it("rebuilds every candidate into an independent run without changing the source", async () => {
  for (const req of [
    example,
    { ...example, scenario: "onboarding" as const },
    {
      ...example,
      options: {
        ...example.options,
        split: true,
        retry: true,
        security: true,
        self: true,
      },
    },
  ]) {
    const initial = await execute(req);
    for (const candidate of initial.repairs) {
      const run = await execute({ ...req, repair: candidate.name });
      expect(run.id).not.toBe(initial.id);
      expect(run.digest).not.toBe(initial.digest);
      expect(run.result).toEqual(candidate.result);
      expect(run.applied?.original.states).toBe(initial.result.states);
      expect(run.repairs).toHaveLength(0);
      expect(await recheck(JSON.parse(JSON.stringify(run)))).toBe(
        candidate.result.classification,
      );
      expect(report(run)).toContain(candidate.name);
      expect((await execute(originalRequest(run.request))).id).toBe(initial.id);
    }
  }
});
it("rejects unknown repairs, injected effects, inappropriate templates and altered comparisons", async () => {
  for (const repair of [
    "Missing",
    "Disable closure",
    "Require security review",
    { action: "Approve", guard: false },
  ]) {
    await expect(
      execute({ ...example, repair: repair as string }),
    ).rejects.toThrow();
  }
  const run = await execute({ ...example, repair: "Disable issuance" });
  expect(run.result.deadlocks).toBe(1);
  expect(run.result.completion).toBeNull();
  run.applied!.original.deadlocks = 42;
  await expect(recheck(run)).rejects.toThrow();
});
it("keeps partial coverage on a repaired context model", async () => {
  const ctx = await sampleContext("review");
  const req = {
    ...example,
    source: binding(ctx, ctx.links[0]),
    repair: "Apply all safeguards",
  };
  const run = await execute(req, ctx);
  expect(run.result.classification).toBe("INCONCLUSIVE");
  expect(run.result.completion).not.toBeNull();
  expect(await recheck(run)).toBe("INCONCLUSIVE");
  await expect(execute(req, { ...ctx, links: [] })).rejects.toThrow();
});
