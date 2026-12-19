import { useState, useEffect } from "react";
import {
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  UserRound,
  Wallet,
  Bot,
} from "lucide-react";
import type { Run } from "../../../src/backend/service.ts";
import { render, type State } from "../../../src/core/model.ts";
import type { Trace } from "../../../src/core/search.ts";
const names: Record<string, string> = {
  Approve: "Approve request",
  Edit: "Edit amount",
  Issue: "Issue purchase",
  Read: "Read approval",
  SelfApprove: "Self-approve",
  Retry: "Retry issuance",
  Review: "Security review",
  Identify: "Verify identity",
  Authorize: "Authorize hire",
  Provision: "Create account",
  Equip: "Assign equipment",
  Finish: "Close onboarding",
};
const policies: Record<string, string> = {
  CurrentApproval: "Stale authorization",
  CurrentSnapshot: "Obsolete snapshot",
  IndependentApproval: "Self-approval",
  SingleIssue: "Duplicate fulfillment",
  MandatoryReview: "Missing security review",
  ReadyBeforeFinish: "Premature closure",
  ConfirmedRule: "Custom rule failed",
  Completion: "Valid completion",
  Deadlock: "No progress possible",
};
const human = (key: string) =>
  key
    .replace(/[A-Z]/g, (c) => " " + c.toLowerCase())
    .replace(/^./, (c) => c.toUpperCase());
const value = (k: string, v: unknown) =>
  k === "approved" && v === 0
    ? "None"
    : k === "amount"
      ? "$" + Number(v).toLocaleString("en-US")
      : k === "approved"
        ? "Revision " + v
        : String(v);
function stateAt(w: Trace, n: number) {
  const s: State = { ...w.initial };
  for (const a of w.steps.slice(0, n))
    for (const c of a.changes) s[c.field] = c.to;
  return s;
}
export function Replay({
  run,
  repair,
}: {
  run: Pick<Run, "model" | "result" | "provenance" | "request">;
  repair?: (index: number) => void;
}) {
  const { model: m, result: r } = run;
  const traces = [
    ...r.findings,
    ...(r.deadlock ? [{ id: "Deadlock", ...r.deadlock }] : []),
    ...(!repair && r.completion ? [{ id: "Completion", ...r.completion }] : []),
  ];
  const [ix, choose] = useState(
    run.provenance?.selected
      ? Math.max(
          0,
          traces.findIndex((t) => t.id === "MandatoryReview"),
        )
      : 0,
  );
  const w =
    traces[ix] ?? (r.completion && { id: "Completion", ...r.completion });
  const total = w?.steps.length ?? 0;
  const [n, set] = useState(total),
    [playing, play] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (n === total) {
      play(false);
      return;
    }
    const timer = setTimeout(() => set(n + 1), 1250);
    return () => clearTimeout(timer);
  }, [n, playing, total]);
  if (!w)
    return (
      <section>
        No witness in this search. Inspect bounds and model coverage in
        Verification studio.
      </section>
    );
  function go(i: number) {
    play(false);
    set(i);
  }
  const current = stateAt(w, n),
    step = w.steps[n - 1],
    rule = m.policies.find((p) => p.id === w.id);
  const fail = w.id !== "Completion",
    atEnd = n === total;
  const actors = m.actors.filter((a) => w.steps.some((s) => s.actor === a));
  const summary =
    w.id === "CurrentApproval"
      ? "A " +
        value("amount", w.final.amount) +
        " purchase was issued on revision " +
        w.final.revision +
        " using approval from revision " +
        w.final.approved +
        "."
      : w.id === "MandatoryReview"
        ? "A " +
          value("amount", w.final.amount) +
          " purchase reached issuance without the required review. The threshold is " +
          value("amount", run.request.options.threshold) +
          "."
        : w.id === "Deadlock"
          ? "No modeled action can change this unfinished state."
          : rule
            ? render(rule.rule)
            : "A policy-preserving path reaches completion.";
  return (
    <>
      <div
        className={
          "notice " +
          (fail
            ? "danger"
            : r.exhaustive && !m.unknown.length
              ? "good"
              : "pending")
        }
      >
        <div className="symbol">{fail ? <CircleAlert /> : <CircleCheck />}</div>
        <div>
          <h3>{policies[w.id] ?? "Valid completion"}</h3>
          {summary}
        </div>
        {traces.length > 1 && (
          <select
            aria-label="Select finding"
            value={ix}
            onChange={(ev) => {
              const i = +ev.target.value;
              choose(i);
              go(traces[i].steps.length);
            }}
          >
            {traces.map((t, j) => (
              <option key={t.id} value={j}>
                {policies[t.id]}
              </option>
            ))}
          </select>
        )}
        {fail && repair && (
          <button onClick={() => repair(ix)}>
            Test repairs <ArrowRight />
          </button>
        )}
      </div>
      <div className="split">
        <section className="board">
          <div className="bar">
            <h3>Execution trace</h3>
            <small>
              {total} actions · {actors.length} actors
            </small>
          </div>
          <div className="scroll">
            <div
              className="lanes"
              style={{
                gridTemplateColumns:
                  "42px repeat(" +
                  Math.max(1, actors.length) +
                  ",minmax(120px,1fr))",
                minWidth: 42 + actors.length * 132,
              }}
            >
              <div />
              {actors.map((a, i) => {
                const Icon =
                  a === "Automation"
                    ? Bot
                    : a === "Finance"
                      ? Wallet
                      : UserRound;
                return (
                  <div key={a} className={"actor c" + i}>
                    <b>
                      <Icon />
                    </b>
                    {a}
                  </div>
                );
              })}
              {w.steps.map((s, i) => {
                const col = actors.indexOf(s.actor),
                  prev = i ? actors.indexOf(w.steps[i - 1].actor) : col;
                const after = stateAt(w, i + 1);
                return (
                  <div
                    key={i}
                    className={"track " + (i >= n ? "future" : "")}
                    style={{
                      gridColumn: "1 / -1",
                      gridTemplateColumns: "subgrid",
                    }}
                  >
                    <button
                      className={"num " + (i + 1 === n ? "active" : "")}
                      onClick={() => go(i + 1)}
                    >
                      {i + 1}
                    </button>
                    {i > 0 && (
                      <svg
                        className="connector"
                        preserveAspectRatio="none"
                        viewBox="0 0 100 100"
                        style={{ gridColumn: "2 / -1" }}
                      >
                        <path
                          vectorEffect="non-scaling-stroke"
                          d={
                            "M " +
                            ((prev + 0.5) * 100) / actors.length +
                            " 0 V 50 H " +
                            ((col + 0.5) * 100) / actors.length +
                            " V 100"
                          }
                        />
                      </svg>
                    )}
                    <button
                      className={
                        "event c" +
                        col +
                        (i + 1 === n ? " selected" : "") +
                        (fail && i === total - 1 ? " last" : "")
                      }
                      style={{ gridColumn: col + 2 }}
                      onClick={() => go(i + 1)}
                    >
                      <strong>{names[s.id]}</strong>
                      <span>
                        {s.id === "Approve"
                          ? value("amount", after.amount) +
                            " · Rev " +
                            after.revision
                          : s.id === "Edit"
                            ? value("amount", after.amount) +
                              " · Rev " +
                              after.revision
                            : s.id === "Issue"
                              ? "Approval · Rev " + after.approved
                              : s.changes[0]?.field + " → " + s.changes[0]?.to}
                      </span>
                    </button>
                  </div>
                );
              })}
              {!total && <p>Initial state</p>}
            </div>
          </div>
          <div className="controls">
            <button title="Reset" onClick={() => go(0)}>
              <RotateCcw />
            </button>
            <button title="Previous" disabled={!n} onClick={() => go(n - 1)}>
              <SkipBack />
            </button>
            <button
              className="primary"
              title={playing ? "Pause" : "Play"}
              onClick={() => {
                if (atEnd) set(0);
                play(!playing);
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button title="Next" disabled={atEnd} onClick={() => go(n + 1)}>
              <SkipForward />
            </button>
            <input
              aria-label="Replay step"
              type="range"
              min={0}
              max={total}
              value={n}
              onChange={(ev) => go(+ev.target.value)}
            />
            <small>
              Step {n} / {total}
            </small>
          </div>
        </section>
        <section className="inspect">
          <div className="bar">
            <h3>State inspector</h3>
            <small>Step {n}</small>
          </div>
          <div className="pad">
            <h3 aria-live="polite">
              {step ? names[step.id] : "Initial state"}
            </h3>
            {step && (
              <>
                <div className="sub">
                  <Check /> {step.actor} · Guard passed
                </div>
                <code>{render(step.guard)}</code>
              </>
            )}
            <h4>State variables</h4>
            {Object.keys(current).map((k) => {
              const change = step?.changes.find((x) => x.field === k);
              return (
                <div key={k} className={"row " + (change ? "changed" : "")}>
                  {k === "approved" ? "Approval" : human(k)}
                  <strong>
                    {change && (
                      <>
                        <s>{value(k, change.from)}</s> →{" "}
                      </>
                    )}
                    {value(k, current[k])}
                  </strong>
                </div>
              );
            })}
            {rule && (
              <>
                <h4>{atEnd ? "Violated policy" : "Policy under test"}</h4>
                <code className={atEnd ? "danger" : ""}>
                  {render(rule.rule)}
                </code>
              </>
            )}
            <small>
              {run.provenance?.key ?? "Example model"} · {w.id}
            </small>
          </div>
        </section>
      </div>
    </>
  );
}
