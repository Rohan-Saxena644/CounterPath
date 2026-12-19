import { patch, repairs } from "#core/repairs";
import {
  requireThat,
  shape,
  e,
  f,
  validateModel,
  type Op,
  type Value,
} from "#core/model";
import {
  procurement,
  onboarding,
  options,
  baseline,
  type Options,
} from "#core/scenarios";
import { verify, defaults, version } from "#core/search";
import {
  snapshot,
  failureCode,
  type Binding,
  type Snapshot,
  query,
  type Context,
  type Query,
} from "#backend/context";
export type Clause = {
  field: string;
  op: Extract<Op, "==" | "!=" | "<" | ">" | ">=" | "<=">;
  value: Value;
};
export type Request = {
  scenario: "procurement" | "onboarding";
  options: Options;
  depth: number;
  rules: Clause[];
  source: Binding | null;
  repair?: string;
};
export const example: Request = {
  scenario: "procurement",
  options: baseline,
  depth: 32,
  rules: [],
  source: null,
};
export function validateRequest(x: unknown): asserts x is Request {
  shape(x, "scenario options depth rules source", "repair");
  if ("repair" in x)
    requireThat(
      typeof x.repair === "string" &&
        x.repair.length > 0 &&
        x.repair.length <= 80,
      "Invalid repair selection",
    );
  options(x.options);
  requireThat(
    ["procurement", "onboarding"].includes(String(x.scenario)) &&
      typeof x.scenario === "string" &&
      typeof x.depth === "number" &&
      Number.isInteger(x.depth) &&
      x.depth >= 0 &&
      x.depth <= 64,
  );
  requireThat(Array.isArray(x.rules) && x.rules.length <= 4);
  for (const c of x.rules) {
    shape(c, "field op value");
    requireThat(
      typeof c.field === "string" &&
        c.field.length < 48 &&
        typeof c.op === "string" &&
        ["==", "!=", ">", "<", ">=", "<="].includes(c.op) &&
        ["string", "number", "boolean"].includes(typeof c.value) &&
        String(c.value).length <= 80,
    );
  }
  if (x.source !== null) {
    shape(x.source, "input origin cloud issueId selected updated pageVersion");
    requireThat(
      (x.source.origin === "fixture" || x.source.origin === "atlassian") &&
        typeof x.source.issueId === "string" &&
        /^\d{1,20}$/.test(x.source.issueId) &&
        typeof x.source.cloud === "string" &&
        x.source.cloud.length <= 64,
    );
    query(x.source.input);
    requireThat(
      x.scenario === "procurement" &&
        typeof x.source.selected === "string" &&
        x.source.selected.length <= 180 &&
        (!x.source.selected ||
          /^(?:Jira REST|Teamwork Graph)\/\d{1,20}\/[^\n\r]{1,120}$/.test(
            x.source.selected,
          )) &&
        typeof x.source.updated === "string" &&
        x.source.updated.length <= 120 &&
        Number.isSafeInteger(x.source.pageVersion),
    );
  }
}
export function buildModel(req: Request, ctx?: Context) {
  return resolveModel(req, observe(req, ctx)).model;
}

function observe(req: Request, ctx?: Context) {
  validateRequest(req);
  if (!req.source) return null;
  requireThat(
    ctx && stable(ctx.input) === stable(req.source.input),
    "Refresh and reconfirm sources",
  );
  return snapshot(ctx, req.source);
}

// Shared by hosted verification and offline evidence replay. No source text enters the evaluator.
function compileSnapshot(req: Request, observed: Snapshot | null) {
  validateRequest(req);
  const source = req.source;
  const options = { ...req.options };
  if (source) {
    requireThat(observed, "Missing observation");
    shape(
      observed,
      "origin cloud id key updated selected page version retrieved amountField amount warnings",
    );
    requireThat(
      observed.origin === source.origin &&
        observed.id === source.issueId &&
        observed.cloud === source.cloud &&
        observed.key === source.input.issue &&
        observed.updated === source.updated &&
        observed.selected === source.selected &&
        observed.page === (source.input.page || null) &&
        observed.version === source.pageVersion &&
        (source.input.page ? observed.version > 0 : observed.version === 0) &&
        observed.amountField === (source.input.amountField ?? null) &&
        observed.amount ===
          (source.input.amountField ? options.edited : null) &&
        Array.isArray(observed.warnings) &&
        observed.warnings.length <= 16 &&
        typeof observed.retrieved === "string" &&
        Number.isFinite(Date.parse(observed.retrieved)),
      "Refresh and reconfirm sources",
    );
    options.security = !!source.selected;
  } else requireThat(observed === null, "Unexpected provenance");
  const m =
    req.scenario === "procurement" ? procurement(options) : onboarding(options);
  if (source) {
    m.assumptions.push(
      source.selected
        ? "User mapped " + source.selected + " to the security requirement."
        : "No security requirement mapped by user.",
    );
    m.unknown.push(
      "Only the selected scenario is modeled. Jira validators, workflow rules and external automations have not been translated.",
    );
    if (source.origin === "fixture")
      m.assumptions.push(
        "Synthetic context fixture. No Atlassian site was queried.",
      );
    if (source.input.amountField)
      m.assumptions.push(
        "User mapped " +
          source.input.amountField +
          " to the edited amount in whole USD. The original amount is modeled.",
      );
    for (const warning of observed!.warnings) m.unknown.push(warning);
  }
  if (req.rules.length) {
    const terms = req.rules.map((c) => e(c.op, f(c.field), c.value));
    m.policies.push({
      id: "ConfirmedRule",
      version: source?.pageVersion || 1,
      rule: e(
        "implies",
        m.complete,
        terms.length === 1 ? terms[0] : e("and", ...terms),
      ),
    });
  }
  validateModel(m);
  return m;
}
// Only the template name crosses the UI boundary. Regenerate the selected patch
// on the server from the current validated inputs, never accept arbitrary effects.
export function resolveModel(req: Request, observed: Snapshot | null) {
  const original = compileSnapshot(req, observed);
  if (!req.repair) return { model: original };
  const base = verify(original, { ...defaults, depth: req.depth });
  const candidate = repairs(original, base, req.options).find(
    (c) => c.name === req.repair,
  );
  requireThat(candidate, "This repair is unavailable for the selected inputs");
  const modified = patch(original, candidate.patches);
  // The templates describe baseline behavior in their assumptions. Keep that
  // attribution explicit when a guard or effect has been replaced.
  const model = {
    ...modified,
    assumptions: [
      ...modified.assumptions.map((a) => "Baseline · " + a),
      "Active repair · " +
        candidate.name +
        ". Modified actions supersede baseline behavior.",
    ],
  };
  validateModel(model);
  const applied = {
    name: candidate.name,
    changes: candidate.changes,
    blocked: candidate.blocked,
    original: {
      states: base.states,
      transitions: base.transitions,
      findings: base.findings.map((w) => w.id),
      classification: base.classification,
      exhaustive: base.exhaustive,
      completion: !!base.completion,
      deadlocks: base.deadlocks,
      stranded: base.stranded,
    },
  };
  return { model, applied };
}
export function originalRequest(req: Request): Request {
  const original = { ...req };
  delete original.repair;
  return original;
}
export function stable(x: unknown): string {
  if (Array.isArray(x)) return "[" + x.map(stable).join(",") + "]";
  if (x && typeof x === "object")
    return (
      "{" +
      Object.entries(x)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([k, v]) => JSON.stringify(k) + ":" + stable(v))
        .join(",") +
      "}"
    );
  return JSON.stringify(x);
}
export async function fingerprint(x: unknown) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(stable(x)),
  );
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
// Hold the snapshot, actions outside review, user rules and bounds fixed.
// The second search omits only the confirmed review mapping.
export async function reviewComparison(
  req: Request,
  provenance: Snapshot | null,
) {
  if (req.repair || !req.source?.selected || !provenance) return undefined;
  const alternative = compileSnapshot(
    { ...req, source: { ...req.source, selected: "" } },
    { ...provenance, selected: "" },
  );
  const r = verify(alternative, { ...defaults, depth: req.depth });
  return {
    digest: await fingerprint(alternative),
    states: r.states,
    transitions: r.transitions,
    exhaustive: r.exhaustive,
    classification: r.classification,
    findings: r.findings.map((w) => w.id),
    deadlocks: r.deadlocks,
    completion: !!r.completion,
  };
}
export async function execute(req: Request, ctx?: Context) {
  const provenance = observe(req, ctx);
  const { model, applied } = resolveModel(req, provenance);
  const start = performance.now();
  const result = verify(model, { ...defaults, depth: req.depth });
  const ms = performance.now() - start;
  const digest = await fingerprint(model);
  const id = await fingerprint({
    version,
    digest,
    bounds: result.bounds,
    provenance,
    request: req,
  });
  return {
    id,
    digest,
    version,
    model,
    request: req,
    provenance,
    result,
    ...(applied ? { applied } : {}),
    ...(!applied && req.source?.selected
      ? { withoutReview: await reviewComparison(req, provenance) }
      : {}),
    repairs: applied ? [] : repairs(model, result, req.options),
    ms,
    created: new Date().toISOString(),
  };
}
export type Run = Awaited<ReturnType<typeof execute>>;
export interface Store {
  get: (key: string) => Promise<unknown>;
  set: (key: string, v: Request) => Promise<unknown>;
  delete: (key: string) => Promise<unknown>;
}
export async function handle(
  name: string,
  x: unknown,
  user: string | undefined,
  store: Store,
  load: (input: Query) => Promise<Context>,
) {
  requireThat(typeof user === "string" && user.length > 0, "Sign in required");
  const key = "example-" + (await fingerprint(user));
  switch (name) {
    case "context":
      query(x);
      try {
        return await load(x);
      } catch (error) {
        return { failure: failureCode(error) };
      }
    case "verify":
      validateRequest(x);
      return execute(x, x.source ? await load(x.source.input) : undefined);
    case "save":
      validateRequest(x);
      requireThat(!x.source, "Only examples can be saved");
      buildModel(x);
      await store.set(key, x);
      return true;
    case "restore":
    case "delete": {
      shape(x, "");
      if (name === "delete") {
        await store.delete(key);
        return true;
      }
      const saved = await store.get(key);
      if (!saved) return null;
      validateRequest(saved);
      requireThat(!saved.source);
      return saved;
    }
    default:
      throw Error("Unknown operation");
  }
}
