import { VersionLibrary } from "./VersionLibrary.tsx";
import { Measurements } from "./Measurements.tsx";
import { ArrowRight } from "lucide-react";
import { Studio } from "./Studio.tsx";
import { ImportError } from "./SourceChecks.tsx";
import { Explorer } from "./Explorer.tsx";
import { Replay } from "./Replay.tsx";
import type { Context } from "../../../src/backend/context.ts";
import { Laboratory } from "./Laboratory.tsx";
import { report } from "../../../src/backend/evidence.ts";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import {
  Boxes,
  ChevronDown,
  ChevronRight,
  Download,
  FileCheck2,
  FlaskConical,
  GitFork,
  Network,
  Play,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Users,
  Database,
  LockKeyhole,
} from "lucide-react";
import { invoke, local } from "@transport";
import {
  example,
  originalRequest,
  type Request,
  type Run,
} from "../../../src/backend/service.ts";
import "./style.css";
const tabs = [
  "Overview",
  "Context explorer",
  "Verification studio",
  "Witness replay",
  "Repair laboratory",
  "Evidence center",
];
const icons = [Boxes, Network, FlaskConical, GitFork, ShieldCheck, FileCheck2];
const titles = {
  procurement: "Procurement authorization",
  onboarding: "Employee onboarding",
};
const labels = {
  VIOLATION_FOUND: "Violation found",
  VERIFIED_WITHIN_MODEL: "Verified within model",
  INCONCLUSIVE: "Inconclusive",
  NO_VIOLATION_UP_TO_BOUND: "No violation up to bound",
};
const findingCount = (n: number) => n + (n === 1 ? " finding" : " findings");
function save(file: string, data: string) {
  const url = URL.createObjectURL(
    new Blob([data], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function App() {
  const [tab, open] = useState(3),
    [req, set] = useState<Request>(example),
    [history, record] = useState<Run[]>([]);
  const [focus, setFocus] = useState(0);
  const [ctx, show] = useState<Context>();
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  const run = history[0],
    r = run?.result;
  const repairNotes = run?.applied
    ? [
        r.findings.length && "Violations remain.",
        r.deadlocks && "Progress blocked. A reachable deadlock remains.",
        !r.deadlocks &&
          r.stranded &&
          "Some safe states cannot reach completion.",
        !r.exhaustive && "Incomplete exploration.",
        r.exhaustive && !r.completion && "No valid completion.",
        run.model.unknown.length &&
          "Partial coverage. Review missing behavior.",
      ].filter(Boolean)
    : [];
  const stale = JSON.stringify(run?.request) !== JSON.stringify(req);
  function clearConnected() {
    show(undefined);
    set((input) => (input.source ? example : input));
    record((h) => h.filter((x) => !x.provenance));
  }
  async function task(fn: () => Promise<void>, failure?: string) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch (error) {
      clearConnected();
      warn(
        error instanceof ImportError
          ? error.message
          : (failure ??
              "Request failed. Check amounts, rule types and source permissions. Refresh changed context before retrying."),
      );
    } finally {
      wait(false);
    }
  }
  async function exportRun(text = false) {
    await task(async () => {
      if (run.request.source) {
        const fresh = await invoke("verify", run.request);
        if (
          fresh.digest !== run.digest ||
          fresh.provenance?.id !== run.provenance?.id
        )
          throw Error();
      }
      if (text) save("counterpath.txt", report(run));
      else save("counterpath.json", JSON.stringify(run, null, 2));
    });
  }
  function activate(res: Run, dest = 3) {
    record((h) => [res, ...h.filter((x) => !x.provenance)].slice(0, 8));
    setFocus(0);
    set(res.request);
    open(dest);
  }
  function execute(input = req, dest = 3) {
    return task(async () => {
      const res = await invoke("verify", input);
      activate(res, dest);
    });
  }
  useEffect(() => {
    void execute();
  }, []);
  function switchTo(scenario: Request["scenario"]) {
    show(undefined);
    void execute({ ...example, scenario }, 2);
  }
  return (
    <div className="app">
      <aside>
        <div className="logo">
          <span>
            <GitFork />
          </span>
          Counterpath
        </div>
        <h4>Workspace</h4>
        {tabs.map((t, i) => {
          const Icon = icons[i];
          return (
            <button
              key={t}
              disabled={busy}
              className={tab === i ? "active" : ""}
              aria-current={tab === i ? "page" : undefined}
              onClick={() => open(i)}
            >
              <Icon />
              {t}
            </button>
          );
        })}
        <div className="foot">
          <Database />
          <div>
            <b>{local ? "Local preview" : "Forge workspace"}</b>
            <small>{local ? "Examples only" : "Jira · Read only"}</small>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <span>Workspace</span>
          <ChevronRight />
          {tabs[tab]}
          <div className="grow" />
          <button disabled={!run || busy} onClick={() => exportRun()}>
            <Download /> Export evidence
          </button>
        </header>
        <article>
          <div className="heading">
            <div>
              <div className="eyebrow">
                {req.source
                  ? (req.source.origin === "fixture"
                      ? "Synthetic fixture · "
                      : "Connected model · ") + req.source.input.issue
                  : "Example process"}
              </div>
              <label className="title">
                {titles[req.scenario]} <ChevronDown />
                <select
                  disabled={busy}
                  aria-label="Process"
                  value={req.scenario}
                  onChange={(ev) =>
                    switchTo(ev.target.value as Request["scenario"])
                  }
                >
                  {Object.entries(titles).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="actions">
              <button disabled={busy} onClick={() => open(2)}>
                <SlidersHorizontal /> Configure
              </button>
              <button
                disabled={busy}
                className="primary"
                onClick={() => execute()}
              >
                <Play />
                {busy ? "Working…" : "Run verification"}
              </button>
            </div>
          </div>
          {error && (
            <p role="alert" className="notice danger">
              {error}
            </p>
          )}
          {stale && run && (
            <p className="notice pending">
              Inputs changed. Results and exports still refer to the last run.
            </p>
          )}
          {run?.applied && (
            <section
              className={
                "notice " +
                (r.findings.length
                  ? "danger"
                  : repairNotes.length
                    ? "pending"
                    : "good")
              }
            >
              <div>
                <strong>Active sandbox · {run.applied.name}</strong>
                <div>
                  {repairNotes.join(" ") ||
                    "All invariants hold and valid completion is reachable."}
                </div>
              </div>
              <button
                disabled={busy}
                onClick={() => execute(originalRequest(run.request))}
              >
                Run original model
              </button>
            </section>
          )}
          {r && (
            <div className="metrics" aria-live="polite">
              <div
                className={
                  r.findings.length
                    ? "red"
                    : r.exhaustive &&
                        !run.model.unknown.length &&
                        !!r.completion &&
                        !r.deadlocks &&
                        r.stranded === 0
                      ? "green"
                      : "orange"
                }
              >
                <small>Invariant checks</small>
                <b>
                  <i />
                  {labels[r.classification]}
                </b>
              </div>
              {Object.entries({
                "States explored": r.states,
                Transitions: r.transitions,
                "Valid completion": r.completion
                  ? "Reachable"
                  : r.exhaustive
                    ? "Unreachable"
                    : "Unknown",
                Deadlocks: r.deadlocks,
                "Engine time": run.ms.toFixed(2) + " ms",
              }).map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          )}
          {tab === 3 && run?.withoutReview && (
            <section className="mapping">
              <div>
                <strong>
                  {run.provenance?.origin === "fixture"
                    ? "Fixture"
                    : "Confirmed mapping"}{" "}
                  · security review
                </strong>
                <small>
                  {run.provenance?.selected} · threshold $
                  {run.request.options.threshold.toLocaleString("en-US")}
                </small>
              </div>
              <div>
                <small>Without requirement</small>
                <strong>
                  {run.withoutReview.states} states ·{" "}
                  {findingCount(run.withoutReview.findings.length)}
                </strong>
              </div>
              <ArrowRight />
              <div>
                <small>With requirement</small>
                <strong>
                  {r.states} states · {findingCount(r.findings.length)}
                </strong>
              </div>
              {(!run.withoutReview.exhaustive || !r.exhaustive) && (
                <small>Partial search</small>
              )}
            </section>
          )}
          {tab === 0 && (
            <>
              <h2>Try an example process</h2>
              <p>
                Choose a model, run verification, step through a witness and
                test a repair.
              </p>
              <div className="cards">
                {Object.entries(titles).map(([k, v]) => (
                  <section key={k} className="pad">
                    {k === "procurement" ? <ShoppingBag /> : <Users />}
                    <h2>{v}</h2>
                    <p>
                      {k === "procurement"
                        ? "Can a purchase use an obsolete approval?"
                        : "Can IT and Facilities wait on each other?"}
                    </p>
                    <button onClick={() => switchTo(k as Request["scenario"])}>
                      Open example <ArrowRight />
                    </button>
                  </section>
                ))}
              </div>
            </>
          )}
          {tab === 1 && (
            <Explorer
              ctx={ctx}
              show={(next) => (next ? show(next) : clearConnected())}
              run={run}
              busy={busy}
              task={task}
              open={open}
              set={set}
            />
          )}
          {tab === 2 && (
            <Studio req={req} run={run} set={set} key={req.scenario} />
          )}
          {run && tab === 3 && (
            <Replay
              key={run.created}
              run={run}
              repair={
                run.applied
                  ? undefined
                  : (i) => {
                      setFocus(i);
                      open(4);
                    }
              }
            />
          )}
          {tab === 4 && run && (
            <Laboratory
              run={run}
              key={run.created}
              focus={focus}
              execute={execute}
              busy={busy}
            />
          )}
          {tab === 5 && run && (
            <VersionLibrary
              run={run}
              key={run.created}
              busy={busy}
              stale={stale}
              task={task}
              activate={activate}
            />
          )}
          {(tab === 5 || tab === 0) && (
            <section className="pad">
              <h2>Recent runs</h2>
              <p>
                Up to eight runs this session. Connected models refresh on
                selection.
              </p>
              {history.map((h, i) => (
                <button
                  className="row"
                  disabled={busy}
                  key={i}
                  onClick={() => {
                    if (h.request.source) {
                      void execute(h.request);
                      return;
                    }
                    setFocus(0);
                    set(h.request);
                    record([h, ...history.filter((a) => a !== h)]);
                    open(3);
                  }}
                >
                  {h.id.slice(0, 10)} ·{" "}
                  {h.provenance?.origin === "fixture" ? "Fixture · " : ""}
                  {h.provenance?.key ?? "Example"} · {h.model.id} ·{" "}
                  {h.applied ? h.applied.name + " · " : ""}
                  {labels[h.result.classification]}
                  <ChevronRight />
                </button>
              ))}
              {tab === 5 && run && (
                <>
                  <Measurements />
                  <details>
                    <summary>Model and evidence</summary>
                    <pre>{JSON.stringify(run, null, 2)}</pre>
                  </details>
                  <div className="actions">
                    <button disabled={busy} onClick={() => exportRun(true)}>
                      Download report
                    </button>
                    <button
                      disabled={busy || !!req.source}
                      onClick={() =>
                        task(async () => {
                          await invoke("save", req);
                          warn("Pinned example inputs.");
                        })
                      }
                    >
                      Pin example inputs
                    </button>
                    <button
                      onClick={() =>
                        task(async () => {
                          const s = await invoke("restore", {});
                          if (s) {
                            set(s);
                            open(2);
                          } else warn("No example pinned.");
                        })
                      }
                    >
                      Load pinned inputs
                    </button>
                    <button
                      onClick={() =>
                        task(async () => {
                          await invoke("delete", {});
                          warn("Example unpinned.");
                        })
                      }
                    >
                      Unpin example
                    </button>
                  </div>
                </>
              )}
            </section>
          )}
          {run && (
            <footer>
              <LockKeyhole /> Sandbox only ·{" "}
              {r.exhaustive
                ? "All reachable states explored"
                : "Incomplete exploration"}{" "}
              ·{" "}
              {run.model.unknown.length
                ? "Partial model coverage"
                : "Explicit model assumptions apply"}
              <div className="grow" /> Run {run.id.slice(0, 10)}
            </footer>
          )}
        </article>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
