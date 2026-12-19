# Counterpath · portfolio notes

Counterpath is a TypeScript workflow model checker with a React workbench for discovering concurrent business failures and comparing repairs. Use only claims you have reviewed and can explain. The procurement example ran inside Jira on the development site. Connected imports still need separate validation.

## Candidate bullets

* Engineered a finite-state explorer with canonical state deduplication, safe predicate compilation and replayable shortest-action witnesses for complete unweighted searches.
* Built a React replay and repair workbench for stale purchase authorization and cross-team onboarding deadlocks, checking safe completion and reverse reachability after each patch.
* Compared reachability and policy outcomes with a separate full-path explorer on 150 seeded generated models using Vitest and fast-check.
* Benchmarked 131,072 unique states and 1,114,112 generated transitions at a 1.26-second median over three local trials on an i7-13620H with Node 26.13.1.
* Deployed a Forge Custom UI to a Jira demo site and reproduced a three-action stale authorization failure in the hosted procurement example.

## Thirty seconds

An approval is only meaningful for the work that was reviewed. Counterpath showed a modeled purchase could jump from $8,000 to $24,000 after approval and still be issued. It generated the sequence, replayed the changed fields and compared candidate guards. Disabling issuance prevented the bad purchase but stranded the process. A revision check preserved legitimate completion.

## Two minutes

I modeled business actions as guarded transitions over finite variables. For procurement, the important variables include current revision, approved revision and an optional cached authorization. Splitting an authorization read from the actual issue step lets an edit happen between them. The checker searches legal interleavings in breadth-first order and compares exact state encodings. It stores one predecessor per discovered state, then reconstructs a witness when an invariant fails.

The second problem was deciding when a fix was useful. I explored each candidate from the same starting conditions and compared other violations, deadlocks and valid completion paths. A separate safe-path search matters because two histories can merge at the same state even if one violated policy earlier. Reverse reachability identifies states with no safe path out.

I compared a compiled implementation against a simpler interpreted reference on generated models. The optimized design helped on branching graphs. For small examples the simpler implementation often ran faster. I kept both outcomes in the benchmark report. The workbench displays state differences and exports evidence for local rechecking.

## Architecture and tradeoffs

React and Vite select a local example transport or Forge Bridge at build time. The resolver boundary supplies user identity, loads permitted sources, checks the confirmed mapping and calls the same service as public-example agent actions. The engine has no dependency on those frameworks. The service records assumptions and bounds with the result. The preview supports saving, comparing and rerunning sandbox versions. The KVS adapter has only been exercised with mocks. See [the walkthrough](LEARNING_GUIDE.md).

Finite enumeration requires explicit bounds and memory for reachable states. A model can omit real behavior. Current adapters still need tenant validation. Next steps are live import validation, production distribution, measured user testing and wider workflow semantics under the same differential tests.
