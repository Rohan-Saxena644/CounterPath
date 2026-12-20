# Counterpath

[Watch the Counterpath demo on YouTube](https://youtu.be/ey2Dqj3e4XU)

**We test our software. Now let's test how our teams work.**

Finance approves $8,000. A requester edits the amount to $24,000. Automation sees an approval and issues the purchase. Each action passed its guard. The approval belongs to the wrong revision.

Counterpath searches finite models of business processes, replays failures and compares proposed corrections. It asks whether a failure is possible and whether a repaired process still has a legitimate way to finish.

**Development status** · Local workbench and model checker tested. The Forge build passes with the official SDKs. Counterpath is registered. Version 2.0.0 is installed in Jira on a Forge development demo site. The procurement example ran in Jira and exposed stale approval on revision 2. A live Jira import returned a work item, six transitions and one workflow definition. Teamwork Graph rejected the query. Production deployment succeeded for major version 2. Installation link testing is pending. [Current gates](docs/PROJECT_STATUS.md) · [Forge setup](docs/ATLASSIAN_INTEGRATION.md)

![Local example showing the amount changing after Finance approved revision 1](demo/screenshots/trace-2.png)

[Compare a revision-aware repair](demo/screenshots/repair-good.png) · [2:50 walkthrough and reproduction guide](demo/edit-plan.md)

## Try it

Use a current Node 24 or 26 release and npm. Both builds passed on Node 24.24.0. Benchmarks used Node 26.13.1.

```sh
npm ci
npm run check
npm test
npm run example
npm run build
```

Open [the standalone preview](static/counterpath-ui/preview/Counterpath.html) after building, or run `npm run dev`. The preview includes no live connections. It runs a fresh procurement example on load.

1. Press Play in Witness replay. Watch revision change while approval stays at 1.
2. Select Test repairs. Compare Disable issuance with Check approval revision.
3. Configure split read and commit, mandatory review or a fulfillment retry. Run verification and change findings.
4. Switch the title picker to Employee onboarding. Inspect premature closure and the separate reachable deadlock.
5. Export evidence and run `npm run verify:evidence -- path/to/counterpath.json`. For a checked-in example use [this file](fixtures/procurement/evidence.json).

## Keep and compare a repair

In the default example, open **Evidence center → Save version**. In **Repair laboratory** select **Check approval revision → Apply in sandbox**. Save this run too. Choose **Compare** on the original version to inspect the Issue guard and the change from eight reachable states to seven. **Open and rerun** restores either version. Try **Disable issuance** to see why removing the failure alone is insufficient.

The preview uses browser storage for examples and synthetic inputs. Versions expire after 30 days and require matching sources to reopen. For a portable copy, download the JSON. [Repaired report](fixtures/procurement/repaired-report.txt) · [Repaired evidence](fixtures/procurement/repaired-evidence.json)

Run `npm run verify:local` to check types, tests, the compiled preview flow in jsdom and all four example exports.

## Test a context change

In the standalone preview open **Context explorer → Load sample → Require selected review → Run verification**. The synthetic $24,000 request produces a stale approval and a missing review. Change the snapshot to **Below threshold**, reload and confirm the same relationship. The $12,000 request still has a stale approval. Both searches use the same $20,000 review threshold.

Run `npm run demo:context` to reproduce all four synthetic variants, including the removed link and Graph access denial. [Example comparison report](fixtures/procurement/review-report.txt) · [Replayable JSON](fixtures/procurement/review-evidence.json)

For hosted setup, switch to Node 24 with `nvm install` and `nvm use` in this directory. Preview `npm run forge:setup` in a network-enabled terminal. [Follow the installation runbook](docs/ATLASSIAN_INTEGRATION.md) for npm installation, scoped login, verification and optional demo-site setup. `npm run forge:doctor` diagnoses readiness without deploying.

## How it works

```mermaid
flowchart LR
  Jira[Jira + Graph blockers] --> Map[User-confirmed interpretation]
  Policy[Confluence page version] --> Map
  Map --> Model[Finite model + typed rules]
  Examples --> Model
  Model --> BFS[Deterministic search]
  BFS --> Witness[Replay + completion analysis]
  Witness --> Repair[Sandbox repair search]
  Repair --> Evidence[Reproducible evidence]
```

The engine evaluates JSON predicates, explores interleavings and merges equal states using exact keys. It reconstructs a shortest first failure per invariant from predecessor references. Repair checks include reverse reachability so a change that traps the process can be distinguished from a useful correction.

The Jira global page includes user-context readers for selected data. Confirming an observed blocker adds a modeled review requirement. Workflow definitions are inspection-only. Native Rovo and MCP entry points accept only two public example names. No action modifies Jira. See [architecture](docs/ARCHITECTURE.md), [policy syntax](docs/POLICY_DSL.md), [semantics](docs/VERIFICATION_SEMANTICS.md) and [security](docs/SECURITY.md).

## Engineering evidence

The local stretch model reached 131,072 states and 1,114,112 transitions in 1.26 seconds median across three timed trials. Tiny scenarios sometimes ran faster in the reference implementation. [Benchmark methods and chart](docs/BENCHMARKS.md) · [Differential tests](tests/engine.test.ts) · [Learning guide](docs/LEARNING_GUIDE.md)

A passing model depends on the stated bounds, assumptions and policy coverage. No legal certification or guarantee of real-world safety is implied. Released under the [MIT license](LICENSE).
