import { cpus, totalmem, platform, arch } from "node:os";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { e, f, compile, evaluate, type Model } from "../src/core/model.ts";
import { procurement, onboarding, baseline } from "../src/core/scenarios.ts";
import { verify, version, defaults } from "../src/core/search.ts";
import { reference } from "./reference.ts";
function tasks(n: number, mode = "independent"): Model {
  const ids = Array.from({ length: n }, (_, i) => "t" + i);
  return {
    ...procurement(),
    id: "tasks",
    actors: ["Worker"],
    domains: Object.fromEntries(ids.map((k) => [k, [false, true]])),
    initial: Object.fromEntries(ids.map((k) => [k, false])),
    actions: ids.map((k, i) => ({
      id: k,
      actor: "Worker",
      guard: e(
        "and",
        e("not", f(k)),
        mode === "chain" && i
          ? f(ids[i - 1])
          : mode === "conflict"
            ? e("not", f(ids[(i + 1) % n]))
            : true,
      ),
      set: { [k]: true },
    })),
    policies: [{ id: "Allowed", version: 1, rule: true }],
    complete: e("and", ...ids.map(f)),
    assumptions: [],
  };
}
const bounds = { ...defaults, states: 150000, transitions: 1500000 };
const models: [string, Model][] = [
  ["Independent 9", tasks(9)],
  ["Conflict 8", tasks(8, "conflict")],
  ["Stale approval", procurement()],
  ["Split commit", procurement({ ...baseline, split: true })],
  ["Cross-team chain", tasks(16, "chain")],
  ["Circular wait", onboarding()],
  ["Retry", procurement({ ...baseline, retry: true })],
  ["High branching", tasks(10)],
  ["Stress 15", tasks(15)],
];
if (process.argv.includes("--stretch")) models.push(["Stretch 17", tasks(17)]);
function measure(fn: () => unknown, trials = 25) {
  for (let i = 0; i < 2; i++) fn();
  const samples: number[] = [];
  for (let i = 0; i < trials; i++) {
    const start = performance.now();
    fn();
    samples.push(performance.now() - start);
  }
  const sorted = samples.slice().sort((a, b) => a - b);
  return {
    samples,
    median: sorted[Math.floor(trials / 2)],
    p95: trials >= 20 ? sorted[Math.ceil(0.95 * trials) - 1] : null,
  };
}
const rows = models.map(([name, m]) => {
  const large = m.actions.length >= 15 && name !== "Cross-team chain";
  const {
    states,
    transitions,
    duplicates,
    depth,
    peak,
    findings,
    completion,
    deadlocks,
    classification,
    cuts,
  } = verify(m, bounds);
  const ref = large ? null : reference(m);
  if (
    ref &&
    (states !== ref.states.size ||
      !!completion !== ref.completion ||
      !!deadlocks !== ref.deadlock ||
      findings.length !== ref.violations.size)
  )
    throw Error("Reference mismatch");
  const optimized = measure(() => verify(m, bounds), large ? 3 : 25);
  const naive = large ? null : measure(() => reference(m));
  console.log(name, states, transitions, optimized.median, naive?.median);
  return {
    name,
    states,
    transitions,
    duplicates,
    depth,
    peak,
    classification,
    cuts,
    deadlocks,
    completion: !!completion,
    witness: findings[0]?.steps.length ?? null,
    predecessorSlots: states - 1,
    referencePathSlots: ref?.pathSlots ?? null,
    statesPerSecond: Math.round((states * 1000) / optimized.median),
    optimized,
    reference: naive,
  };
});
const m = procurement(),
  expr = m.policies[0].rule,
  compiled = compile(expr);
let sink = 0;
function batch(fn: () => unknown) {
  for (let i = 0; i < 10000; i++) sink += Number(fn());
}
const predicate = {
  interpreted: measure(() => batch(() => evaluate(expr, m.initial))),
  compiled: measure(() => batch(() => compiled(m.initial))),
  sink,
};
const hash = createHash("sha256");
for (const file of [
  ...readdirSync("src/core")
    .sort()
    .map((p) => "src/core/" + p),
  "benchmarks/run.ts",
  "benchmarks/reference.ts",
])
  hash.update(readFileSync(file));
const info = {
  version,
  sourceSha256: hash.digest("hex"),
  seed: "deterministic enumeration, no RNG",
  node: process.version,
  cpu: cpus()[0].model,
  cores: cpus().length,
  os: platform() + " " + arch(),
  hostBytes: totalmem(),
  peakRssKiB: process.resourceUsage().maxRSS,
  bounds,
  warmups: 2,
  rows,
  predicate,
};
writeFileSync("benchmarks/results.json", JSON.stringify(info, null, 2) + "\n");
const cells = rows.filter((r) => r.reference);
const svg = cells
  .map((row, i) => {
    const opt = row.optimized.median,
      ref = row.reference!.median,
      max = Math.max(opt, ref);
    return (
      '<g transform="translate(16,' +
      (78 + i * 57) +
      ')"><text y="13">' +
      row.name +
      "</text>" +
      [opt, ref]
        .map(
          (v, j) =>
            '<rect x="170" y="' +
            j * 19 +
            '" width="' +
            (380 * v) / max +
            '" height="14" fill="' +
            (j ? "#8096b8" : "#155be0") +
            '"/><text x="' +
            (180 + (380 * v) / max) +
            '" y="' +
            (j * 19 + 12) +
            '">' +
            v.toFixed(4) +
            " ms</text>",
        )
        .join("") +
      "</g>"
    );
  })
  .join("");
writeFileSync(
  "benchmarks/medians.svg",
  '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="550" font-family="sans-serif" font-size="14" fill="#20355a"><rect width="100%" height="100%" fill="white"/><text x="16" y="24" font-weight="bold">Local engine medians · 25 trials · each pair scaled independently</text><text x="16" y="50" fill="#155be0">Top · bounded BFS</text><text x="180" y="50">Bottom · full-path reference</text>' +
    svg +
    "</svg>",
);
