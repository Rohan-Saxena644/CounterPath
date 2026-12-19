import {
  canonical,
  evaluate,
  validateModel,
  type Model,
  type State,
} from "../src/core/model.ts";
// Interpreted, full paths, keyed separately by whether the prefix is safe.
export function reference(m: Model) {
  validateModel(m);
  const queue = [{ s: m.initial, path: [] as string[], safe: true }];
  const states = new Set<string>(),
    visited = new Set<string>(),
    violations = new Set<string>();
  let deadlock = false,
    completion = false,
    transitions = 0,
    pathSlots = 0;
  for (let i = 0; i < queue.length; i++) {
    const { s, path, safe } = queue[i],
      key = canonical(s);
    states.add(key);
    const failed = m.policies.filter((p) => !evaluate(p.rule, s));
    for (const p of failed) violations.add(p.id);
    const clean = safe && !failed.length;
    if (visited.has(key + clean)) continue;
    visited.add(key + clean);
    const done = !!evaluate(m.complete, s);
    if (done && clean) completion = true;
    let progress = false;
    for (const a of m.actions) {
      if (!evaluate(a.guard, s)) continue;
      transitions++;
      const next: State = { ...s };
      for (const [k, x] of Object.entries(a.set)) next[k] = evaluate(x, s);
      if (canonical(next) !== key) progress = true;
      queue.push({ s: next, path: [...path, a.id], safe: clean });
      pathSlots += path.length + 1;
    }
    if (!done && !progress) deadlock = true;
  }
  return { states, violations, deadlock, completion, transitions, pathSlots };
}
