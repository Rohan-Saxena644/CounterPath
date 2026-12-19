# Learning Counterpath from one failing purchase

Start with `npm run example`. Find the first step whose changes include issued. Then compare approved and revision in the final state. You have just inspected a counterexample. The useful engineering question is how to discover that sequence without supplying it to the program.

## Follow the code

Read src/core/model.ts, scenarios.ts and search.ts in that order. Then open benchmarks/reference.ts and tests/engine.test.ts. After the graph search makes sense, continue with repairs.ts, src/backend/service.ts and static/counterpath-ui/src/Replay.tsx. Each path below identifies the file and function to inspect.

### 1. Import context

Explorer.tsx accepts a Jira key, optional page ID and optional numeric field ID for the revised amount. The Vite configuration resolves @transport to local.ts or forge.ts. Preview mode permits only the synthetic DEMO-1 fixture. The local transport feeds four scenarios through the real normalization code. The intended hosted path calls Bridge invoke, a message from the embedded page to the function defined by the global page resolver. src/index.ts binds that operation to handle. Each invocation must work in a fresh process. There is no session cache in the serverless function.

handle obtains a trusted account ID from the resolver boundary. It validates the exact keys, then discover in src/backend/context.ts requests the issue in user context. The numeric ID and trusted tenant identifier form a Graph ARI. A Graph scope limits the object type the app can request. The user's access and administrator settings still matter. Jira REST, graph blockers and Confluence policy text have distinct origins. Optional failures produce explicit warnings. Never interpret an empty filtered answer as proof that no dependency exists.

In SourceChecks.tsx, read the five statuses from discover. An HTTP denial leaves no usable information for that read. A Graph response can include both errors and data, so the adapter discards all affected edges. A successful empty result can also reflect filtering. Compare those paths in tests/context.test.ts. The resolver treats an SDK authentication challenge separately so Forge can initiate consent. The mocked boundary test confirms error propagation only. tests/connected-ui.test.ts replaces Bridge and checks that a failed refresh clears earlier connected state.

### 2. Compile a model

A normalized relationship has a source, ID, title and relation. It does not define a transition. Selecting one as a mandatory review records its identity. A new verification fetches context again. buildModel checks that the link is still visible and that the issue and page versions match. It adds Review and MandatoryReview to procurement when confirmed. Above the chosen threshold, a completion must have reviewed set to true. No link automatically authorizes a purchase.

Compare reviewComparison in service.ts with execute. The former reruns the model without the confirmed review mapping while holding prices, rules and search limits fixed. The latter measures the primary search separately. At $24,000 adding the policy exposes another violation. At $12,000 the same requirement increases reachable states without producing an additional violation. The review action can still run voluntarily below the threshold.

Try the mocked change in tests/context.test.ts. The same observed relationship yields different checks depending on confirmation. A revoked relationship rejects the old selection. Page text is displayed as untrusted reference data. A confirmed Studio comparison becomes a separate completion implication. A project workflow definition can contain rules outside the supported grammar. Such gaps prevent a clean hosted search from receiving an unqualified verified result.

### 3. Execute the finite checker

Think of a state as one row of a table. The model names the allowed values for each column. A boolean has two values. Revision has two values and approval has three, including absent. A naive table of just those three columns already has 12 rows. Only the initial row and rows reached through enabled actions matter.

|Concept|Worked example and implementation|Cost and tradeoff|
|---|---|---|
|Finite model|scenarios.ts makes revision 1 or 2. validateModel checks the initial row and every possible copied value.|The domain product bounds states. Explicit finite lists make checks simple but exclude arbitrary new entities.|
|Typed predicates|model.ts compiles issued implies approved equals revision. The antecedent false makes the predicate true.|Compilation and worst-case evaluation are linear in AST size. Closures reduce repeated dispatch.|
|Atomic interleaving|update reads all old values before writing a new state. Approve then Edit differs from Edit then Approve.|Each copy costs O(F) for F fields. Interleaving count can grow factorially.|
|Stale cache|Read caches 1, Edit advances to 2 and Issue uses cached presence.|A new three-value field can triple the state bound. Without it the two reads might merge.|
|Explicit-state BFS|search.ts verify scans the array from index zero. Every depth-one state is considered before depth two.|O(V + E) for a materialized graph. Generating it adds predicate tests and state copies. BFS retains a wide frontier.|
|Canonicalization|The state with revision and issued inserted in either order has one sorted schema vector.|Sorting field names once costs O(F log F). Each subsequent encoding takes O(F) with bounded scalars.|
|Exact equality|Map compares complete JSON vector strings. An internal hash collision still requires key equality.|More memory than storing a small digest alone. Avoids false merges from digest-only equality.|
|Explosion|Ten independent one-use tasks yield 1,024 reachable subsets but 3,628,800 full schedules.|Visited-state merging helps when order no longer affects future behavior. A history field can prevent convergence.|
|Bounded search|Depth one sees neither a completed valid purchase nor stale issuance.|Bounds control cost. A cut can leave an undiscovered failure, so keep the incomplete classification.|

V is the number of reached states. E counts generated transitions including duplicates. With A candidate actions per state, even a sparse graph may evaluate VA guards. The implementation also checks every invariant at every scanned state, including state zero. See ENGINE_DESIGN.md for the full bound.

### 4. Reconstruct the first failure

The initial state has no predecessor. At depth one BFS can approve revision 1 or edit to revision 2. After approval and edit the engine reaches a state with approved 1 and revision 2. That is still legal because the policy only applies upon issue. The Issue guard checks presence, so the next transition is enabled. The target violates CurrentApproval. The stored path walks backwards through Issue, Edit and Approve, then reverses these IDs.

path uses O(d) time for depth d and one predecessor per new state. Whole-path copying takes O(d) per enqueued path. replay re-evaluates predicates through the interpreter and reconstructs the differences. The UI applies differences to a copy of the initial state for the selected step. A replay trace proves the modeled execution is legal through the first failure. It cannot establish that the same steps have happened in Jira.

### 5. Check repairs and progress

Read candidates and patch in src/core/repairs.ts. Strengthening the commit with revision equality prevents the stale path. Disabling issuance does too. The latter leads to a deadlock. The original path test cannot distinguish these outcomes alone.

|Question|Method|Cost and limit|
|---|---|---|
|Do IT and Facilities structurally depend on one another?|dependencies.ts computes Tarjan SCCs using discovery indices, stack membership and low links.|O(vertices + links). A cycle may have an alternate entrance.|
|Is a wait actually reachable?|After Identify and Authorize neither party can act. Scan all enabled successors for a change.|Part of BFS. Checking only a truncated list would be unsound.|
|Can any valid execution finish?|A second BFS follows only safe nodes and tracks its own depth and parents.|O(V + E). A shorter unsafe prefix must not hide a valid route.|
|Can all safe states still finish?|Start from safe terminals and traverse incoming safe edges. An isolated flipping boolean never reaches a terminal.|O(V + E) extra work and memory after closure. This is existential from each state.|
|Must every schedule finish?|Imagine an enabled finish and an infinitely repeated retry.|No temporal or fairness checker is implemented. Existence never implies inevitability.|
|Which repair should we inspect first?|Rerun each candidate. Check completeness, violations, valid completion, stranded states, deadlocks and witness elimination.|K candidates cost roughly K additional searches. No global minimality theorem.|

### 6. Trace an action and its evidence

The manifest points Rovo Investigator and the MCP tool list at the same three Forge actions. src/index.ts exports three wrappers. src/backend/tools.ts accepts an example enum and ignores optional platform context. execute builds an example, measures the initial search and computes its SHA-256 fingerprint and run ID, then tests repairs. A model digest identifies a snapshot. A verification ID also binds request, engine, bounds and provenance. Timing is observational. An agent should only explain returned fields. The service can be tested locally. The hosted path is still unverified.

### 7. Promote a repair and reopen it

Start with the failing procurement run. In Evidence center save its inputs. In Repair laboratory apply Check approval revision. In src/backend/service.ts, resolveModel validates the inputs, rebuilds the baseline and finds the requested name among candidates generated for that model. The browser never supplies a new guard or executable patch. The server constructs the changed model and verifies it with the same bounds. The original has eight states and an obsolete approval witness. The new guard removes issuance from the stale state, leaving seven states and at least one valid completion. Disable issuance also removes that witness, at the cost of a deadlock. Inspect tests/variants.test.ts for each candidate and both scenarios.

Trace Save version from static/counterpath-ui/src/VersionLibrary.tsx to src/backend/versions.ts. In the preview local.ts supplies browser storage. In Forge src/index.ts supplies trusted accountId, user-context reads and the KVS adapter. The service reconstructs the run and checks its digest before creating a record. Two retries have the same key because the timestamp stays outside the version identity. A changed depth has a different key even if the model digest stays unchanged. Look at tests/versions.test.ts for an example of two racing writes. Conditional creation and duplicate readback preserve the first timestamp.

Opening an entry rechecks the owner, content, engine and lifetime. The service retrieves fresh context before running the request again. If the selected relationship disappeared, serving a previous snapshot could disclose restricted data. Instead the user can remove the saved entry and confirm a fresh model. Comparing versions takes the cost of rerunning the saved request, plus another verification when the active model has connected sources. Records have a fixed size ceiling independent of the number of reachable states. The eight-entry admission check can race across different writes, so a transactional quota would be needed to guarantee that limit.

The UI also retains recent runs in memory and a replaceable example pin. The evidence CLI in scripts/verify.ts loads one limited JSON file and calls recheck. It compares the complete deterministic result and repairs. Because the file is self-contained, it cannot establish current tenant access or an authentic origin.

## How to reason about tests and performance

The fixed-seed generator creates guarded writes over four flags. For each case it compares reachable sets, failures, completion and deadlocks against a separate queue that tracks whether a prefix is safe. The reference retains paths and interprets the DSL, while production compiles predicates and deduplicates at enqueue. Both use the same domain grammar, so malformed syntax needs direct tests. A randomized test's runtime scales with the sum of its generated graphs. Shrinking helps reduce a failing input.

Run `npm run benchmark` for the shorter campaign. Warm-ups reduce cold compilation effects. Sorted timed samples give the median and, with 25 trials, an empirical p95. The three stretch trials are too few for a meaningful tail estimate. Logical path entries illustrate memory overhead without claiming precise byte savings. Compare like environments, include unfavorable measurements and keep network time separate.

## Interview questions

1. **Why model checking?** A finite transition relation lets us enumerate legal schedules and return reproducible evidence. A language model may explain the result.
2. **Why BFS?** Uniform action costs and FIFO order give short witnesses. DFS may reach a much deeper failure first.
3. **What justifies shortest?** All shorter layers must have been processed. The product limits that claim to complete unweighted searches.
4. **What makes the model finite?** Every field has a finite domain, every action has fixed effects and no step creates arbitrary new fields.
5. **How is concurrency represented?** Different choices among enabled actors form alternative sequential interleavings.
6. **What is stale approval?** A signature for revision 1 is reused to issue revision 2.
7. **Where is TOCTOU?** Read checks a current authorization, an edit intervenes and commit consumes cached information without rechecking.
8. **What explodes?** Even independent tasks produce exponentially many subsets. Reading history can distinguish additional states.
9. **Why canonicalize?** Different insertion orders can represent the same assignment. Ordered keys prevent repeated expansion.
10. **What about collisions?** State lookup uses exact JSON strings. Evidence digests are separate and do not decide state equality.
11. **Why predecessors?** One parent and action identify a complete discovery path without copying prefixes onto every queue entry.
12. **Can a cycle be harmless?** Yes. Another enabled action may break the wait. A deadlock needs a concrete reachable unfinished state with no change available.
13. **How is completion established?** Follow safe edges from the root and reconstruct a path ending at a completion predicate.
14. **Why is that insufficient for liveness?** A scheduler may postpone a reachable completion indefinitely.
15. **How are repairs checked?** Apply a validated patch to a new model, replay recorded failures and explore the modified graph.
16. **What does a bound mean?** When a budget prevents full expansion, any discovered failure remains concrete, but absence is only partial.
17. **Does it certify an organization?** No. Every conclusion depends on modeled behavior, coverage and assumptions.
18. **What happens to unsupported rules?** Show coverage gaps. Never convert them into automatically enabled Jira actions.
19. **Why use Graph?** A visible work-item blocker can give a user a specific relationship to map into an obligation.
20. **What does the compiler add?** Confirmation introduces an executable review step and policy, so reachable failures can change.
21. **What constrains Forge?** Invocation limits, permission scopes, installation context, storage budgets and product availability.
22. **How is data saved?** Owner-scoped expiring requests and summaries, an example pin, session history and downloadable evidence. The preview uses browser storage. The KVS adapter has mocked tests.
23. **How do you limit leakage?** User-context reads on save and open, opaque connected listings, no stored document bodies, owner-scoped keys and no tenant information in agent tools.
24. **How are agent arguments checked?** The dispatcher accepts exact keys and either procurement or onboarding. It ignores optional ambient context.
25. **Rovo versus MCP?** The native agent has a prompt and actions. The MCP module exposes selected actions as discoverable tools.
26. **Why TypeScript?** Shared contracts and a portable evaluator work in local tests, preview and intended Forge functions.
27. **How were benchmarks run?** Fixed generators, two warm-ups, measured samples, explicit bounds and a separate reference implementation.
28. **What does differential testing buy?** A second implementation can catch reachability disagreement even when two different witnesses are both valid.
29. **What improved performance?** The optimized implementation was faster on branching workloads. The separate short-circuit microbenchmark favored compiled predicates. Small examples often favored the reference.
30. **How could you scale further?** Investigate compact domain indices, queue checkpointing and proven property-preserving reductions. Differential-test every optimization.
31. **Why can a safe state be stranded?** It may satisfy all present invariants while every continuation stays in a loop without a terminal.
32. **Why recheck the same depth twice?** The safe path to a merged node may be longer than the shortest unconstrained path.
33. **What does the CLI leave unverified?** Source authenticity, wall-clock timings and current permissions.

## Five experiments

1. Add a confirmed Studio rule requiring reviewed to equal true. Run without security review and explain ConfirmedRule.
2. Add current to the Issue guard in a copy of procurement. Run the existing regression test and explain why its old failure disappears.
3. Enable split reads. Write a test for Approve, Read, Edit, Approve, Issue. Explain why CurrentSnapshot fails while CurrentApproval passes.
4. Compare the ten-task generator against reference. Calculate duplicate successors from generated edges and first discoveries. Verify 5,120 minus 1,023.
5. Add a patch resetting cached on Edit without resetting approved. Run both split and atomic modes. Explain which invariant failures remain and why.
