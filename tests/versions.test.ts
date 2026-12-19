import { it, expect, vi } from "vitest";
import {
  versions,
  days,
  limit,
  type VersionStore,
  type VersionInfo,
} from "../src/backend/versions.ts";
import {
  execute,
  example,
  type Run,
  type Request,
} from "../src/backend/service.ts";
import { sampleContext } from "../fixtures/procurement/context.ts";
import { binding } from "../src/backend/context.ts";

function setup() {
  const values = new Map<string, unknown>();
  const store: VersionStore = {
    get: async (key) => structuredClone(values.get(key)),
    list: async (prefix, max) =>
      Array.from(values.entries())
        .filter(([k]) => k.startsWith(prefix))
        .map(([key, value]) => ({ key, value }))
        .slice(0, max),
    create: vi.fn(async (key, value) => {
      if (values.has(key)) throw Error("Conflict");
      values.set(key, structuredClone(value));
    }),
    delete: async (key) => values.delete(key),
  };
  const reader = vi.fn(async () => sampleContext("review"));
  const now = 1712260000000;
  const call = (payload: unknown, user = "alice", elapsed = 0) =>
    versions(payload, user, store, reader, now + elapsed);
  const save = (run: Run, user?: string, elapsed?: number) =>
    call(
      { op: "save", request: run.request, digest: run.digest },
      user,
      elapsed,
    ) as Promise<VersionInfo>;
  return { call, save, store, values, reader };
}
it("stores immutable original and repaired versions and recomputes each on open", async () => {
  const { save, call, values } = setup();
  const o = await execute(example),
    fixed = await execute({ ...example, repair: "Check approval revision" });
  const a = await save(o),
    b = await save(fixed, "alice", 100);
  expect(a.id).not.toBe(b.id);
  expect(await call({ op: "list" }, "alice", 200)).toEqual([b, a]);
  for (const [id, run] of [
    [a.id, o],
    [b.id, fixed],
  ] as const) {
    const fresh = (await call({ op: "open", id })) as Run;
    expect(fresh.result).toEqual(run.result);
    expect(fresh.id).toEqual(run.id);
  }
  expect(JSON.stringify([...values.values()])).not.toContain('"steps"');
});
it("converges on one record under duplicate concurrent saves, without refreshing retention", async () => {
  const { save, values, call } = setup();
  const run = await execute(example);
  const [a, b] = await Promise.all([save(run), save(run, "alice", 1)]);
  expect(a).toEqual(b);
  expect(values.size).toBe(1);
  expect(await save(run, "alice", 500)).toEqual(a);
  const expiry = days * 86400000 + 1;
  await expect(
    call({ op: "open", id: a.id }, "alice", expiry),
  ).rejects.toThrow();
  expect(await call({ op: "list" }, "alice", expiry)).toEqual([]);
});
it("ignores cross-account deletion and forbids spoofed identity or foreign keys", async () => {
  const { save, call, values } = setup();
  const run = await execute(example),
    a = await save(run),
    b = await save(run, "bob");
  expect(a.id).not.toEqual(b.id);
  await expect(call({ op: "open", id: a.id }, "bob")).rejects.toThrow();
  await call({ op: "delete", id: b.id }, "alice");
  expect(values.size).toBe(2);
  expect(await call({ op: "list" }, "bob")).toEqual([b]);
  await expect(
    call({ op: "list", accountId: "alice" }, "bob"),
  ).rejects.toThrow();
  await expect(call({ op: "list" }, "")).rejects.toThrow();
  await expect(call({ op: "delete", id: "../other" })).rejects.toThrow();
  await call({ op: "delete", id: a.id });
  await call({ op: "delete", id: a.id });
  expect(await call({ op: "list" })).toEqual([]);
});
it("never serves a stored context after loss of permission and allows deletion", async () => {
  const { save, call, values, reader } = setup();
  const ctx = await sampleContext("review");
  const request = { ...example, source: binding(ctx, ctx.links[0]) };
  const run = await execute(request, ctx),
    a = await save(run);
  expect(a.origin).toBe("fixture");
  expect(JSON.stringify([...values.values()])).not.toContain(ctx.policy!.title);
  expect(JSON.stringify([...values.values()])).not.toContain(ctx.title);
  expect(((await call({ op: "open", id: a.id })) as Run).digest).toBe(
    run.digest,
  );
  reader.mockRejectedValue(new Error("denied"));
  const list = await call({ op: "list" });
  expect(list).toEqual([{ id: a.id, created: a.created, origin: "fixture" }]);
  await expect(call({ op: "open", id: a.id })).rejects.toThrow();
  await expect(save(run)).rejects.toThrow();
  await call({ op: "delete", id: a.id });
  expect(values.size).toBe(0);
});
it("rejects tampered recipes, mismatched models and unacknowledged writes", async () => {
  const { save, call, values, store } = setup();
  const run = await execute(example);
  await expect(save({ ...run, digest: "0".repeat(64) })).rejects.toThrow();
  const a = await save(run);
  const e = [...values.values()][0] as { request: Request };
  e.request.depth = 0;
  await expect(call({ op: "open", id: a.id })).rejects.toThrow();
  values.clear();
  store.create = async () => {
    throw Error("KVS unavailable");
  };
  await expect(save(run)).rejects.toThrow("KVS unavailable");
});
it("does not silently discard previous versions when the library is full", async () => {
  const { save, values } = setup();
  for (let depth = 0; depth < limit; depth++)
    await save(await execute({ ...example, depth }));
  expect(await save(await execute(example))).toEqual({ full: true });
  expect(values.size).toBe(limit);
});

it("revalidates connected repair inputs, policy version and coverage on every open", async () => {
  const { save, call, reader, values } = setup();
  const ctx = {
    ...(await sampleContext("review")),
    origin: "atlassian" as const,
  };
  reader.mockResolvedValue(ctx);
  const request = {
    ...example,
    source: binding(ctx, ctx.links[0]),
    repair: "Apply all safeguards",
  };
  const run = await execute(request, ctx);
  const { id } = await save(run);
  const open = () => call({ op: "open", id });
  for (const change of [
    { updated: "new revision" },
    { amount: 12000 },
    { cloud: "different-tenant" },
    { links: [] },
    { policy: null },
    { policy: { ...ctx.policy!, version: ctx.policy!.version + 1 } },
    { warnings: ["Reduced visibility"] },
  ]) {
    reader.mockResolvedValueOnce({ ...ctx, ...change });
    await expect(open()).rejects.toThrow();
  }
  expect(values.size).toBe(1);
  const reopened = (await open()) as Run;
  expect(reopened.digest).toBe(run.digest);
  expect(reopened.result.classification).toBe("INCONCLUSIVE");
  expect(reopened.applied?.name).toBe(request.repair);
});
