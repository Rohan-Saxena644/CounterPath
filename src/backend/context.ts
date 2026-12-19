import { requireThat, shape } from "#core/model";
export type Query = { issue: string; page: string; amountField?: string };
export function query(x: unknown): asserts x is Query {
  shape(x, "issue page", "amountField");
  if ("amountField" in x)
    requireThat(
      typeof x.amountField === "string" &&
        /^customfield_[1-9]\d{0,15}$/.test(x.amountField),
      "Invalid amount field",
    );
  requireThat(
    typeof x.issue === "string" &&
      /^[A-Z][A-Z0-9_]{0,24}-[1-9]\d{0,16}$/.test(x.issue) &&
      typeof x.page === "string" &&
      /^(?:[1-9]\d{0,18})?$/.test(x.page),
    "Invalid source identifier",
  );
}
type ResponseLike = { status: number; json: () => Promise<unknown> };
export type Reader = {
  origin: "fixture" | "atlassian";
  issue: (key: string, amountField?: string) => Promise<ResponseLike>;
  graph: (query: string) => Promise<ResponseLike>;
  page: (id: string) => Promise<ResponseLike>;
  workflows: (project: string) => Promise<ResponseLike>;
};
const record = (x: unknown): Record<string, unknown> => {
  requireThat(
    x && typeof x === "object" && !Array.isArray(x),
    "Unexpected source data",
  );
  return x as Record<string, unknown>;
};
const list = (x: unknown) => {
  requireThat(Array.isArray(x));
  return x.slice(0, 20).map(record);
};
const label = (x: unknown, n = 120) => {
  requireThat(typeof x === "string" && x.length > 0);
  return x.slice(0, n);
};
function numeric(x: unknown) {
  requireThat(typeof x === "string" && /^\d{1,20}$/.test(x));
  return x;
}
// Return only a fixed status to UI and evidence. Never forward upstream error bodies.
export type SourceFailure =
  | "Access denied"
  | "Not visible"
  | "Rate limited"
  | "Query rejected"
  | "Key changed"
  | "Unavailable";
export type SourceStatus =
  | SourceFailure
  | "Available"
  | "Not requested"
  | "No visible results"
  | "Invalid amount"
  | "Limited";
class SourceError extends Error {
  readonly code: SourceFailure;
  constructor(code: SourceFailure) {
    super(code);
    this.code = code;
  }
}
// Forge can prompt for a missing grant only if its original SDK exception
// reaches the platform. Only a rejected request can carry that signal.
// Neither a returned HTTP status nor a decoded API payload can create it.
export class ConsentChallenge extends Error {
  readonly original: Error;
  constructor(original: Error) {
    super("User consent required");
    this.original = original;
  }
}
export function failureCode(err: unknown): SourceFailure {
  if (err instanceof ConsentChallenge) throw err;
  return err instanceof SourceError ? err.code : "Unavailable";
}
export async function read(request: Promise<ResponseLike>) {
  let response: ResponseLike;
  try {
    response = await request;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.name === "NEEDS_AUTHENTICATION_ERR" ||
        ("status" in err && err.status === 401))
    )
      throw new ConsentChallenge(err);
    throw new SourceError("Unavailable");
  }
  if (response.status !== 200)
    throw new SourceError(
      response.status === 429
        ? "Rate limited"
        : response.status === 401 || response.status === 403
          ? "Access denied"
          : response.status === 404
            ? "Not visible"
            : "Unavailable",
    );
  return record(await response.json());
}
export function hierarchy(cloud: string, id: string) {
  requireThat(/^[\da-f-]{32,36}$/i.test(cloud));
  return (
    'query Counterpath_blockers { jiraWorkItemHierarchy(id: "ari:cloud:jira:' +
    cloud +
    ":issue/" +
    numeric(id) +
    '", kinds: [BLOCKED_BY], first: 20) { edges { node { ... on JiraWorkItem { id title } } } pageInfo { hasNextPage } } }'
  );
}
export type Link = {
  source: "Jira REST" | "Teamwork Graph";
  id: string;
  title: string;
  relation: string;
};
export async function discover(input: Query, cloud: string, reader: Reader) {
  query(input);
  const item = await read(reader.issue(input.issue, input.amountField)),
    fields = record(item.fields),
    project = record(fields.project);
  if (item.key !== input.issue) throw new SourceError("Key changed");
  const issueId = numeric(item.id);
  const warnings: string[] = [];
  const checks: Record<
    "jira" | "amount" | "graph" | "policy" | "workflows",
    SourceStatus
  > = {
    jira: "Available",
    amount: input.amountField ? "Available" : "Not requested",
    graph: "Available",
    policy: input.page ? "Available" : "Not requested",
    workflows: "Available",
  };
  const links: Link[] = [];
  const rawAmount = input.amountField ? fields[input.amountField] : null;
  const amount =
    typeof rawAmount === "number" &&
    Number.isSafeInteger(rawAmount) &&
    rawAmount >= 1 &&
    rawAmount <= 10000000
      ? rawAmount
      : null;
  if (input.amountField && amount === null) {
    checks.amount = "Invalid amount";
    warnings.push(
      "Amount field is missing, inaccessible or outside the whole-dollar domain",
    );
  }
  if (Array.isArray(fields.issuelinks) && fields.issuelinks.length > 20)
    warnings.push("Jira links limited to first 20");
  if (Array.isArray(item.transitions) && item.transitions.length > 20)
    warnings.push("Jira transitions limited to first 20");
  function add(x: unknown, relation: string) {
    const work = record(x);
    links.push({
      source: "Jira REST",
      id: numeric(work.id),
      title: label(work.key) + " · " + label(record(work.fields).summary),
      relation,
    });
  }
  if (fields.parent) add(fields.parent, "Parent");
  if (fields.issuelinks)
    for (const link of list(fields.issuelinks)) {
      const inward = !!link.inwardIssue;
      add(
        link.inwardIssue || link.outwardIssue,
        label(record(link.type)[inward ? "inward" : "outward"]),
      );
    }
  const transitions = list(item.transitions ?? []).map((t) => label(t.name));
  const optional = async <T>(
    key: "graph" | "policy" | "workflows",
    name: string,
    fn: () => Promise<T>,
  ) => {
    try {
      return await fn();
    } catch (err) {
      checks[key] = failureCode(err);
      warnings.push(name + " · " + checks[key]);
      return null;
    }
  };
  const [graph, policy, workflows] = await Promise.all([
    optional("graph", "Teamwork Graph", async () => {
      const res = await read(reader.graph(hierarchy(cloud, issueId)));
      if (res.errors && !(Array.isArray(res.errors) && res.errors.length === 0))
        throw new SourceError("Query rejected");
      const connection = record(record(res.data).jiraWorkItemHierarchy);
      const more = record(connection.pageInfo).hasNextPage;
      requireThat(typeof more === "boolean");
      if (
        more ||
        (Array.isArray(connection.edges) && connection.edges.length > 20)
      ) {
        checks.graph = "Limited";
        warnings.push("Graph limited to first 20 blockers");
      }
      return list(connection.edges).map((edge) => {
        const node = record(edge.node),
          ari = node.id,
          prefix = "ari:cloud:jira:" + cloud + ":issue/";
        requireThat(typeof ari === "string" && ari.startsWith(prefix));
        return {
          source: "Teamwork Graph" as const,
          id: numeric(ari.slice(prefix.length)),
          title: label(node.title),
          relation: "Blocked by",
        };
      });
    }),
    input.page
      ? optional("policy", "Confluence", async () => {
          const page = await read(reader.page(input.page)),
            version = record(page.version).number;
          requireThat(
            numeric(page.id) === input.page &&
              typeof version === "number" &&
              Number.isSafeInteger(version) &&
              version > 0,
          );
          const storage = record(record(page.body).storage);
          return {
            id: input.page,
            title: label(page.title),
            version: Number(version),
            excerpt: label(storage.value, 1200)
              .replace(/<[^>]*>/g, " ")
              .slice(0, 420),
            url: "/wiki/pages/viewpage.action?pageId=" + input.page,
          };
        })
      : null,
    optional("workflows", "Workflow definitions", async () => {
      const result = await read(reader.workflows(numeric(project.id)));
      const values = list(result.values);
      if (
        result.isLast === false ||
        values.length > 5 ||
        values.some(
          (w) => Array.isArray(w.transitions) && w.transitions.length > 20,
        )
      ) {
        checks.workflows = "Limited";
        warnings.push(
          "Workflow definitions limited to five workflows and 20 transitions each",
        );
      }
      return values.slice(0, 5).map((w) => ({
        name: label(w.name),
        transitions: list(w.transitions).map((t) => ({
          name: label(t.name),
          validators: Array.isArray(t.validators) ? t.validators.length : null,
          conditions: !!t.conditions,
        })),
      }));
    }),
  ]);
  if (graph?.length === 0 && checks.graph === "Available")
    checks.graph = "No visible results";
  if (workflows?.length === 0 && checks.workflows === "Available")
    checks.workflows = "No visible results";
  if (graph?.length === 0)
    warnings.push(
      "No visible Graph blockers. Missing scopes can hide results.",
    );
  if (!transitions.length) warnings.push("No current transitions visible");
  return {
    input,
    origin: reader.origin,
    amount,
    cloud,
    id: issueId,
    checks,
    key: label(item.key),
    title: label(fields.summary),
    type: label(record(fields.issuetype).name),
    project: label(project.key),
    assignee: fields.assignee
      ? label(record(fields.assignee).displayName)
      : null,
    status: label(record(fields.status).name),
    updated: label(fields.updated),
    transitions,
    links: [...(graph ?? []), ...links],
    workflows,
    policy,
    warnings: warnings.sort(),
    retrieved: new Date().toISOString(),
  };
}
export type Context = Awaited<ReturnType<typeof discover>>;
export type ImportResult = Context | { failure: SourceFailure };
export const identity = (link: Link) =>
  [link.source, link.id, link.relation].join("/");

// A reference is a claim from the client. It must match a fresh observation at verification.
export function binding(ctx: Context, link?: Link) {
  return {
    input: ctx.input,
    origin: ctx.origin,
    cloud: ctx.cloud,
    issueId: ctx.id,
    selected: link ? identity(link) : "",
    updated: ctx.updated,
    pageVersion: ctx.policy?.version ?? 0,
  };
}
export type Binding = ReturnType<typeof binding>;
export function snapshot(ctx: Context, source: Binding) {
  const selected = ctx.links.find((l) => identity(l) === source.selected);
  requireThat(!source.selected || selected, "Review link is no longer visible");
  return {
    origin: ctx.origin,
    cloud: ctx.cloud,
    id: ctx.id,
    key: ctx.key,
    updated: ctx.updated,
    selected: selected ? identity(selected) : "",
    page: ctx.policy?.id ?? null,
    version: ctx.policy?.version ?? 0,
    retrieved: ctx.retrieved,
    amountField: ctx.input.amountField ?? null,
    amount: ctx.amount,
    warnings: ctx.warnings,
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
