import { it, expect } from "vitest";
import fc from "fast-check";
import {
  e,
  f,
  canonical,
  applyAction,
  compile,
  evaluate,
  validateModel,
} from "../src/core/model.ts";
import { baseline, procurement } from "../src/core/scenarios.ts";
import { defaults, verify, verifyModel } from "../src/core/search.ts";
import { recheck } from "../src/backend/evidence.ts";
import { example, execute } from "../src/backend/service.ts";
const flags = fc.record({
  split: fc.boolean(),
  self: fc.boolean(),
  retry: fc.boolean(),
  security: fc.boolean(),
});
it("preserves enabled successors and all policy evaluations across insertion orders", () => {
  fc.assert(
    fc.property(flags, (extra) => {
      const m = procurement({ ...baseline, ...extra });
      verify(m, defaults, {
        visit: (s) => {
          const reversed = Object.fromEntries(Object.entries(s).reverse());
          for (const a of m.actions) {
            const allowed = evaluate(a.guard, s);
            expect(compile(a.guard)(reversed)).toBe(allowed);
            if (allowed)
              expect(canonical(applyAction(s, a))).toBe(
                canonical(applyAction(reversed, a)),
              );
          }
          for (const p of m.policies)
            expect(compile(p.rule)(s)).toBe(evaluate(p.rule, reversed));
        },
      });
    }),
    { seed: 18, numRuns: 12 },
  );
});
it("never reports closure when the state budget excludes reachable states", () => {
  fc.assert(
    fc.property(flags, fc.nat(16), (extra, n) => {
      const m = procurement({ ...baseline, ...extra }),
        all = verify(m);
      const r = verify(m, { ...defaults, states: 1 + (n % (all.states - 1)) });
      expect(r.exhaustive).toBe(false);
      expect(r.classification).not.toBe("VERIFIED_WITHIN_MODEL");
      expect(r.stranded).toBeNull();
    }),
    { seed: 19, numRuns: 32 },
  );
});
it("checks the complete evidence roundtrip on varied partial and complete searches", async () => {
  await fc.assert(
    fc.asyncProperty(
      flags,
      fc.integer({ min: 0, max: 10 }),
      async (extra, depth) => {
        const run = await execute({
          ...example,
          depth,
          options: { ...baseline, ...extra },
        });
        expect(await recheck(JSON.parse(JSON.stringify(run)))).toBe(
          run.result.classification,
        );
      },
    ),
    { seed: 20, numRuns: 16 },
  );
});
it("rejects unsafe field names, oversized input and invalid domain assignments", () => {
  const m = procurement();
  for (const field of ["__proto__", "constructor", "toString", "prototype"]) {
    expect(verifyModel({ ...m, complete: f(field) }).classification).toBe(
      "INVALID_MODEL",
    );
  }
  expect(
    verifyModel({ ...m, actions: Array(65).fill(m.actions[0]) }).classification,
  ).toBe("INVALID_MODEL");
  const domains = Object.fromEntries(
    Array.from({ length: 48 }, (_, i) => [
      "K" + i,
      Array.from({ length: 64 }, (_, j) => "z".repeat(60) + j),
    ]),
  );
  const large = {
    ...m,
    actions: [],
    domains,
    initial: Object.fromEntries(
      Object.entries(domains).map(([k, d]) => [k, d[0]]),
    ),
    complete: false,
    policies: [{ id: "Check", rule: true, version: 1 }],
  };
  expect(() => validateModel(large)).toThrow("Model too large");
  expect(
    verifyModel({ ...m, initial: { ...m.initial, amount: 999999 } })
      .classification,
  ).toBe("INVALID_MODEL");
});
it("executes simultaneous assignments from the pre-state and checks finite membership", () => {
  const a = {
    actor: "Worker",
    id: "Swap",
    guard: e("in", f("x"), 1, 2),
    set: { x: f("y"), y: f("x") },
  };
  const s = { x: 1, y: 2 };
  expect(applyAction(s, a)).toEqual({ x: 2, y: 1 });
  expect(s.x).toBe(1);
  expect(() => applyAction({ x: 3, y: 2 }, a)).toThrow();
});
