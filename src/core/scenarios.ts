import {
  e,
  f,
  requireThat,
  shape,
  type Model,
  type Expr,
  type Action,
} from "#core/model";
export const baseline = {
  amount: 8000,
  edited: 24000,
  threshold: 20000,
  security: false,
  self: false,
  retry: false,
  split: false,
  circular: true,
};
export type Options = typeof baseline;
export function options(x: unknown): asserts x is Options {
  shape(x, Object.keys(baseline).join(" "));
  for (const [k, v] of Object.entries(x))
    requireThat(
      typeof v === typeof baseline[k as keyof Options] &&
        (typeof v === "boolean" ||
          (typeof v === "number" &&
            Number.isSafeInteger(v) &&
            v >= 1 &&
            v <= 10000000)),
      "Invalid scenario option",
    );
  requireThat(x.amount !== x.edited, "Edit must change amount");
}
const bool = [false, true];
export const current = e("==", f("approved"), f("revision"));
export function reviewGate(o: Options) {
  return e("implies", e(">=", f("amount"), o.threshold), f("reviewed"));
}
export function procurement(o = baseline): Model {
  options(o);
  const open = e("not", f("issued"));
  const eligible = e("and", open, e("!=", f("approved"), f("revision")));
  const actions: Action[] = [
    {
      id: "Approve",
      actor: "Finance",
      guard: eligible,
      set: { approved: f("revision"), approver: "Finance" },
    },
    {
      id: "Edit",
      actor: "Requester",
      guard: e("and", open, e("==", f("revision"), 1)),
      set: { amount: o.edited, revision: 2 },
    },
    {
      id: "Issue",
      actor: "Automation",
      guard: e("and", open, e(">", f(o.split ? "cached" : "approved"), 0)),
      set: { issued: true, count: 1 },
    },
  ];
  if (o.split)
    actions.push({
      id: "Read",
      actor: "Automation",
      guard: e("and", open, current),
      set: { cached: f("approved") },
    });
  if (o.security)
    actions.push({
      id: "Review",
      actor: "Security",
      guard: e("and", open, e("not", f("reviewed"))),
      set: { reviewed: true },
    });
  if (o.self)
    actions.push({
      id: "SelfApprove",
      actor: "Requester",
      guard: eligible,
      set: { approved: f("revision"), approver: "Requester" },
    });
  if (o.retry)
    actions.push({
      id: "Retry",
      actor: "Automation",
      guard: e("==", f("count"), 1),
      set: { count: 2 },
    });
  const policies: Model["policies"] = [];
  function policy(id: string, rule: Expr) {
    policies.push({ id, version: 1, rule: e("implies", f("issued"), rule) });
  }
  policy("CurrentApproval", current);
  if (o.split) policy("CurrentSnapshot", e("==", f("cached"), f("revision")));
  if (o.security) policy("MandatoryReview", reviewGate(o));
  policy("IndependentApproval", e("!=", f("approver"), f("requester")));
  policy("SingleIssue", e("<=", f("count"), 1));
  return {
    schema: 1,
    id: "procurement",
    actors: [
      "Requester",
      "Finance",
      ...(o.security ? ["Security"] : []),
      "Automation",
    ],
    domains: {
      amount: [o.amount, o.edited],
      revision: [1, 2],
      approved: [0, 1, 2],
      cached: [0, 1, 2],
      issued: bool,
      reviewed: bool,
      count: [0, 1, 2],
      requester: ["Requester"],
      approver: ["None", "Finance", "Requester"],
    },
    initial: {
      amount: o.amount,
      revision: 1,
      approved: 0,
      cached: 0,
      issued: false,
      reviewed: false,
      count: 0,
      requester: "Requester",
      approver: "None",
    },
    actions,
    policies,
    complete: f("issued"),
    assumptions: [
      "Submitted at revision 1. One material edit allowed.",
      "Security sign-off persists across edits. Retries, when modeled, occur at most once.",
      o.split
        ? "Authorization read and commit are separate."
        : "Issue checks for any approval atomically.",
    ],
    unknown: [],
  };
}
export function onboarding(o = baseline): Model {
  options(o);
  const active = e("not", f("finished"));
  const ready = e(
    "and",
    f("identity"),
    f("authorized"),
    f("account"),
    f("equipment"),
  );
  return {
    schema: 1,
    id: "onboarding",
    actors: ["HR", "IT", "Facilities", "Automation"],
    domains: {
      identity: bool,
      authorized: bool,
      account: bool,
      equipment: bool,
      finished: bool,
    },
    initial: {
      identity: false,
      authorized: false,
      account: false,
      equipment: false,
      finished: false,
    },
    actions: [
      {
        id: "Identify",
        actor: "HR",
        guard: e("and", active, e("not", f("identity"))),
        set: { identity: true },
      },
      {
        id: "Authorize",
        actor: "HR",
        guard: e("and", active, f("identity"), e("not", f("authorized"))),
        set: { authorized: true },
      },
      {
        id: "Provision",
        actor: "IT",
        guard: e(
          "and",
          active,
          f("authorized"),
          o.circular ? f("equipment") : true,
          e("not", f("account")),
        ),
        set: { account: true },
      },
      {
        id: "Equip",
        actor: "Facilities",
        guard: e("and", active, f("account"), e("not", f("equipment"))),
        set: { equipment: true },
      },
      {
        id: "Finish",
        actor: "Automation",
        guard: e("and", active, f("identity"), e("not", f("authorized"))),
        set: { finished: true },
      },
    ],
    policies: [
      {
        id: "ReadyBeforeFinish",
        version: 1,
        rule: e("implies", f("finished"), ready),
      },
    ],
    complete: f("finished"),
    assumptions: [
      "A premature close can race HR authorization. After authorization, the legacy close path is disabled.",
    ],
    unknown: [],
  };
}
