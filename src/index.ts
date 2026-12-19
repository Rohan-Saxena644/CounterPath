import { tool } from "#backend/tools";
import Resolver from "@forge/resolver";
import api, { route } from "@forge/api";
import { kvs, WhereConditions } from "@forge/kvs";
import { versions, days, type VersionStore } from "#backend/versions";
import { ConsentChallenge, discover, type Reader } from "#backend/context";
import { handle } from "#backend/service";
const resolver = new Resolver();
const reader: Reader = {
  origin: "atlassian",
  issue: (key, amountField) =>
    api
      .asUser()
      .requestJira(
        route`/rest/api/3/issue/${key}?fields=${"summary,status,updated,issuetype,project,assignee,parent,issuelinks" + (amountField ? "," + amountField : "")}&expand=transitions`,
      ),
  graph: (q) => api.asUser().requestTeamworkGraph(q),
  page: (id) =>
    api
      .asUser()
      .requestConfluence(route`/wiki/api/v2/pages/${id}?body-format=storage`),
  workflows: (project) =>
    api
      .asUser()
      .requestJira(
        route`/rest/api/3/workflows/search?projectId=${project}&maxResults=5`,
      ),
};
const versionStore: VersionStore = {
  get: (key) => kvs.get(key),
  list: async (prefix, limit) =>
    (
      await kvs
        .query()
        .where("key", WhereConditions.beginsWith(prefix))
        .limit(limit)
        .getMany()
    ).results,
  create: (key, value) =>
    kvs.set(key, value, {
      keyPolicy: "FAIL_IF_EXISTS",
      ttl: { unit: "DAYS", value: days },
    }),
  delete: (key) => kvs.delete(key),
};
for (const name of [
  "versions",
  "context",
  "verify",
  "save",
  "restore",
  "delete",
]) {
  resolver.define(name, async ({ payload, context }) => {
    try {
      if (name === "versions")
        return await versions(
          payload,
          context.accountId,
          versionStore,
          (input) => discover(input, context.cloudId ?? "", reader),
        );
      return await handle(name, payload, context.accountId, kvs, (input) =>
        discover(input, context.cloudId ?? "", reader),
      );
    } catch (error) {
      if (error instanceof ConsentChallenge) throw error.original;
      throw Error(
        "Request unavailable. Check access, refresh sources and confirm the model.",
      );
    }
  });
}
export const handler = resolver.getDefinitions();
export const verifyExample = (payload: unknown) => tool("verify", payload);
export const witnessExample = (payload: unknown) => tool("witness", payload);
export const repairExample = (payload: unknown) => tool("repair", payload);
