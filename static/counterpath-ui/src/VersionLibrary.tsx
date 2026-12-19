import { useEffect, useState } from "react";
import { Archive, GitCompare, Save, Trash2, RefreshCw } from "lucide-react";
import { invoke, local } from "@transport";
import {
  days,
  limit,
  type VersionInfo,
} from "../../../src/backend/versions.ts";
import { stable, type Run } from "../../../src/backend/service.ts";
import { render, type Action } from "../../../src/core/model.ts";

async function openVersion(id: string) {
  const result = await invoke("versions", { op: "open", id });
  if (typeof result !== "object" || !("model" in result))
    throw Error("Unexpected version result");
  return result;
}
const showAction = (a: Action) =>
  a.actor +
  " · " +
  render(a.guard) +
  " → " +
  Object.entries(a.set)
    .map(([field, term]) => field + " = " + render(term))
    .join(", ");
function differences(a: Run, b: Run) {
  const fields = (run: Run) => {
    const m = run.model;
    return new Map<string, string>([
      ["Process", m.id],
      ["Depth bound", String(run.result.bounds.depth)],
      ["Interpretation", run.provenance?.selected || "No linked requirement"],
      [
        "Source",
        run.provenance
          ? run.provenance.origin +
            " · " +
            run.provenance.key +
            " · " +
            run.provenance.updated
          : "Example",
      ],
      [
        "Policy source",
        run.provenance?.page
          ? "Page " + run.provenance.page + " · v" + run.provenance.version
          : "None",
      ],
      ...Object.entries(m.initial).map(
        ([field, value]) =>
          ["Initial · " + field, stable(value)] as [string, string],
      ),
      ...Object.entries(m.domains).map(
        ([field, values]) =>
          ["Domain · " + field, stable(values)] as [string, string],
      ),
      ...m.actions.map(
        (action) =>
          ["Action · " + action.id, showAction(action)] as [string, string],
      ),
      ...m.policies.map(
        (policy) =>
          [
            "Rule · " + policy.id,
            "v" + policy.version + " " + render(policy.rule),
          ] as [string, string],
      ),
      ["Completion", render(m.complete)],
      ["Coverage gaps", m.unknown.join(" · ") || "None declared"],
    ]);
  };
  const before = fields(a),
    after = fields(b);
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter((k) => before.get(k) !== after.get(k))
    .map((k) => [k, before.get(k) ?? "Absent", after.get(k) ?? "Absent"]);
}
function Comparison({ saved, current }: { saved: Run; current: Run }) {
  const completion = (r: Run) =>
    r.result.completion
      ? "Reachable"
      : r.result.exhaustive
        ? "Unreachable"
        : "Unknown";
  const failures = (r: Run) =>
    r.result.findings.map((f) => f.id).join(", ") || "None observed";
  const changes = differences(saved, current);
  return (
    <div className="comparison">
      <h3>Saved vs. active model</h3>
      <p>
        Opened versions run again under their saved bounds. Different scenarios
        or search limits can change which failures are visible.
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Check</th>
              <th>Saved · {saved.digest.slice(0, 8)}</th>
              <th>Active · {current.digest.slice(0, 8)}</th>
            </tr>
          </thead>
          <tbody>
            {[
              [
                "Repair",
                saved.applied?.name ?? "Original",
                current.applied?.name ?? "Original",
              ],
              [
                "Invariant checks",
                saved.result.classification,
                current.result.classification,
              ],
              [
                "Exhaustive",
                String(saved.result.exhaustive),
                String(current.result.exhaustive),
              ],
              ["Explored states", saved.result.states, current.result.states],
              ["Violations", failures(saved), failures(current)],
              ["Valid completion", completion(saved), completion(current)],
              [
                "Deadlocks found",
                saved.result.deadlocks,
                current.result.deadlocks,
              ],
              [
                "Stranded safe states",
                saved.result.stranded ?? "Unknown",
                current.result.stranded ?? "Unknown",
              ],
              ...changes,
            ].map(([label, a, b]) => (
              <tr key={label} className={a === b ? "" : "changed"}>
                <th scope="row">{label}</th>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VersionLibrary({
  run,
  busy,
  stale,
  task,
  activate,
}: {
  run: Run;
  busy: boolean;
  stale: boolean;
  task: (fn: () => Promise<void>, failure?: string) => Promise<void>;
  activate: (r: Run) => void;
}) {
  const [versions, setVersions] = useState<VersionInfo[]>([]);
  const [message, notify] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState("");
  const [comparison, compare] = useState<Run>();
  const list = async () => {
    const rows = await invoke("versions", { op: "list" });
    if (!Array.isArray(rows)) throw Error("Unexpected library result");
    return rows;
  };
  useEffect(() => {
    let live = true;
    list()
      .then((rows) => {
        if (live) {
          setVersions(rows);
          notify("");
        }
      })
      .catch(() => {
        if (live)
          notify("Storage unavailable. You can still download a JSON export.");
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);
  function act(fn: () => Promise<void>) {
    setPending("");
    compare(undefined);
    notify("");
    return task(
      fn,
      local
        ? "Version unavailable. Enable browser storage and reload the matching fixture in Context explorer."
        : "Version unavailable. Check storage access and refresh any changed sources.",
    );
  }
  function save() {
    return act(async () => {
      const entry = await invoke("versions", {
        op: "save",
        request: run.request,
        digest: run.digest,
      });
      if (typeof entry !== "object" || Array.isArray(entry) || "model" in entry)
        throw Error("Unexpected save result");
      if ("full" in entry) {
        notify(
          "Library full. Delete an existing version before saving another.",
        );
        return;
      }
      setVersions((rows) => [entry, ...rows.filter((r) => r.id !== entry.id)]);
      notify(
        "Saved version " +
          entry.id.slice(0, 10) +
          ". Repeated saves keep the original date.",
      );
    });
  }
  return (
    <section className="pad library">
      <div className="library-heading">
        <h2>
          <Archive /> Saved versions
        </h2>
        <div className="actions">
          <button
            disabled={busy || loading}
            aria-label="Refresh versions"
            onClick={() => act(async () => setVersions(await list()))}
          >
            <RefreshCw />
          </button>
          <button
            disabled={busy || stale || loading}
            className="primary"
            onClick={save}
          >
            <Save /> Save version
          </button>
        </div>
      </div>
      <p>
        {local ? "This browser" : "Private to your Forge account"} ·{" "}
        {versions.length} of {limit} versions · {days} days. Saving retains
        inputs, source identifiers and a result summary.{" "}
        {local
          ? "Reopen fixtures with the matching sample loaded."
          : "Connected versions require fresh access to reopen."}
      </p>
      {stale && (
        <small>Run verification before saving the changed inputs.</small>
      )}
      <div role="status">{loading ? "Loading versions…" : message}</div>
      {!loading && !versions.length && !message && (
        <p>
          No saved versions. Save the active run to compare it with a repair
          later.
        </p>
      )}
      {versions.map((v) => (
        <div className="library-entry" key={v.id}>
          <div>
            <strong>
              {v.example
                ? (v.example.scenario === "procurement"
                    ? "Procurement"
                    : "Onboarding") +
                  " · " +
                  (v.example.repair ?? "Original")
                : v.origin === "fixture"
                  ? "Context fixture"
                  : "Connected model"}
            </strong>
            <small>
              {v.id.slice(0, 10)} · {new Date(v.created).toLocaleString()}
            </small>
            {v.example && (
              <small>
                {v.example.summary.states} states ·{" "}
                {v.example.summary.findings.length} violations ·{" "}
                {v.example.summary.deadlocks} deadlocks
              </small>
            )}
          </div>
          {pending === v.id ? (
            <div className="actions">
              <b>Delete this version?</b>
              <button onClick={() => setPending("")}>Cancel</button>
              <button
                className="danger"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    if (
                      (await invoke("versions", { op: "delete", id: v.id })) !==
                      true
                    )
                      throw Error("Delete failed");
                    setVersions((rows) =>
                      rows.filter((row) => row.id !== v.id),
                    );
                    notify("Deleted saved version.");
                  })
                }
              >
                Confirm delete
              </button>
            </div>
          ) : (
            <div className="actions">
              <button
                disabled={busy}
                onClick={() =>
                  act(async () => activate(await openVersion(v.id)))
                }
              >
                Open and rerun
              </button>
              <button
                disabled={busy || stale}
                onClick={() =>
                  act(async () => {
                    if (run.provenance) {
                      const fresh = await invoke("verify", run.request);
                      if (fresh.digest !== run.digest)
                        throw Error("Refresh sources");
                    }
                    compare(await openVersion(v.id));
                  })
                }
              >
                <GitCompare /> Compare
              </button>
              <button
                disabled={busy}
                aria-label={"Delete version " + v.id.slice(0, 10)}
                onClick={() => setPending(v.id)}
              >
                <Trash2 />
              </button>
            </div>
          )}
        </div>
      ))}
      {comparison && <Comparison saved={comparison} current={run} />}
    </section>
  );
}
