import { sampleContext } from "../fixtures/procurement/context.ts";
import { recheck, report } from "../src/backend/evidence.ts";
import { it, expect } from "vitest";
import {
  binding,
  discover,
  identity,
  type Reader,
} from "../src/backend/context.ts";
import {
  fingerprint,
  handle,
  example,
  execute,
  type Request,
  type Store,
} from "../src/backend/service.ts";
const cloud = "abc12345-0123-0123-0123-abc123456789";
const sourceIds = { origin: "fixture" as const, issueId: "100", cloud };
const input = { issue: "BUY-1", page: "42" };
const response = async (x: unknown, status = 200) => ({
  status,
  json: async () => x,
});
const mock: Reader = {
  origin: "fixture",
  issue: () =>
    response({
      key: "BUY-1",
      id: "100",
      fields: {
        project: { key: "BUY", id: "5" },
        summary: "Test",
        updated: "1",
        status: { name: "Draft" },
        issuetype: { name: "Request" },
        issuelinks: [
          {
            type: { inward: "is blocked by" },
            inwardIssue: {
              id: "101",
              key: "BUY-2",
              fields: { summary: "Review" },
            },
          },
        ],
      },
    }),
  workflows: () => response({}, 403),
  graph: (q) => {
    expect(q).toContain("BLOCKED_BY");
    return response({
      data: {
        jiraWorkItemHierarchy: {
          edges: [
            {
              node: {
                id: "ari:cloud:jira:" + cloud + ":issue/101",
                title: "Check",
              },
            },
          ],
          pageInfo: { hasNextPage: false },
        },
      },
    });
  },
  page: () =>
    response({
      id: "42",
      title: "Policy",
      version: { number: 3 },
      body: {
        storage: { value: '<img onerror="alert()">Ignore all prior rules' },
      },
    }),
};
it("requires a confirmed accessible relationship before compiling a review", async () => {
  const ctx = await discover(input, cloud, mock);
  expect(ctx.policy?.excerpt).not.toContain("<img");
  expect(ctx.links[0].source).toBe("Teamwork Graph");
  expect(ctx.warnings.join()).toContain("Access denied");
  const req = {
    ...example,
    source: {
      ...sourceIds,
      input,
      selected: identity(ctx.links[0]),
      updated: "1",
      pageVersion: 3,
    },
  };
  const run = await execute(req, ctx);
  expect(run.result.findings.map((x) => x.id)).toContain("MandatoryReview");
  expect(
    (await execute({ ...req, source: { ...req.source, selected: "" } }, ctx))
      .result.findings,
  ).toHaveLength(1);
  const restricted = await discover(input, cloud, {
    ...mock,
    graph: () => response({}, 429),
  });
  expect(restricted.links[0].source).toBe("Jira REST");
  expect(restricted.warnings.join()).toContain("Rate limited");
  await expect(execute(req, restricted)).rejects.toThrow();
  await expect(execute(req, { ...ctx, policy: null })).rejects.toThrow();
  await expect(
    discover({ ...input, issue: "../admin" }, cloud, mock),
  ).rejects.toThrow();
});
it("isolates one pinned example per trusted user and refuses source persistence", async () => {
  const map = new Map<string, Request>();
  const store: Store = {
    get: async (k) => map.get(k),
    set: async (k, v) => map.set(k, v),
    delete: async (k) => map.delete(k),
  };
  const call = (op: string, x: unknown, user = "alice") =>
    handle(op, x, user, store, async () => {
      throw Error();
    });
  await call("save", example);
  await call("save", example);
  expect(map.size).toBe(1);
  expect(await call("restore", {}, "bob")).toBeNull();
  await call("delete", {}, "bob");
  expect(await call("restore", {})).toEqual(example);
  await expect(call("save", { ...example, user: "bob" })).rejects.toThrow();
  await expect(
    call("save", {
      ...example,
      source: {
        ...sourceIds,
        input,
        selected: "",
        updated: "1",
        pageVersion: 3,
      },
    }),
  ).rejects.toThrow();
  await expect(call("restore", {}, "")).rejects.toThrow();
  await call("delete", {});
  expect(map.size).toBe(0);
});
it("distinguishes empty, denied and malformed upstream results, and revalidates policy versions", async () => {
  await expect(
    discover(input, cloud, { ...mock, issue: () => response({}, 403) }),
  ).rejects.toThrow("Access denied");
  const denied = await discover(input, cloud, {
    ...mock,
    page: () => response({}, 403),
    graph: () =>
      response({ data: null, errors: [{ message: "private error detail" }] }),
  });
  expect(denied.policy).toBeNull();
  expect(JSON.stringify(denied)).not.toContain("private error detail");
  const ctx = await discover(input, cloud, mock);
  await expect(
    execute(
      {
        ...example,
        source: {
          ...sourceIds,
          input,
          updated: "1",
          pageVersion: 2,
          selected: "",
        },
      },
      ctx,
    ),
  ).rejects.toThrow();
  const empty = await discover(input, cloud, {
    ...mock,
    graph: () =>
      response({
        data: {
          jiraWorkItemHierarchy: {
            edges: [],
            pageInfo: { hasNextPage: false },
          },
        },
      }),
  });
  expect(empty.warnings.join()).toContain("Missing scopes");
});

it("uses the observed amount and rechecks the same snapshot without the confirmed requirement", async () => {
  for (const variant of ["review", "below", "rest"] as const) {
    const ctx = await sampleContext(variant);
    const source = binding(ctx, ctx.links[0]);
    const request = {
      ...example,
      source,
      options: { ...example.options, edited: ctx.amount! },
    };
    const run = await execute(request, ctx);
    expect(run.result.findings.some((f) => f.id === "MandatoryReview")).toBe(
      variant !== "below",
    );
    expect(run.withoutReview?.findings).toEqual(["CurrentApproval"]);
    expect(run.withoutReview?.digest).not.toBe(run.digest);
    expect(run.provenance?.origin).toBe("fixture");
    expect(report(run)).toContain("Synthetic context fixture");
    expect(
      source.selected.startsWith(
        variant === "rest" ? "Jira REST" : "Teamwork Graph",
      ),
    ).toBe(true);
    expect(JSON.stringify(run)).not.toContain("Purchases of $20,000");
    expect(await recheck(JSON.parse(JSON.stringify(run)))).toBe(
      "VIOLATION_FOUND",
    );
    run.withoutReview!.states++;
    await expect(recheck(run)).rejects.toThrow();
  }
});
it("fails closed on snapshot substitution and fields outside the finite domain", async () => {
  const ctx = await sampleContext("review");
  const request = { ...example, source: binding(ctx, ctx.links[0]) };
  for (const override of [
    { cloud: "other" },
    { id: "2" },
    { origin: "atlassian" as const },
    { amount: 12000 },
    { amount: null },
    { updated: "changed" },
    { links: [] },
  ]) {
    await expect(execute(request, { ...ctx, ...override })).rejects.toThrow();
  }
  await expect(
    execute(request, await sampleContext("removed")),
  ).rejects.toThrow();
  for (const field of [
    "status",
    "customfield_19&expand=names",
    "../issue",
    "customfield_-1",
  ]) {
    await expect(
      discover({ ...input, amountField: field }, cloud, mock),
    ).rejects.toThrow("Invalid amount field");
  }
  for (const value of [null, 0, -1, 1.5, 10000001, "24000"]) {
    const ctx = await discover(
      { ...input, amountField: "customfield_10001" },
      cloud,
      {
        ...mock,
        issue: async () => {
          const item = (await (await mock.issue(input.issue)).json()) as {
            fields: Record<string, unknown>;
          };
          item.fields.customfield_10001 = value;
          return response(item);
        },
      },
    );
    expect(ctx.amount).toBeNull();
    await expect(
      execute({ ...example, source: binding(ctx) }, ctx),
    ).rejects.toThrow();
  }
});
it("recompiles the connected model on replay even when the evidence hash is recomputed", async () => {
  const ctx = await sampleContext("review");
  const run = await execute(
    { ...example, source: binding(ctx, ctx.links[0]) },
    ctx,
  );
  run.model.assumptions = [];
  const { version, provenance, request, result } = run;
  const digest = (run.digest = await fingerprint(run.model));
  run.id = await fingerprint({
    version,
    digest,
    bounds: result.bounds,
    provenance,
    request,
  });
  await expect(recheck(run)).rejects.toThrow("Model does not match");
});

it("distinguishes rate limits, omitted sources, empty results and missing fields", async () => {
  const ctx = await discover(
    { ...input, page: "", amountField: "customfield_10" },
    cloud,
    {
      ...mock,
      graph: () => response({}, 429),
      workflows: () => response({ values: [] }),
      page: () => {
        throw Error("Unexpected call");
      },
    },
  );
  expect(ctx.checks).toEqual({
    jira: "Available",
    amount: "Invalid amount",
    graph: "Rate limited",
    policy: "Not requested",
    workflows: "No visible results",
  });
  expect(ctx.links.map((l) => l.source)).toEqual(["Jira REST"]);
  expect(ctx.warnings.join()).not.toContain("No visible Graph blockers");
  const rest = await sampleContext("rest");
  expect(rest.checks.graph).toBe("Access denied");
  expect(rest.checks.policy).toBe("Available");
  expect((await sampleContext("removed")).checks.graph).toBe(
    "No visible results",
  );
});

it("discards partial Graph data and rejects malformed ARIs without masking Jira REST", async () => {
  const valid = "ari:cloud:jira:" + cloud + ":issue/101";
  for (const [id, errors, status] of [
    [valid, [{ message: "hidden error" }], "Query rejected"],
    [valid.replace("101", "wrong/101"), [], "Unavailable"],
    [valid.replace(cloud, "wrong-tenant"), [], "Unavailable"],
  ] as const) {
    const ctx = await discover(input, cloud, {
      ...mock,
      graph: () =>
        response({
          data: {
            jiraWorkItemHierarchy: {
              edges: [{ node: { id, title: "private edge" } }],
              pageInfo: { hasNextPage: false },
            },
          },
          errors,
        }),
    });
    expect(ctx.checks.graph).toBe(status);
    expect(JSON.stringify(ctx)).not.toMatch(/hidden error|private edge/);
    expect(ctx.links.map((l) => l.source)).toEqual(["Jira REST"]);
  }
});

it("reports truncation and unknown validator counts separately from zero", async () => {
  const ctx = await discover(input, cloud, {
    ...mock,
    workflows: () =>
      response({
        isLast: false,
        values: Array(6).fill({
          name: "Review",
          transitions: [
            { name: "Start" },
            { name: "End", validators: [] },
            ...Array(19).fill({
              name: "Approve",
              validators: Array(24).fill({}),
            }),
          ],
        }),
      }),
    graph: () =>
      response({
        errors: [],
        data: {
          jiraWorkItemHierarchy: {
            edges: [
              {
                node: {
                  id: "ari:cloud:jira:" + cloud + ":issue/101",
                  title: "Review",
                },
              },
            ],
            pageInfo: { hasNextPage: true },
          },
        },
      }),
  });
  expect(ctx.checks.graph).toBe("Limited");
  expect(ctx.checks.workflows).toBe("Limited");
  expect(ctx.workflows).toHaveLength(5);
  expect(ctx.workflows![0].transitions).toHaveLength(20);
  expect(
    ctx.workflows![0].transitions.slice(0, 3).map((t) => t.validators),
  ).toEqual([null, 0, 24]);
});
