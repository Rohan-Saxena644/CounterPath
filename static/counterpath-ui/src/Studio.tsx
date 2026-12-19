import { useState } from "react";
import {
  buildModel,
  originalRequest,
  example,
  type Request,
  type Run,
  type Clause,
} from "../../../src/backend/service.ts";
import { render } from "../../../src/core/model.ts";
import { dependencies } from "../../../src/core/dependencies.ts";
export function Studio({
  req,
  run,
  set,
}: {
  req: Request;
  run?: Run;
  set: (req: Request) => void;
}) {
  const [field, pick] = useState(""),
    [op, operator] = useState<Clause["op"]>("=="),
    [index, select] = useState(0);
  const m = buildModel({ ...example, scenario: req.scenario });
  const variable = Object.hasOwn(m.domains, field)
    ? field
    : Object.keys(m.domains)[0];
  const domains =
    variable === "amount"
      ? [req.options.amount, req.options.edited]
      : (m.domains[variable] ?? []);
  const opts = req.options;
  function option(k: keyof typeof opts, v: boolean | number) {
    set({ ...originalRequest(req), options: { ...opts, [k]: v } });
  }
  const cycles = dependencies(
    ["Provision", "Equip"],
    opts.circular
      ? [
          ["Provision", "Equip"],
          ["Equip", "Provision"],
        ]
      : [["Provision", "Equip"]],
  );
  const r = run?.result;
  return (
    <div className="cards">
      <section className="pad">
        <h2>Model inputs</h2>
        {req.repair && (
          <p className="policy-note">
            Testing {req.repair}. Changing process inputs clears the selected
            repair. Rule and depth edits retain it.
          </p>
        )}
        {req.source && (
          <div className="policy-note">
            <strong>
              {req.source.origin === "fixture" ? "Fixture" : "Jira"} ·{" "}
              {req.source.input.issue}
            </strong>
            <p>
              {req.source.selected
                ? "Confirmed security review · " + req.source.selected
                : "No mandatory review mapped"}
            </p>
            {req.source.input.amountField && (
              <small>
                Revised amount supplied by {req.source.input.amountField}.
                Refresh Context explorer to change this value.
              </small>
            )}
          </div>
        )}
        {req.scenario === "procurement" ? (
          <>
            {(["amount", "edited", "threshold"] as const).map((k, i) => (
              <label className="row" key={k}>
                {
                  [
                    "Requested amount ($)",
                    "Edited amount ($)",
                    "Review threshold ($)",
                  ][i]
                }
                <input
                  type="number"
                  min={1}
                  max={10000000}
                  disabled={k === "edited" && !!req.source?.input.amountField}
                  value={opts[k]}
                  onChange={(ev) => option(k, +ev.target.value)}
                />
              </label>
            ))}
            {(["security", "split", "self", "retry"] as const).map((k, i) => (
              <label key={k} className="row">
                {
                  [
                    "Require security review",
                    "Split read and commit",
                    "Allow self-approval",
                    "Allow fulfillment retry",
                  ][i]
                }
                <input
                  type="checkbox"
                  disabled={!!req.source && k === "security"}
                  checked={
                    req.source && k === "security"
                      ? !!req.source.selected
                      : opts[k]
                  }
                  onChange={(ev) => option(k, ev.target.checked)}
                />
              </label>
            ))}
          </>
        ) : (
          <>
            <label className="row">
              IT waits for equipment
              <input
                type="checkbox"
                checked={opts.circular}
                onChange={(ev) => option("circular", ev.target.checked)}
              />
            </label>
            <p>
              {cycles.cycles.length
                ? "Static cycle · Provision ↔ Equip"
                : "Order · " + cycles.order?.join(" → ")}
            </p>
          </>
        )}
        <label className="row">
          Maximum depth
          <input
            type="number"
            value={req.depth}
            min={0}
            max={64}
            onChange={(ev) => set({ ...req, depth: +ev.target.value })}
          />
        </label>
        <h4>Required at completion</h4>
        {req.rules.map((c, i) => (
          <button
            key={i}
            onClick={() =>
              set({ ...req, rules: req.rules.filter((x) => x !== c) })
            }
          >
            {c.field} {c.op} {String(c.value)} ×
          </button>
        ))}
        <div className="actions">
          <select
            aria-label="Variable"
            value={variable}
            onChange={(ev) => {
              pick(ev.target.value);
              operator("==");
              select(0);
            }}
          >
            {Object.keys(m.domains).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <select
            aria-label="Operator"
            value={op}
            onChange={(ev) => operator(ev.target.value as Clause["op"])}
          >
            {(typeof domains[0] === "number"
              ? ["==", "!=", "<", "<=", ">", ">="]
              : ["==", "!="]
            ).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Required value"
            value={index}
            onChange={(ev) => select(+ev.target.value)}
          >
            {domains.map((v, i) => (
              <option value={i} key={i}>
                {String(v)}
              </option>
            ))}
          </select>
          <button
            disabled={req.rules.length >= 4 || domains[index] === undefined}
            onClick={() =>
              set({
                ...req,
                rules: [
                  ...req.rules,
                  { field: variable, op, value: domains[index] },
                ],
              })
            }
          >
            Confirm condition
          </button>
        </div>
        <p>
          All confirmed conditions must hold together.
          {req.source?.pageVersion
            ? " Linked to page " +
              req.source.input.page +
              " v" +
              req.source.pageVersion
            : ""}
        </p>
      </section>
      {run && r && (
        <section className="pad">
          <h2>Last run · coverage</h2>
          <p>
            {r.exhaustive ? "Exhaustive search" : "Cut at " + r.cuts.join(", ")}{" "}
            · {r.bounds.states} state limit · depth {r.bounds.depth}
          </p>
          {run.model.policies.map((p) => (
            <div key={p.id}>
              {p.id}
              <code>{render(p.rule)}</code>
            </div>
          ))}
          <details>
            <summary>Actions and guards</summary>
            {run.model.actions.map((a) => (
              <code key={a.id}>
                {a.id} · {render(a.guard)} → {JSON.stringify(a.set)}
              </code>
            ))}
          </details>
          {[...run.model.assumptions, ...run.model.unknown].map((s) => (
            <p key={s}>{s}</p>
          ))}
        </section>
      )}
    </div>
  );
}
