# Local measurements

Run `npm run benchmark -- --stretch` on a machine with adequate free memory. Omit the flag to stop at 32,768 states. The script overwrites [results.json](../benchmarks/results.json) and the chart. This snapshot used Node 26.13.1, Linux x64, Intel Core i7-13620H, engine 0.1.0. No Git revision was available. The JSON includes a content digest of the engine, generator and reference files, host characteristics, raw samples and bounds. There is no random generator seed because workloads enumerate fixed inputs.

This snapshot predates the December 19 switch to package imports for Forge bundling. The raw source digest changed. Replacing the #core imports with the previous relative .ts paths in memory reproduced the recorded digest.

![Paired local median times, separately scaled by row](../benchmarks/medians.svg)

Each function has two warm-ups. The first eight rows have 25 measured trials and nearest-rank p95 in JSON. Stress rows have three trials without percentile claims. Each time includes model validation and exploration, excluding workload construction, UI, evidence digest, storage, network, Forge and repairs. The reference checks equivalent semantic outcomes before timing. It interprets expressions, copies full paths, deduplicates at removal and remembers safe-prefix status. It performs less diagnostic work than the product. The comparison measures two implementations with different overheads and does not isolate a single optimization.

|Workload|States|Transitions|BFS median ms|Reference median ms|
|---|---:|---:|---:|---:|
|Independent 9|512|2,304|2.030|6.374|
|Conflicting 8|255|512|0.545|1.121|
|Stale approval|8|8|0.154|0.072|
|Split commit|13|16|0.225|0.102|
|Dependency chain|17|16|0.217|0.167|
|Circular wait|4|3|0.095|0.036|
|Duplicate retry|11|11|0.157|0.066|
|Independent 10|1,024|5,120|4.448|11.524|
|Stress 15|32,768|245,760|240.203|Skipped|
|Stretch 17|131,072|1,114,112|1,255.068|Skipped|

The largest run generated 983,041 repeated successors. It processed about 104,434 states per second. The whole benchmark process peaked at 640,620 KiB RSS. This includes runtime and retained allocations from prior trials. Do not size a Forge deployment from this figure. The supported interactive templates are much smaller.

The ten-task reference allocated paths containing 28,160 action entries across its queued records. Discovery predecessors took 1,023 entering-action entries. This counts logical entries only. The product also retains adjacency for progress analysis. A separate microbenchmark of 10,000 evaluations on the initial procurement state took median 0.161 ms with closures and 0.642 ms interpreted. That input short-circuits the implication. Other expressions and runtimes can behave differently.

Neither trials nor algorithm order were randomized. Microsecond timings fluctuate with JIT and GC. The reference was quicker on five small workloads. All rows completed without budget cuts. Cold start, external API, hosted execution, rendering and storage latencies remain unmeasured.
