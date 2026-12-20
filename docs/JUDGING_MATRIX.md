# Judging evidence

The [rules](https://codegeist2026.devpost.com/rules) weight all five criteria equally. The entry target is Apps for Business Teams. No prediction is attached to this table.

|Criterion|Implemented and demonstrable locally|Evidence|Visual evidence|Gap and next check|
|---|---|---|---|---|
|Technology 20%|Search, typed predicates and replay|tests/engine.test.ts, scripts/forge-ui-smoke.mjs, benchmarks/results.json|Hosted example still at 0:05|Hosted repairs and Jira import confirmed. Graph query rejected|
|Design 20%|Step controls, repair cards and model differences|tests/ui.test.ts, tests/library-ui.test.ts and tests/connected-ui.test.ts|[Edit step](../demo/screenshots/trace-2.png)|Browser layout, keyboard and contrast review|
|Impact 20%|Stale approval and stalled onboarding|fixtures reports|[Revision check](../demo/screenshots/repair-good.png)|Test with a real operations user|
|Innovation 20%|Interleavings, source-confirmed dependency, safe completion search|tests/context.test.ts, tests/repairs.test.ts and tests/variants.test.ts|Same request before and after mapping|Real Graph blocker and refresh|
|Presentation 20%|Example path, text evidence and silent 2:50 submission cut|demo files and CLI replay|[Captions](../demo/submission.srt) and local MP4|Verify [video](https://youtu.be/ey2Dqj3e4XU) playback signed out|

Entry gates still open include production Forge installation, valid distribution URL, independent tenant test, confirmation of public video playback and Devpost submission. Claim each bonus only after recording the relevant live invocation. For Graph, capture a supported blocker altering the model. For Rovo and MCP, capture actual tool history, arguments, ID and corresponding UI result. No Marketplace submission planned.
