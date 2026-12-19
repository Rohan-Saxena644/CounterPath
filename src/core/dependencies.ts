// An edge [a,b] means a must precede b. Tarjan components are structural only.
export function dependencies(ids: string[], edges: [string, string][]) {
  const out = new Map(ids.map((id) => [id, [] as string[]]));
  for (const [a, b] of edges) {
    if (!out.has(b) || !out.has(a)) throw Error("Unknown dependency");
    out.get(a)!.push(b);
  }
  const index = new Map<string, number>(),
    low = new Map<string, number>(),
    stack: string[] = [],
    active = new Set<string>(),
    groups: string[][] = [];
  function visit(v: string) {
    const n = index.size;
    index.set(v, n);
    low.set(v, n);
    stack.push(v);
    active.add(v);
    for (const w of out.get(v)!) {
      if (!index.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (active.has(w))
        low.set(v, Math.min(low.get(v)!, index.get(w)!));
    }
    if (low.get(v) === n) {
      const group: string[] = [];
      do {
        const w = stack.pop()!;
        active.delete(w);
        group.push(w);
      } while (group.at(-1) !== v);
      groups.push(group);
    }
  }
  for (const v of ids) if (!index.has(v)) visit(v);
  const cycles = groups.filter(
    (g) => g.length > 1 || out.get(g[0])!.includes(g[0]),
  );
  return { cycles, order: cycles.length ? null : groups.flat().reverse() };
}
