import { requireThat, validateModel, render } from "#core/model";
import { verify, version, defaults, replay } from "#core/search";
import { repairs } from "#core/repairs";
import {
  stable,
  fingerprint,
  validateRequest,
  resolveModel,
  reviewComparison,
  type Run,
} from "#backend/service";
export async function recheck(raw: unknown) {
  const run = raw as Run;
  const { model, request, provenance } = run;
  validateModel(model);
  validateRequest(request);
  requireThat(
    model.id === request.scenario && version === run.version,
    "Version mismatch",
  );
  const resolved = resolveModel(request, provenance);
  requireThat(
    stable(model) === stable(resolved.model) &&
      stable(run.applied) === stable(resolved.applied),
    "Model does not match confirmed inputs",
  );
  const digest = await fingerprint(model),
    bounds = { ...defaults, depth: request.depth };
  requireThat(
    digest === run.digest &&
      (await fingerprint({ version, digest, bounds, provenance, request })) ===
        run.id,
    "Fingerprint mismatch",
  );
  for (const w of run.result.findings) {
    requireThat(w.steps.length <= bounds.depth);
    replay(
      model,
      w.steps.map((s) => s.id),
      w.id,
    );
  }
  const result = verify(model, bounds);
  requireThat(
    stable(await reviewComparison(request, provenance)) ===
      stable(run.withoutReview) &&
      stable(result) === stable(run.result) &&
      stable(
        resolved.applied ? [] : repairs(model, result, request.options),
      ) === stable(run.repairs),
    "Results differ",
  );
  return result.classification;
}
export function report(run: Run) {
  const r = run.result;
  return [
    "Counterpath · " + run.model.id,
    run.provenance
      ? (run.provenance.origin === "fixture"
          ? "Synthetic context fixture · "
          : "Connected sandbox · ") + run.provenance.key
      : "Example process",
    run.created,
    "Engine " + run.version,
    "Run " + run.id,
    "Model SHA-256 " + run.digest,
    ...(run.applied
      ? [
          "Sandbox repair · " + run.applied.name,
          ...run.applied.changes,
          "Original · " +
            run.applied.original.classification +
            " · " +
            run.applied.original.states +
            " states · " +
            run.applied.original.deadlocks +
            " deadlocks",
          "Eliminated original witnesses · " +
            (run.applied.blocked.join(", ") || "none"),
        ]
      : []),
    r.classification,
    r.states +
      " states / " +
      r.transitions +
      " transitions / " +
      r.deadlocks +
      " deadlocks",
    "Exhaustive " + r.exhaustive + " · " + JSON.stringify(r.bounds),
    "Valid completion " +
      (r.completion ? "reachable" : r.exhaustive ? "unreachable" : "unknown"),
    ...(run.provenance
      ? [
          "Observed at " + run.provenance.retrieved,
          "Issue " + run.provenance.id + " · updated " + run.provenance.updated,
          ...(run.provenance.page
            ? [
                "Policy page " +
                  run.provenance.page +
                  " · version " +
                  run.provenance.version,
              ]
            : []),
          ...(run.provenance.amountField
            ? [
                "Revised amount from " +
                  run.provenance.amountField +
                  " · USD " +
                  run.provenance.amount,
              ]
            : []),
        ]
      : []),
    ...(run.withoutReview
      ? [
          "Same input without review · " +
            run.withoutReview.states +
            " states · " +
            run.withoutReview.findings.length +
            (run.withoutReview.findings.length === 1
              ? " finding"
              : " findings") +
            " · exhaustive " +
            run.withoutReview.exhaustive,
        ]
      : []),
    ...run.model.assumptions,
    ...run.model.unknown,
    ...run.model.policies.map(
      (p) => p.id + " v" + p.version + " " + render(p.rule),
    ),
    ...r.findings.map(
      (w) =>
        w.id + " · " + w.steps.map((s) => s.actor + " / " + s.id).join(" → "),
    ),
    ...run.repairs.map(
      (p) =>
        p.name +
        " · " +
        p.result.classification +
        " · " +
        p.result.deadlocks +
        " deadlocks · completion witnessed " +
        !!p.result.completion,
    ),
    "Reproducible model evidence only. No production changes.",
  ].join("\n");
}
