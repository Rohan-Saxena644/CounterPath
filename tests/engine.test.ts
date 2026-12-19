import { it, expect } from "vitest";
import fc from "fast-check";
import {
  canonical,
  compile,
  e,
  evaluate,
  f,
  validateModel,
  type Expr,
  type State,
} from "../src/core/model.ts";
import { dependencies } from "../src/core/dependencies.ts";
import { verify, verifyModel, defaults, replay } from "../src/core/search.ts";
import { baseline, procurement, onboarding } from "../src/core/scenarios.ts";
import { reference } from "../benchmarks/reference.ts";
const params = { seed: 171226, numRuns: 150 };
it("agrees with full-path reference on cyclic finite models", () => {
  fc.assert(
    fc.property(
      fc.array(
        fc.tuple(
          fc.integer({ min: 0, max: 3 }),
          fc.integer({ min: 0, max: 3 }),
          fc.boolean(),
        ),
        { maxLength: 10 },
      ),
      (rules) => {
        const fields = ["w", "x", "y", "z"];
        const m = procurement();
        m.domains = Object.fromEntries(fields.map((k) => [k, [true, false]]));
        m.initial = Object.fromEntries(fields.map((k) => [k, false]));
        m.actions = rules.map(([a, b, v], i) => ({
          id: "A" + i,
          actor: "Finance",
          guard: e("==", f(fields[a]), v),
          set: { [fields[b]]: !v },
        }));
        m.policies = [
          { id: "Allowed", version: 1, rule: e("implies", f("x"), f("y")) },
        ];
        m.complete = f("w");
        const ref = reference(m),
          seen = new Set<string>();
        const r = verify(m, defaults, {
          visit: (s) => {
            seen.add(canonical(s));
            for (const k of fields) expect(m.domains[k]).toContain(s[k]);
          },
        });
        expect(r).toEqual(verify(m));
        expect(seen).toEqual(ref.states);
        expect(new Set(r.findings.map((p) => p.id))).toEqual(ref.violations);
        expect(!!r.deadlock).toBe(ref.deadlock);
        expect(!!r.completion).toBe(ref.completion);
        for (const w of r.findings)
          expect(
            replay(
              m,
              w.steps.map((a) => a.id),
              w.id,
            ).final,
          ).toEqual(w.final);
      },
    ),
    params,
  );
});
it("preserves exact identity independently of insertion order", () => {
  fc.assert(
    fc.property(fc.integer(), fc.string(), (n, x) => {
      const s: State = { a: n, b: x };
      expect(canonical(s)).toBe(canonical({ b: x, a: n }));
      expect(canonical(s)).not.toBe(canonical({ ...s, a: n + 1 }));
    }),
    params,
  );
});
it("handles bounds, timeouts, missing behavior, terminal and initial states", () => {
  const m = procurement();
  for (const b of [{ states: 1 }, { depth: 1 }, { transitions: 1 }]) {
    const r = verify(m, { ...defaults, ...b });
    expect(r.classification).toBe("NO_VIOLATION_UP_TO_BOUND");
    expect(r.deadlocks).toBe(0);
  }
  expect(verify(m, defaults, { expired: () => true }).exhaustive).toBe(false);
  m.unknown = ["Unsupported validator"];
  expect(verify(m, { ...defaults, depth: 0 }).classification).toBe(
    "INCONCLUSIVE",
  );
  m.actions = [];
  m.complete = true;
  m.policies[0].rule = false;
  const r = verify(m);
  expect(r.findings[0].steps).toEqual([]);
  expect(r.deadlocks).toBe(0);
  expect(r.completion).toBeNull();
});
it("rejects malformed models and out-of-domain effects", () => {
  const m = procurement();
  let deep: Expr = true;
  for (let i = 0; i < 14; i++) deep = e("not", deep);
  for (const rule of [
    deep,
    e("not", 1),
    f("missing"),
    e("==", f("approved"), 9),
    { op: "eval", args: [true] },
    null,
  ]) {
    expect(verifyModel({ ...m, complete: rule }).classification).toBe(
      "INVALID_MODEL",
    );
  }
  m.actions[0].set.approved = 42;
  expect(() => validateModel(m)).toThrow();
});
it("separates cycles, deadlocks and completions", () => {
  expect(dependencies(["a", "b"], [["a", "b"]]).order).toEqual(["a", "b"]);
  expect(
    dependencies(
      ["a", "b"],
      [
        ["a", "b"],
        ["b", "a"],
      ],
    ).cycles,
  ).toHaveLength(1);
  const r = verify(onboarding());
  expect(r.deadlocks).toBe(1);
  expect(r.deadlock!.steps.map((x) => x.id)).toEqual(["Identify", "Authorize"]);
  expect(r.completion).toBeNull();
});
it("interprets predicates consistently and models split read/edit/commit", () => {
  const m = procurement({
    ...baseline,
    split: true,
    self: true,
    retry: true,
    security: true,
  });
  const r = verify(m);
  expect(r.findings).toHaveLength(5);
  expect(
    r.findings.find((p) => p.id === "CurrentApproval")!.steps.map((s) => s.id),
  ).toEqual(["Approve", "Read", "Edit", "Issue"]);
  for (const x of [
    e("in", f("revision"), 1, 2),
    e("or", false, true),
    ...m.policies.map((p) => p.rule),
  ])
    expect(compile(x)(m.initial)).toBe(evaluate(x, m.initial));
  expect(verify(m, { ...defaults, findings: 1 }).omitted).toBe(4);
});
it("finds a longer safe prefix behind an earlier unsafe merge and respects depth", () => {
  const m = procurement();
  m.domains = { stage: [0, 1, 2, 3, 4] };
  m.initial = { stage: 0 };
  m.actions = [
    [0, 1],
    [1, 4],
    [0, 2],
    [2, 3],
    [3, 4],
  ].map(([from, to], i) => ({
    id: "Go" + i,
    actor: "Finance",
    guard: e("==", f("stage"), from),
    set: { stage: to },
  }));
  m.policies = [{ id: "AvoidOne", version: 1, rule: e("!=", f("stage"), 1) }];
  m.complete = e("==", f("stage"), 4);
  expect(verify(m).completion?.steps.map((a) => a.id)).toEqual([
    "Go2",
    "Go3",
    "Go4",
  ]);
  const r = verify(m, { ...defaults, depth: 2 });
  expect(r.completion).toBeNull();
  expect(r.exhaustive).toBe(false);
});
it("checks completion separately from safety and accounts for unknowns", () => {
  const m = procurement();
  m.actions = [];
  expect(verify(m).classification).toBe("VERIFIED_WITHIN_MODEL");
  expect(verify(m).deadlocks).toBe(1);
  m.unknown.push("External wait");
  expect(verify(m).classification).toBe("INCONCLUSIVE");
});
it("distinguishes a livelocked region from a deadlock", () => {
  const m = procurement();
  m.domains = { flag: [true, false] };
  m.initial = { flag: false };
  m.actions = [true, false].map((v, i) => ({
    id: "Flip" + i,
    actor: "Finance",
    guard: e("!=", f("flag"), v),
    set: { flag: v },
  }));
  m.policies = [{ id: "Allowed", rule: true, version: 1 }];
  m.complete = false;
  const result = verify(m);
  expect(result.deadlocks).toBe(0);
  expect(result.stranded).toBe(2);
  expect(verify(m, { ...defaults, depth: 0 }).stranded).toBeNull();
});
