import {
  SourceChecks,
  WorkflowInspector,
  ImportError,
} from "./SourceChecks.tsx";
import { useState } from "react";
import { RefreshCw, GitFork } from "lucide-react";
import { invoke, local, loadSample } from "@transport";
import {
  example,
  type Request,
  type Run,
} from "../../../src/backend/service.ts";
import { render } from "../../../src/core/model.ts";
import {
  binding,
  identity,
  type Context,
  query,
} from "../../../src/backend/context.ts";
export function Explorer({
  ctx,
  show,
  run,
  busy,
  task,
  open,
  set,
}: {
  ctx?: Context;
  show: (c?: Context) => void;
  run?: Run;
  busy: boolean;
  task: (fn: () => Promise<void>) => Promise<void>;
  open: (i: number) => void;
  set: (req: Request) => void;
}) {
  const [index, select] = useState(0),
    [field, pick] = useState(run?.model.actors[0] ?? "");
  const [issue, key] = useState(ctx?.input.issue ?? ""),
    [page, pageId] = useState(ctx?.input.page ?? "");
  const [amountField, changeField] = useState(ctx?.input.amountField ?? "");
  const [variant, changeVariant] = useState(
    ctx?.origin === "fixture" ? ctx.updated.slice("fixture-".length) : "review",
  );
  const links = ctx?.links ?? [];
  const fixture = ctx?.origin === "fixture";
  const input = { issue, page, ...(amountField ? { amountField } : {}) };
  let invalid = false;
  if (!local && issue) {
    try {
      query(input);
    } catch {
      invalid = true;
    }
  }
  function load() {
    return task(async () => {
      show(undefined);
      const c = local
        ? await loadSample(variant)
        : await invoke("context", input);
      if ("failure" in c) throw new ImportError(c.failure);
      show(c);
      set(example);
      pick("");
      select(0);
    });
  }
  function confirm(withReview: boolean) {
    if (!ctx) return;
    set({
      ...example,
      options: {
        ...example.options,
        edited: ctx.amount ?? example.options.edited,
        security: withReview,
      },
      source: binding(ctx, withReview ? links[index] : undefined),
    });
    open(2);
  }
  const changed =
    ctx &&
    (local
      ? ctx.updated !== "fixture-" + variant
      : issue !== ctx.input.issue ||
        page !== ctx.input.page ||
        amountField !== (ctx.input.amountField ?? ""));
  const unavailable =
    !!ctx &&
    ((!!ctx.input.page && !ctx.policy) ||
      (!!ctx.input.amountField && ctx.amount === null));

  return (
    <section className="pad">
      <h2>{local ? "Explore sample context" : "Connected context"}</h2>
      <p>
        {local
          ? "Synthetic Jira, Graph and Confluence responses. No Atlassian site is contacted. Load a snapshot, choose a relationship and confirm its meaning."
          : "Read one accessible work item. Optionally bind a numeric Jira field as the revised amount in whole USD. Refreshing clears the mapping."}
      </p>
      <div className="actions source-fields">
        {local ? (
          <label>
            Fixture snapshot
            <select
              disabled={busy}
              aria-label="Fixture snapshot"
              value={variant}
              onChange={(ev) => changeVariant(ev.target.value)}
            >
              <option value="review">Review linked · $24,000</option>
              <option value="below">Below threshold · $12,000</option>
              <option value="removed">Review removed · $24,000</option>
              <option value="rest">Graph access denied · $24,000</option>
            </select>
          </label>
        ) : (
          <>
            <label>
              Jira key
              <input
                disabled={busy}
                placeholder="BUY-1"
                value={issue}
                maxLength={43}
                onChange={(ev) => key(ev.target.value.trim().toUpperCase())}
              />
            </label>
            <label>
              Policy page ID
              <input
                disabled={busy}
                placeholder="Optional"
                value={page}
                maxLength={19}
                onChange={(ev) => pageId(ev.target.value.trim())}
              />
            </label>
            <label>
              Revised amount field
              <input
                disabled={busy}
                placeholder="customfield_10001"
                value={amountField}
                maxLength={28}
                onChange={(ev) => changeField(ev.target.value.trim())}
              />
            </label>
          </>
        )}
        <button
          className="primary"
          disabled={busy || invalid || (!local && !issue)}
          onClick={load}
        >
          <RefreshCw />
          {local ? "Load sample" : "Import / refresh"}
        </button>
      </div>
      {invalid && (
        <p role="alert">
          Enter a Jira key such as BUY-1. Use digits for a page ID and
          customfield_ followed by digits for an amount field. Both are
          optional.
        </p>
      )}
      {changed && (
        <p role="status">Load the new selection before confirming a mapping.</p>
      )}
      {ctx && !changed && (
        <>
          <h3>
            {fixture ? "Fixture · " : ""}
            {ctx.key} · {ctx.title}
          </h3>
          <p>
            {ctx.type} · {ctx.status} · {ctx.assignee ?? "Unassigned"} ·{" "}
            {ctx.retrieved}
          </p>
          <SourceChecks ctx={ctx} />
          {ctx.input.amountField && ctx.amount !== null && (
            <p className="field-note">
              {fixture ? "Sample value" : "Jira value"} ·{" "}
              {ctx.input.amountField} → Edited amount{" "}
              <strong>${ctx.amount.toLocaleString("en-US")}</strong>
            </p>
          )}
          {ctx.policy && (
            <div className="policy-note">
              <strong>
                {fixture ? "Sample policy" : "Confluence"} · {ctx.policy.title}{" "}
                · v{ctx.policy.version}
              </strong>
              <p>{ctx.policy.excerpt}</p>
            </div>
          )}
          <div className="cards">
            <div>
              <h4>{fixture ? "Sample" : "Observed"} relationships</h4>
              <div className="tree">
                <strong>{ctx.key}</strong>
                {links.map((l, i) => (
                  <button
                    key={i}
                    aria-pressed={i === index}
                    className={i === index ? "active" : ""}
                    onClick={() => select(i)}
                  >
                    <GitFork />
                    <span>
                      {l.title}
                      <small>
                        {fixture ? "Fixture · " : ""}
                        {l.source} · {l.relation}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h4>Inspector</h4>
              {links[index] && (
                <p>
                  {identity(links[index])} · {links[index].title}
                </p>
              )}
              <p>
                Which requirement should Counterpath test? Only select a
                security review you recognize. You can adjust the threshold in
                Studio.
              </p>
              {unavailable && (
                <p role="alert">
                  A requested source is unavailable. Clear it or refresh before
                  confirming.
                </p>
              )}
              <div className="actions">
                <button
                  className="primary"
                  disabled={busy || unavailable || !links[index]}
                  onClick={() => confirm(true)}
                >
                  Require selected review
                </button>
                <button
                  disabled={busy || unavailable}
                  onClick={() => confirm(false)}
                >
                  Model without review
                </button>
              </div>
            </div>
          </div>
          <p>
            Current transitions · {ctx.transitions.join(", ") || "None visible"}
          </p>
          <WorkflowInspector ctx={ctx} />
          {ctx.warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </>
      )}
      {!ctx && run && !run.provenance && (
        <>
          <h4>Example · modeled roles</h4>
          <div className="actions">
            {run.model.actors.map((a) => (
              <button key={a} onClick={() => pick(a)}>
                {a}
              </button>
            ))}
          </div>
          {run.model.actions
            .filter((a) => a.actor === field)
            .map((a) => (
              <code key={a.id}>
                {a.id} · {render(a.guard)}
              </code>
            ))}
        </>
      )}
    </section>
  );
}
