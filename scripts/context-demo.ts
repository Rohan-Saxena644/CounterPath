import { writeFileSync } from "node:fs";
import { sampleContext, variants } from "../fixtures/procurement/context.ts";
import { binding } from "../src/backend/context.ts";
import { execute, example } from "../src/backend/service.ts";
import { recheck, report } from "../src/backend/evidence.ts";

console.log("Synthetic context fixtures only. No Atlassian site is queried.");
const summaries = [];
for (const variant of variants) {
  const ctx = await sampleContext(variant);
  const linked = ctx.links.find((link) => link.id === "3");
  const request = {
    ...example,
    options: { ...example.options, edited: ctx.amount!, security: !!linked },
    source: binding(ctx, linked),
  };
  const run = await execute(request, ctx);
  const json = JSON.stringify(run, null, 2);
  await recheck(JSON.parse(json));
  summaries.push({
    variant,
    amount: ctx.amount,
    source: linked?.source ?? "No mapping",
    states: run.result.states,
    transitions: run.result.transitions,
    findings: run.result.findings.map((w) => w.id).join(", "),
  });
  if (variant === "review" && process.argv.includes("--export")) {
    writeFileSync("fixtures/procurement/review-evidence.json", json + "\n");
    writeFileSync("fixtures/procurement/review-report.txt", report(run) + "\n");
  }
}
console.table(summaries);
