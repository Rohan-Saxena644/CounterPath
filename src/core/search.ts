import {
  compile,
  shape,
  applyAction,
  evaluate,
  requireThat,
  update,
  validateModel,
  type Model,
  type State,
} from "#core/model";
export const version = "0.1.0";
export type Node = { state: State; parent: number; via: string; depth: number };
export function path(nodes: Node[], i: number) {
  const ids: string[] = [];
  while (i > 0) {
    ids.push(nodes[i].via);
    i = nodes[i].parent;
  }
  return ids.reverse();
}
export function replay(m: Model, ids: string[], failure?: string) {
  validateModel(m);
  let state = m.initial;
  const policy = m.policies.find((p) => p.id === failure);
  requireThat(!failure || policy, "Unknown policy");
  const steps = ids.map((id) => {
    const action = m.actions.find((a) => a.id === id);
    requireThat(
      action && (!policy || evaluate(policy.rule, state)),
      "Invalid witness prefix",
    );
    const before = state;
    state = applyAction(state, action);
    const changes = Object.keys(state)
      .filter((k) => before[k] !== state[k])
      .map((field) => ({ field, from: before[field], to: state[field] }));
    return {
      id,
      actor: action.actor,
      guard: action.guard,
      enabled: true,
      changes,
    };
  });
  requireThat(
    !policy || !evaluate(policy.rule, state),
    "Violation did not reproduce",
  );
  return { initial: m.initial, steps, final: state };
}

export const defaults = {
  states: 10000,
  depth: 64,
  transitions: 100000,
  findings: 12,
};
export type Bounds = typeof defaults;
export function validateBounds(b: Bounds) {
  shape(b, "states depth transitions findings");
  for (const k of Object.keys(defaults) as (keyof Bounds)[]) {
    requireThat(
      Number.isSafeInteger(b[k]) &&
        b[k] >= (k === "depth" ? 0 : 1) &&
        b[k] <=
          { states: 200000, depth: 256, transitions: 2000000, findings: 16 }[k],
      "Invalid bounds",
    );
  }
}
export type Trace = ReturnType<typeof replay>;
type Hooks = { expired?: () => boolean; visit?: (state: State) => void };
export function verify(m: Model, b: Bounds = defaults, hooks: Hooks = {}) {
  validateModel(m);
  validateBounds(b);
  const fields = Object.keys(m.domains).sort();
  const key = (s: State) => JSON.stringify(fields.map((k) => s[k]));
  const actions = m.actions
    .map((a) => ({ a, test: compile(a.guard) }))
    .sort((x, y) => (x.a.id < y.a.id ? -1 : 1));
  const policies = m.policies.map((p) => ({ id: p.id, test: compile(p.rule) }));
  const done = compile(m.complete);
  const nodes: Node[] = [{ state: m.initial, parent: -1, via: "", depth: 0 }];
  const seen = new Map([[key(m.initial), 0]]);
  const edges: [number, string][][] = [];
  const valid: boolean[] = [],
    terminals: boolean[] = [];
  const hits = new Map<string, number>();
  const cuts = new Set<keyof Bounds | "time">();
  let transitions = 0,
    duplicates = 0,
    peak = 1,
    depth = 0,
    deadlocks = 0,
    stuck = -1;
  // Frontier states still get checked. A cut only matters if a new successor is omitted.
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i],
      s = node.state;
    edges.push([]);
    depth = node.depth;
    hooks.visit?.(s);
    valid[i] = true;
    for (const p of policies)
      if (!p.test(s)) {
        valid[i] = false;
        if (!hits.has(p.id)) hits.set(p.id, i);
      }
    terminals[i] = !!done(s);
    if (i > 0 && hooks.expired?.()) {
      cuts.add("time");
      break;
    }
    let progress = false,
      scanned = true;
    for (const { a, test } of actions) {
      if (!test(s)) continue;
      if (transitions === b.transitions) {
        cuts.add("transitions");
        scanned = false;
        break;
      }
      transitions++;
      const next = update(s, a),
        k = key(next);
      let child = seen.get(k);
      if (child !== i) progress = true;
      if (child === undefined) {
        if (depth >= b.depth) {
          cuts.add("depth");
          continue;
        }
        if (nodes.length >= b.states) {
          cuts.add("states");
          continue;
        }
        child = nodes.length;
        seen.set(k, child);
        nodes.push({ state: next, parent: i, via: a.id, depth: depth + 1 });
        peak = Math.max(peak, nodes.length - i - 1);
      } else duplicates++;
      edges[i].push([child, a.id]);
    }
    if (scanned && !progress && !terminals[i]) {
      if (!deadlocks++) stuck = i;
    }
  }
  // A merged state may also be reachable by a prefix with no violation.
  // Search the safe induced subgraph before reporting a valid completion.
  const parents = new Map<number, [number, string]>();
  const safeDepth = [0];
  const safe = valid[0] ? [0] : [];
  let completion: string[] | null = null;
  for (let h = 0; h < safe.length; h++) {
    let i = safe[h];
    if (terminals[i]) {
      completion = [];
      while (i !== 0) {
        const [prev, a] = parents.get(i)!;
        completion.push(a);
        i = prev;
      }
      completion.reverse();
      break;
    }
    for (const [j, id] of edges[i])
      if (j && valid[j] && !parents.has(j)) {
        if (safeDepth[i] >= b.depth) {
          cuts.add("depth");
          continue;
        }
        safeDepth[j] = safeDepth[i] + 1;
        parents.set(j, [i, id]);
        safe.push(j);
      }
  }
  const findings = [...hits]
    .slice(0, b.findings)
    .map(([id, i]) => ({ id, ...replay(m, path(nodes, i), id) }));
  const exhaustive = cuts.size === 0;
  // Count safe states that cannot reach any safe completion, even with ideal scheduling.
  // Outside a closed graph, a missing edge could make any negative claim premature.
  let stranded: number | null = null;
  if (exhaustive) {
    const incoming: number[][] = edges.map(() => []);
    const reached = new Set<number>();
    for (let i = 0; i < edges.length; i++)
      if (valid[i]) {
        if (terminals[i]) reached.add(i);
        for (const [j] of edges[i]) if (valid[j]) incoming[j].push(i);
      }
    // Set iteration visits newly appended entries.
    for (const i of reached) for (const prev of incoming[i]) reached.add(prev);
    stranded = valid.filter(Boolean).length - reached.size;
  }
  const classification:
    | "VIOLATION_FOUND"
    | "INCONCLUSIVE"
    | "VERIFIED_WITHIN_MODEL"
    | "NO_VIOLATION_UP_TO_BOUND" = findings.length
    ? "VIOLATION_FOUND"
    : m.unknown.length
      ? "INCONCLUSIVE"
      : exhaustive
        ? "VERIFIED_WITHIN_MODEL"
        : "NO_VIOLATION_UP_TO_BOUND";
  return {
    classification,
    exhaustive,
    bounds: b,
    cuts: [...cuts],
    states: edges.length,
    discovered: nodes.length,
    transitions,
    duplicates,
    peak,
    depth,
    findings,
    omitted: hits.size - findings.length,
    stranded,
    deadlocks,
    deadlock: stuck < 0 ? null : replay(m, path(nodes, stuck)),
    completion: completion && replay(m, completion),
  };
}
export type Result = ReturnType<typeof verify>;
export function verifyModel(raw: unknown, b = defaults) {
  try {
    validateModel(raw);
    validateBounds(b);
  } catch {
    return { classification: "INVALID_MODEL" as const };
  }
  return verify(raw, b);
}
