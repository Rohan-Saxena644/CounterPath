import { Replay } from "./Replay.tsx";
import { patch } from "../../../src/core/repairs.ts";
import { useState } from "react";
import { CircleCheck, TriangleAlert, ChevronRight } from "lucide-react";
import {
  originalRequest,
  type Request,
  type Run,
} from "../../../src/backend/service.ts";
export function Laboratory({
  run,
  focus,
  execute,
  busy,
}: {
  run: Run;
  focus: number;
  execute: (req: Request) => void;
  busy: boolean;
}) {
  if (run.applied) {
    const { original, name, changes, blocked } = run.applied;
    return (
      <section className="pad">
        <h2>{name}</h2>
        <p>
          Active sandbox model. The table compares the original to this version
          under identical bounds.
        </p>
        {changes.map((change) => (
          <code key={change}>{change}</code>
        ))}
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Check</th>
                <th>Original</th>
                <th>Active</th>
              </tr>
            </thead>
            <tbody>
              {[
                [
                  "Invariant checks",
                  original.classification,
                  run.result.classification,
                ],
                ["States", original.states, run.result.states],
                [
                  "Findings",
                  original.findings.join(", ") || "None observed",
                  run.result.findings.map((w) => w.id).join(", ") ||
                    "None observed",
                ],
                [
                  "Valid completion",
                  original.completion
                    ? "Reachable"
                    : original.exhaustive
                      ? "Unreachable"
                      : "Unknown",
                  run.result.completion
                    ? "Reachable"
                    : run.result.exhaustive
                      ? "Unreachable"
                      : "Unknown",
                ],
                ["Deadlocks found", original.deadlocks, run.result.deadlocks],
                [
                  "Stranded safe states",
                  original.stranded ?? "Unknown",
                  run.result.stranded ?? "Unknown",
                ],
              ].map(([check, before, after]) => (
                <tr key={check}>
                  <td>{check}</td>
                  <td>{before}</td>
                  <td>{after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Eliminated original witnesses · {blocked.join(", ") || "None"}</p>
        <button
          disabled={busy}
          onClick={() => execute(originalRequest(run.request))}
        >
          Run original model
        </button>
      </section>
    );
  }
  return <Candidates run={run} focus={focus} execute={execute} busy={busy} />;
}
function Candidates({
  run,
  focus,
  execute,
  busy,
}: {
  run: Run;
  focus: number;
  execute: (req: Request) => void;
  busy: boolean;
}) {
  const [index, choose] = useState(0);
  const [finding, pick] = useState(run.result.findings[focus] ? focus : 0);
  const [preview, view] = useState(false);
  const p = run.repairs[index],
    r = p.result,
    b = run.result;
  const original = b.findings[finding];
  const verdict =
    p.viable && run.model.unknown.length
      ? "Model checks pass with incomplete source coverage"
      : p.viable
        ? "Safe with progress in this sandbox"
        : !r.exhaustive
          ? "Incomplete search"
          : r.findings.length
            ? "Violations remain"
            : !r.completion
              ? "No valid completion"
              : r.deadlocks
                ? "Deadlock reachable"
                : "Some states cannot complete";
  if (preview)
    return (
      <>
        <section className="pad">
          <div className="row">
            <h3>Sandbox · {p.name}</h3>
            <button onClick={() => view(false)}>Back to comparison</button>
          </div>
          <p>
            {r.classification} · {r.states} states · {r.deadlocks} deadlocks.
            Header and export cover the original run and its comparisons.
          </p>
        </section>
        <Replay
          run={{
            model: patch(run.model, p.patches),
            result: r,
            provenance: run.provenance,
            request: run.request,
          }}
        />
      </>
    );
  return (
    <>
      <div className="notice pending">
        Sandbox comparison · Each candidate was explored again under the
        original bounds.{" "}
        {run.model.unknown.length ? "Source coverage is partial." : ""}
        {original && (
          <select
            aria-label="Original witness"
            value={finding}
            onChange={(ev) => pick(+ev.target.value)}
          >
            {b.findings.map((w, i) => (
              <option key={i} value={i}>
                {w.id}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="cards">
        <section className="pad">
          <h2>Candidate repairs</h2>
          {run.repairs.map((candidate, i) => (
            <button
              key={candidate.name}
              className={"candidate " + (index === i ? "active" : "")}
              onClick={() => choose(i)}
            >
              {candidate.viable && !run.model.unknown.length ? (
                <CircleCheck className="green" />
              ) : (
                <TriangleAlert className="orange" />
              )}
              <span>
                {candidate.name}
                <small>
                  {candidate.result.findings.length} violations ·{" "}
                  {candidate.result.deadlocks} deadlocks ·{" "}
                  {candidate.result.completion
                    ? "completion reachable"
                    : candidate.result.exhaustive
                      ? "no valid completion"
                      : "completion unknown"}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
          <p>
            Ranked by safety with progress, completeness, remaining failures,
            completion, deadlocks, blocked witnesses and patch size. Search
            covers the listed templates only.
          </p>
        </section>
        <section className="pad">
          <h2>{p.name}</h2>
          <div
            className={
              "notice " +
              (p.viable && !run.model.unknown.length ? "good" : "pending")
            }
          >
            {verdict}
          </div>
          {original && (
            <>
              <h4>
                Original witness ·{" "}
                {p.blocked.includes(original.id) ? "eliminated" : "still fails"}
              </h4>
              <p>
                {original.steps.map((s) => s.id).join(" → ") || "Initial state"}
              </p>
            </>
          )}
          {Object.entries({
            "Reachable states": [b.states, r.states],
            Findings: [b.findings.length, r.findings.length],
            Deadlocks: [b.deadlocks, r.deadlocks],
            "Safe states unable to finish": [
              b.stranded ?? "?",
              r.stranded ?? "?",
            ],
            "Completion path": [
              b.completion ? "Yes" : b.exhaustive ? "No" : "?",
              r.completion ? "Yes" : r.exhaustive ? "No" : "?",
            ],
          }).map(([k, v]) => (
            <div key={k} className="row">
              {k}
              <strong>{v.join(" → ")}</strong>
            </div>
          ))}
          <h4>Modified actions</h4>
          {p.changes.map((c) => (
            <code key={c}>{c}</code>
          ))}
          {p.added.length > 0 && <p>Newly observed · {p.added.join(", ")}</p>}
          {r.findings.map((w) => (
            <p key={w.id}>
              {w.id} · {w.steps.map((a) => a.id).join(" → ")}
            </p>
          ))}
          {r.completion && (
            <>
              <h4>Valid execution</h4>
              {r.completion.steps.map((s) => s.id).join(" → ")}
            </>
          )}
          {r.deadlock && (
            <p>
              Blocked after{" "}
              {r.deadlock.steps.map((s) => s.id).join(" → ") ||
                "initialization"}
            </p>
          )}
          <div className="actions">
            <button
              className="primary"
              disabled={busy}
              onClick={() => execute({ ...run.request, repair: p.name })}
            >
              Apply in sandbox
            </button>
            <button
              disabled={!r.findings.length && !r.completion && !r.deadlock}
              onClick={() => view(true)}
            >
              Replay candidate <ChevronRight />
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
