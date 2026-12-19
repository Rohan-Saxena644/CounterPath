import {
  e,
  f,
  render,
  requireThat,
  validateModel,
  type Expr,
  type Model,
  type Action,
} from "#core/model";
import { verify, replay, type Result } from "#core/search";
import { current, reviewGate, type Options } from "#core/scenarios";
type Patch = { action: string; guard: Expr; set?: Action["set"] };
type Candidate = { name: string; patches: Patch[] };
function candidates(m: Model, o: Options): Candidate[] {
  const action = (id: string) => m.actions.find((a) => a.id === id)!;
  const strengthen = (id: string, extra: Expr) => ({
    action: id,
    guard: e("and", action(id).guard, extra),
  });
  const block = (id: string) => ({ action: id, guard: false });
  if (m.id === "onboarding") {
    const finish = {
      action: "Finish",
      guard: e(
        "and",
        e("not", f("finished")),
        f("identity"),
        f("authorized"),
        f("account"),
        f("equipment"),
      ),
    };
    const fix = {
      action: "Provision",
      guard: e(
        "and",
        f("authorized"),
        e("not", f("finished")),
        e("not", f("account")),
      ),
    };
    return [
      { name: "Require all prerequisites", patches: [finish] },
      ...(o.circular
        ? [
            { name: "Remove IT wait", patches: [fix] },
            {
              name: "Order IT before Facilities and guard closure",
              patches: [fix, finish],
            },
          ]
        : []),
      { name: "Disable closure", patches: [block("Finish")] },
    ];
  }
  const issue = action("Issue");
  const checks: Expr[] = [current];
  const review = m.policies.some((p) => p.id === "MandatoryReview");
  if (review) checks.push(reviewGate(o));
  if (o.split) checks.push(e("==", f("cached"), f("revision")));
  const guard = strengthen(
    "Issue",
    checks.length === 1 ? current : e("and", ...checks),
  );
  const patches = [guard];
  if (o.retry) patches.push(block("Retry"));
  if (o.self) patches.push(block("SelfApprove"));
  const single: Candidate[] = [
    {
      name: "Check approval revision",
      patches: [strengthen("Issue", current)],
    },
    {
      name: "Invalidate on edit",
      patches: [
        {
          action: "Edit",
          guard: action("Edit").guard,
          set: {
            ...action("Edit").set,
            approved: 0,
            cached: 0,
            approver: "None",
          },
        },
      ],
    },
    { name: "Disable issuance", patches: [block(issue.id)] },
  ];
  if (review)
    single.push({
      name: "Require security review",
      patches: [strengthen("Issue", reviewGate(o))],
    });
  if (o.self)
    single.push({
      name: "Require independent approval",
      patches: [block("SelfApprove")],
    });
  if (o.retry)
    single.push({
      name: "Prevent duplicate issues",
      patches: [block("Retry")],
    });
  if (patches.length > 1 || checks.length > 1)
    single.push({ name: "Apply all safeguards", patches });
  return single;
}
export function patch(m: Model, changes: Patch[]) {
  const actions = m.actions.map((a) => {
    const p = changes.find((c) => c.action === a.id);
    return p ? { ...a, guard: p.guard, set: p.set ?? a.set } : a;
  });
  requireThat(
    new Set(changes.map((p) => p.action)).size === changes.length &&
      changes.every((p) => actions.some((a) => a.id === p.action)),
    "Invalid patch",
  );
  const model = { ...m, actions };
  validateModel(model);
  return model;
}
export function repairs(m: Model, base: Result, o: Options) {
  return candidates(m, o)
    .map((c) => {
      const modified = patch(m, c.patches);
      const result = verify(modified, base.bounds);
      const blocked = base.findings
        .filter((w) => {
          try {
            replay(
              modified,
              w.steps.map((s) => s.id),
              w.id,
            );
            return false;
          } catch {
            return true;
          }
        })
        .map((w) => w.id);
      const remaining = result.findings.map((w) => w.id);
      const added = remaining.filter(
        (id) => !base.findings.some((w) => w.id === id),
      );
      const safe = result.exhaustive && !remaining.length && !result.omitted;
      const viable =
        safe &&
        !!result.completion &&
        !result.deadlocks &&
        result.stranded === 0;
      const changes = c.patches.map(
        (p) =>
          p.action +
          " if " +
          render(p.guard) +
          (p.set ? " → " + JSON.stringify(p.set) : ""),
      );
      return { ...c, changes, blocked, remaining, added, viable, result };
    })
    .sort(
      (a, b) =>
        Number(b.viable) - Number(a.viable) ||
        Number(b.result.exhaustive) - Number(a.result.exhaustive) ||
        a.remaining.length - b.remaining.length ||
        Number(!!b.result.completion) - Number(!!a.result.completion) ||
        a.result.deadlocks - b.result.deadlocks ||
        b.blocked.length - a.blocked.length ||
        a.changes.length - b.changes.length,
    );
}
