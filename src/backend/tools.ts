import { shape, requireThat } from "#core/model";
import { execute, example } from "#backend/service";
export async function tool(
  op: "verify" | "witness" | "repair",
  payload: unknown,
) {
  shape(payload, "scenario", "context");
  const scenario = payload.scenario;
  requireThat(
    scenario === "procurement" || scenario === "onboarding",
    "Select a supported example",
  );
  const run = await execute({ ...example, scenario });
  const r = run.result;
  return {
    example: true,
    scenario,
    id: run.id,
    fingerprint: run.digest,
    version: run.version,
    schema: run.model.schema,
    classification: r.classification,
    bounds: r.bounds,
    states: r.states,
    exhaustive: r.exhaustive,
    policies: run.model.policies,
    assumptions: run.model.assumptions,
    findings: r.findings.map((w) => w.id),
    deadlocks: r.deadlocks,
    completion: !!r.completion,
    ...(op === "repair"
      ? {
          comparison: run.repairs.map((p) => ({
            name: p.name,
            changes: p.changes,
            viable: p.viable,
            remaining: p.remaining,
            blocked: p.blocked,
            deadlocks: p.result.deadlocks,
            completion: !!p.result.completion,
            classification: p.result.classification,
          })),
        }
      : { witness: r.findings[0], deadlock: r.deadlock }),
  };
}
