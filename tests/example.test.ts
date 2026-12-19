import { expect, it } from "vitest";
import { procurement } from "../src/core/scenarios.ts";
import { verify, replay } from "../src/core/search.ts";
it("discovers stale approval and rejects illegal replay", () => {
  const m = procurement(),
    w = verify(m).findings[0];
  expect(w.steps.map((s) => s.id)).toEqual(["Approve", "Edit", "Issue"]);
  expect(w.final).toMatchObject({
    amount: 24000,
    approved: 1,
    revision: 2,
    issued: true,
  });
  expect(() => replay(m, ["Issue"], w.id)).toThrow();
});
