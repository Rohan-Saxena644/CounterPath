import { CircleCheck, CircleMinus, TriangleAlert } from "lucide-react";
import type {
  Context,
  SourceFailure,
  SourceStatus,
} from "../../../src/backend/context.ts";

const labels = {
  jira: "Jira work item",
  graph: "Teamwork Graph",
  workflows: "Jira workflows",
  policy: "Confluence page",
  amount: "Amount field",
};
type Source = keyof typeof labels;
function advice(source: Source, status: SourceStatus) {
  switch (status) {
    case "Available":
      return "";
    case "Not requested":
      return "Optional";
    case "Rate limited":
      return "Wait before refreshing.";
    case "Key changed":
      return "Use the current Jira key and import again.";
    case "Invalid amount":
      return "Select a visible numeric field with whole USD from 1 to 10,000,000.";
    case "Limited":
      return "Only the first results are shown.";
    case "No visible results":
      return source === "graph"
        ? "Check blocker direction and visibility. Jira REST links remain separate."
        : "No workflow definitions were returned for this project.";
    case "Query rejected":
      return "Graph returned errors. Check the curated query and its scope. Partial edges were discarded.";
    case "Not visible":
      return "Check the identifier and your access. The item may be hidden.";
    case "Access denied":
      switch (source) {
        case "workflows":
          return "Check workflow viewing permission. Manual modeling remains available.";
        case "graph":
          return "Check Graph access and the Jira issue scope. Inspect visible Jira REST links.";
        case "policy":
          return "Check Confluence installation and page permissions, or remove the page ID.";
        default:
          return "Check Jira consent and your permission to view the project and issue.";
      }
    case "Unavailable":
      return "Check source availability and refresh. No response details were retained.";
  }
}

// The resolver returns a closed status code, never an API error body.
export class ImportError extends Error {
  constructor(code: SourceFailure) {
    super("Jira work item · " + code + ". " + advice("jira", code));
  }
}

export function SourceChecks({ ctx }: { ctx: Context }) {
  return (
    <section className="source-checks" aria-label="Source access">
      <h4>
        {ctx.origin === "fixture"
          ? "Synthetic source checks"
          : "Source access at import"}
      </h4>
      <ul>
        {(Object.keys(labels) as Source[]).map((source) => {
          const status = ctx.checks[source];
          const ok = status === "Available",
            skip = status === "Not requested";
          const Icon = ok ? CircleCheck : skip ? CircleMinus : TriangleAlert;
          const hint = advice(source, status);
          return (
            <li
              key={source}
              className={ok ? "available" : skip ? "skipped" : "review"}
            >
              <Icon aria-hidden="true" />
              <div>
                <strong>{labels[source]}</strong>
                <span>{status}</span>
                {hint && <small>{hint}</small>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function WorkflowInspector({ ctx }: { ctx: Context }) {
  return (
    <details>
      <summary>
        Visible workflow definitions · {ctx.workflows?.length ?? 0}
      </summary>
      <p>
        Definitions are for inspection only. Confirm the modeled actions in
        Verification studio. The available actions on this work item depend on
        your permissions and its current status.
      </p>
      {ctx.workflows?.map((flow, index) => (
        <div key={index} className="scroll">
          <h4>{flow.name}</h4>
          <table>
            <thead>
              <tr>
                <th>Transition</th>
                <th>Validators returned</th>
                <th>Condition data</th>
              </tr>
            </thead>
            <tbody>
              {flow.transitions.map((t, i) => (
                <tr key={i}>
                  <td>{t.name}</td>
                  <td>{t.validators ?? "Unknown"}</td>
                  <td>{t.conditions ? "Present" : "None returned"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </details>
  );
}
