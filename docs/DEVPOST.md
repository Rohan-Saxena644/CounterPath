# Counterpath

[Watch the Counterpath demo on YouTube](https://youtu.be/ey2Dqj3e4XU)

**Can an $8,000 approval authorize a $24,000 purchase? Counterpath helps teams replay the loophole in a Jira workflow model and test a fix that keeps valid purchases moving.**

**Apps for Business Teams** · Built on Atlassian Forge for Jira Cloud

**Built with** Atlassian Forge, Jira Cloud, React, TypeScript, Forge KVS, Jira REST API, Vite and Vitest.

[Source code](https://github.com/Rohan-Saxena644/CounterPath)

## How it uses Forge

Counterpath runs as a Jira global page on Atlassian Forge. Its React interface calls Forge functions to verify workflow models. Those functions read Jira work items and workflows with the signed-in user's permissions. Forge storage keeps saved model versions for 30 days. The built-in examples work without importing any company data.

## Inspiration

A purchase receives Finance approval for $8,000. The requester edits it to $24,000. Automation sees an approval and issues the purchase. The approval was valid when given. The purchase changed underneath it. As humans, automation and AI agents share work, the order of otherwise reasonable steps matters.

## What it does

Counterpath turns explicit business assumptions into a process a computer can test. It explores alternative action sequences, checks policies at each reachable state and reconstructs the first failure for each violated rule. Step through an actor timeline, inspect exactly what changed and compare repairs in a sandbox.

In the procurement example, disabling issuance removes stale approvals and makes completion impossible. Requiring current authorization preserves valid completion. A second model reveals an onboarding process in which IT and Facilities can wait on each other.

## How we built it

The React workbench uses a portable TypeScript engine. A typed predicate language describes policy, guards and finite assignments. The checker deduplicates semantic states, stores predecessor references and independently replays failures. A second search constructs policy-preserving paths. Reverse reachability finds states from which no valid completion remains possible.

The Forge source includes a Jira global page, user-context work item and workflow readers, optional Confluence page provenance and a Teamwork Graph blocker query. A confirmed relationship adds a review requirement. Native Investigator and MCP actions delegate to the same example verification service. The procurement example ran in the Jira development installation. The development installation also read a Jira work item, six current transitions and one workflow definition. Teamwork Graph rejected the query in this test. The video demonstrates dependency mapping with synthetic data. Hosted Rovo and MCP calls remain unverified.

## What makes it different

The question is prospective. Which possible schedules violate policy? Historical event logs, transition diagrams, configured approvals and AI explanations provide context. The distinctive interaction here is discovering an execution, changing the model and checking whether a proposed fix still permits legitimate progress. Every exported failure can be rechecked locally.

## Challenges we ran into

The shortest route to a state may include an earlier policy failure. A longer route to the same state can be entirely valid. Our regression test caught a case where the second route exceeded the requested depth. The safe-path search now honors its own depth limit.

## Accomplishments and lessons

The local stretch benchmark reached 131,072 states and generated 1,114,112 transitions in 1.26 seconds median over three timed trials. A full-path reference was faster on some tiny cases. Generated differential tests and the clear blocking-repair example taught us to check both the accuracy and the usefulness of a result.

## What's next

Validate the installed experience, measure source coverage with operations teams, extend the supported workflow grammar and validate saved versions and permission rechecks on a test tenant.

## How to test Counterpath

Open the installation link supplied with this entry as a Jira Cloud site administrator. Select your test site and Jira, review the permissions and install Counterpath. Grant access when prompted. Confluence is optional. The two built-in examples need no project setup, external account, Confluence page or agent configuration.

1. In Jira, open **Apps → Counterpath**. The procurement example runs automatically. Look for eight states, eight transitions and stale authorization. Press **Reset**, then **Next** three times to see the purchase change while the approved revision stays at 1.
2. Choose **Test repairs → Disable issuance → Apply in sandbox**. The violation disappears, but the process can no longer finish.
3. Choose **Run original model → Test repairs → Check approval revision → Apply in sandbox**. Expect seven states, zero deadlocks and a valid completion. These changes affect the model only.
4. Switch to **Employee onboarding**, run verification and pick the second finding. IT and Facilities cannot proceed. Compare the ordering repair with a closure guard alone.
5. **Export evidence** downloads JSON. To recheck it locally, use Node 24 in the [project repository](https://github.com/Rohan-Saxena644/CounterPath), run `npm ci`, then `npm run verify:evidence -- /path/to/counterpath.json`.

For optional connected testing, use a test Jira issue with a visible security blocker. Enter its key in **Context explorer**. Leave the page ID and amount field blank. Load the issue, select the blocker and choose **Require selected review**. Run verification at the default amounts and compare the findings with and without the review. Inspect the source label to identify whether Jira REST or Teamwork Graph supplied the link. Policy page access additionally requires Confluence connected on the same site and permission to view the page.

The silent video includes a hosted Jira example still, local workbench captures and explicitly labeled synthetic source data. The sample loader belongs to the standalone preview. In Jira, Context explorer reads accessible work items.
