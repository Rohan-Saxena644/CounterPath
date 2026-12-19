import { describe, it, vi, expect } from "vitest";
import { example, execute, type Run } from "../src/backend/service.ts";
import { binding, type Context } from "../src/backend/context.ts";

// Exercise the actual registration and request wiring. These test doubles do not
// validate the SDK interfaces, manifest schema, scope grants or hosted payloads.
const mocks = vi.hoisted(() => ({
  routes: new Map<string, (req: unknown) => Promise<unknown>>(),
  requestJira: vi.fn(),
  requestConfluence: vi.fn(),
  requestTeamworkGraph: vi.fn(),
  store: { query: vi.fn(), get: vi.fn(), set: vi.fn(), delete: vi.fn() },
}));
vi.mock("@forge/resolver", () => ({
  default: class {
    define(name: string, fn: (req: unknown) => Promise<unknown>) {
      mocks.routes.set(name, fn);
    }
    getDefinitions() {
      return mocks.routes;
    }
  },
}));
vi.mock("@forge/kvs", () => ({
  kvs: mocks.store,
  WhereConditions: { beginsWith: (prefix: string) => prefix },
}));
vi.mock("@forge/api", () => ({
  default: { asUser: () => mocks },
  route: String.raw,
}));
const platformEntry = "../src/index.ts";
const entry = await import(platformEntry);
const context = {
  accountId: "example-account",
  cloudId: "11111111-2222-3333-4444-555555555555",
};
const call = (name: string, payload: unknown, invocation: object = context) =>
  mocks.routes.get(name)!({ payload, context: invocation });
const reply = (data: unknown) => ({ status: 200, json: async () => data });
describe("Forge boundary with mocked SDK calls", () => {
  it("blocks missing trusted identity and extra fields before making any requests", async () => {
    mocks.requestJira.mockClear();
    await expect(
      call("context", { issue: "BUY-1", page: "" }, {}),
    ).rejects.toThrow();
    await expect(
      call("context", { issue: "BUY-1", page: "", accountId: "admin" }),
    ).rejects.toThrow();
    await expect(
      call("context", { issue: "BUY-1", page: "", amountField: "summary&foo" }),
    ).rejects.toThrow();
    expect(mocks.requestJira).not.toHaveBeenCalled();
  });
  it("reads allowed fields, rechecks the mapping and refuses revoked data", async () => {
    const input = {
      issue: "BUY-9",
      page: "57",
      amountField: "customfield_10100",
    };
    mocks.requestJira.mockImplementation(async (path: string) =>
      path.includes("/workflows/search")
        ? reply({ values: [] })
        : reply({
            key: "BUY-9",
            id: "92",
            fields: {
              summary: "test",
              project: { id: "123", key: "BUY" },
              updated: "1",
              status: { name: "Open" },
              issuetype: { name: "Task" },
              customfield_10100: 31000,
            },
          }),
    );
    mocks.requestConfluence.mockResolvedValue(
      reply({
        id: "57",
        title: "Sample policy",
        version: { number: 1 },
        body: { storage: { value: "<p>Example only</p>" } },
      }),
    );
    mocks.requestTeamworkGraph.mockResolvedValue(
      reply({
        data: {
          jiraWorkItemHierarchy: {
            pageInfo: { hasNextPage: false },
            edges: [
              {
                node: {
                  id: "ari:cloud:jira:" + context.cloudId + ":issue/93",
                  title: "Review",
                },
              },
            ],
          },
        },
      }),
    );
    const ctx = (await call("context", input)) as Context;
    expect(mocks.requestJira).toHaveBeenCalledWith(
      expect.stringContaining(
        "issuelinks,customfield_10100&expand=transitions",
      ),
    );
    expect(mocks.requestConfluence).toHaveBeenCalledWith(
      "/wiki/api/v2/pages/57?body-format=storage",
    );
    expect(mocks.requestTeamworkGraph).toHaveBeenCalledWith(
      expect.stringContaining(context.cloudId + ":issue/92"),
    );
    const request = {
      ...example,
      options: { ...example.options, edited: 31000 },
      source: binding(ctx, ctx.links[0]),
    };
    const result = (await call("verify", request)) as Run;
    expect(result.result.findings.map((w) => w.id)).toContain(
      "MandatoryReview",
    );
    expect(result.withoutReview?.findings).toEqual(["CurrentApproval"]);
    expect(mocks.requestTeamworkGraph).toHaveBeenCalledTimes(2);
    mocks.requestTeamworkGraph.mockResolvedValue({ status: 403 });
    await expect(call("verify", request)).rejects.toThrow(
      "Request unavailable",
    );
    expect(mocks.store.set).not.toHaveBeenCalled();
  });
  it("invokes all three exported example tools without requesting tenant data", async () => {
    vi.clearAllMocks();
    for (const fn of [
      entry.verifyExample,
      entry.witnessExample,
      entry.repairExample,
    ]) {
      const result = await fn({
        scenario: "procurement",
        context: { issueKey: "IGNORE-1" },
      });
      expect(result.example).toBe(true);
      expect(result.findings).toContain("CurrentApproval");
      expect(JSON.stringify(result)).not.toContain("IGNORE-1");
    }
    for (const spy of [
      mocks.requestJira,
      mocks.requestConfluence,
      mocks.requestTeamworkGraph,
      mocks.store.get,
    ])
      expect(spy).not.toHaveBeenCalled();
  });
});

it("passes owner-scoped queries and create-only expiry options to the mocked KVS adapter", async () => {
  vi.clearAllMocks();
  const chain = {
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    getMany: vi.fn().mockResolvedValue({ results: [] }),
  };
  mocks.store.query.mockReturnValue(chain);
  const run = await execute({ ...example, repair: "Check approval revision" });
  const saved = (await call("versions", {
    op: "save",
    request: run.request,
    digest: run.digest,
  })) as { id: string };
  const [key, record, options] = mocks.store.set.mock.calls[0];
  expect(options).toEqual({
    keyPolicy: "FAIL_IF_EXISTS",
    ttl: { unit: "DAYS", value: 30 },
  });
  expect(key).toBe("counterpath-v1-" + record.owner + "-" + saved.id);
  expect(chain.where).toHaveBeenCalledWith(
    "key",
    "counterpath-v1-" + record.owner + "-",
  );
  expect(chain.limit).toHaveBeenCalledWith(8);
  expect(JSON.stringify(record)).not.toContain(context.accountId);
  mocks.store.get.mockResolvedValueOnce(record);
  const reopened = (await call("versions", {
    op: "open",
    id: saved.id,
  })) as Run;
  expect(reopened.result).toEqual(run.result);
  await expect(
    call("versions", { op: "list", accountId: "other" }),
  ).rejects.toThrow();
});

it("lets the original SDK consent exception reach Forge and sanitizes ordinary import errors", async () => {
  const input = { issue: "BUY-9", page: "57" };
  const challenge = Object.assign(new Error("Authentication required"), {
    name: "NEEDS_AUTHENTICATION_ERR",
    status: 401,
  });
  mocks.requestJira.mockRejectedValueOnce(challenge);
  await expect(call("context", input)).rejects.toBe(challenge);
  mocks.requestJira.mockRejectedValueOnce(
    new Error("sensitive transport data"),
  );
  expect(await call("context", input)).toEqual({ failure: "Unavailable" });
  for (const [status, failure] of [
    [401, "Access denied"],
    [403, "Access denied"],
    [404, "Not visible"],
    [429, "Rate limited"],
    [500, "Unavailable"],
  ]) {
    const json = vi.fn();
    mocks.requestJira.mockResolvedValueOnce({ status, json });
    expect(await call("context", input)).toEqual({ failure });
    expect(json).not.toHaveBeenCalled();
  }
  mocks.requestJira.mockResolvedValueOnce(
    reply({ key: "OTHER-1", id: "42", fields: { project: { id: "7" } } }),
  );
  expect(await call("context", input)).toEqual({ failure: "Key changed" });
});

it("propagates a consent challenge on the optional page read but rejects untrusted response content", async () => {
  const input = { issue: "BUY-1", page: "77" };
  const challenge = Object.assign(new Error("Authentication required"), {
    status: 401,
  });
  const jira = reply({
    key: input.issue,
    id: "8",
    fields: {
      project: { key: "BUY", id: "1" },
      summary: "Example",
      updated: "2",
      status: { name: "Open" },
      issuetype: { name: "Request" },
    },
  });
  for (const consent of [true, false]) {
    mocks.requestJira
      .mockResolvedValueOnce(jira)
      .mockResolvedValueOnce(reply({ values: [] }));
    mocks.requestTeamworkGraph.mockResolvedValueOnce({ status: 403 });
    if (consent) {
      mocks.requestConfluence.mockRejectedValueOnce(challenge);
      await expect(call("context", input)).rejects.toBe(challenge);
    } else {
      mocks.requestConfluence.mockResolvedValueOnce(
        reply({
          name: "NEEDS_AUTHENTICATION_ERR",
          status: 401,
          message: "sensitive page data",
        }),
      );
      const ctx = (await call("context", input)) as Context;
      expect(ctx.checks.policy).toBe("Unavailable");
      expect(JSON.stringify(ctx)).not.toContain("sensitive page data");
    }
  }
});
