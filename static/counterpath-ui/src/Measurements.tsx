import measurements from "../../../benchmarks/results.json";
export function Measurements() {
  return (
    <details>
      <summary>Local benchmark results · engine {measurements.version}</summary>
      <p>
        Measured on {measurements.cpu} running Node {measurements.node}. Times
        exclude Forge, APIs and rendering. Stress trials skip the reference.
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Model",
                "States",
                "Edges",
                "BFS median",
                "Reference",
                "Trials",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {measurements.rows.map((row) => (
              <tr key={row.name}>
                <td>{row.name}</td>
                <td>{row.states.toLocaleString("en-US")}</td>
                <td>{row.transitions.toLocaleString("en-US")}</td>
                <td>{row.optimized.median.toFixed(3)} ms</td>
                <td>
                  {row.reference
                    ? row.reference.median.toFixed(3) + " ms"
                    : "Skipped"}
                </td>
                <td>{row.optimized.samples.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
