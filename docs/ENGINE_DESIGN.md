# Engine design

## Reachability

A node represents a complete assignment of domain values. A guarded action creates a directed edge. Search starts at the given initial assignment, including when it is already bad. src/core/search.ts sorts action IDs once, compiles predicates once and appends novel states to an array consumed by a monotone head index. The initial state is visited before any edge. The visited map key is JSON of the value vector in sorted schema order. Scalars are finite safe integers, booleans and bounded strings. Numeric zero and negative zero are semantically equal. JSON types distinguish a string numeral from an integer. No digest is used for state equality.

By induction every discovered state has a legal path. Conversely every enabled successor of every scanned state is either present, enqueued or explicitly accounted for by a limit. Closure without a cut gives exhaustive reachability. A FIFO queue removes states in nondecreasing edge distance. The first failure per policy therefore minimizes modeled action count in a complete unweighted run. The product makes no minimality claim for partial searches or real elapsed time.

Every state has one discovery parent and entering action. Reverse those references to recover a path. replay walks the submitted IDs from the initial state through the interpreter, rejects disabled steps, checks that earlier prefixes satisfy the selected invariant and requires its failure at the end. It reports pre/post differences. Tests also compare independently enumerated states.

## Progress

Edges remain in memory for a second search restricted to safe nodes. A path that traverses an invalid state can reach a valid-looking terminal. Using the ordinary predecessor tree alone could miss a longer valid route. The second BFS limits its own depth. A regression test merges a two-step unsafe prefix and a three-step safe prefix at the same state. At depth two there is no admissible completion witness.

After closure, reverse all safe edges and flood from every safe terminal. Safe states outside the flood have no safe continuation to completion. A two-state loop with no exit illustrates why this is stronger than counting deadlocks. No progress counts only when all enabled actions preserve state or no actions are enabled. The closed-world assumption excludes spontaneous external events. dependencies.ts separately computes Tarjan components and a topological order for acyclic inputs. The onboarding screen displays structural dependencies separately from reached states.

## Costs and alternatives

For V states, E generated edges, A actions, P policies, F fields and maximum predicate size L, search costs O(A log A + V(A + P)L + EF) plus replay and validation, assuming bounded scalar length and expected map operations. Stored states and keys cost O(VF), adjacency and reverse reachability cost O(V + E), discovery metadata costs O(V). Replay of d actions uses O(d(A + F + L)) including linear action lookup. One IR validation and compilation pass is needed per run. The expression node budget bounds validation, including finite membership checks.

Tarjan costs O(vertices + links) time and space with adjacency lists. Its recursive stack suits the small supplied dependency graphs. Search over K candidate patches runs K bounded checks sequentially plus original witness replay. Candidates retain summaries and traces, never the search graph.

DFS may use a smaller frontier but can discover long counterexamples first. Per-path copying duplicates long prefixes. Symbolic encodings could reduce memory on some domains. A simple read/write heuristic can discard an invariant-visible interleaving, so partial-order reduction is deliberately absent.
