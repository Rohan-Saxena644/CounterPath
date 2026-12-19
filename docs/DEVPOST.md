# Counterpath

**We test our software. Now let's test how our teams work.**

Draft for Apps for Business Teams. Publication is blocked pending a production installation link, hosted tests and public YouTube URL. Follow the [release checklist](SUBMISSION_CHECKLIST.md) and remove any unsupported integration claim before submitting.

## Inspiration

A purchase receives Finance approval for $8,000. The requester edits it to $24,000. Automation sees an approval and issues the purchase. The approval was valid when given. The purchase changed underneath it. As humans, automation and AI agents share work, the order of otherwise reasonable steps matters.

## What it does

Counterpath turns explicit business assumptions into a process a computer can test. It explores alternative action sequences, checks policies at each reachable state and reconstructs the first failure for each violated rule. Step through an actor timeline, inspect exactly what changed and compare repairs in a sandbox.

In the procurement example, disabling issuance removes stale approvals and makes completion impossible. Requiring current authorization preserves valid completion. A second model reveals an onboarding process in which IT and Facilities can wait on each other.

## How we built it

The React workbench uses a portable TypeScript engine. A typed predicate language describes policy, guards and finite assignments. The checker deduplicates semantic states, stores predecessor references and independently replays failures. A second search constructs policy-preserving paths. Reverse reachability finds states from which no valid completion remains possible.

The Forge source includes a Jira global page, user-context work item and workflow readers, optional Confluence page provenance and a Teamwork Graph blocker query. A confirmed relationship adds a review requirement. Native Investigator and MCP actions delegate to the same example verification service. The procurement example ran in the Jira development installation. Connected reads, Rovo and MCP still need live validation.

## What makes it different

The question is prospective. Which possible schedules violate policy? Historical event logs, transition diagrams, configured approvals and AI explanations provide context. The distinctive interaction here is discovering an execution, changing the model and checking whether a proposed fix still permits legitimate progress. Every exported failure can be rechecked locally.

## Challenges

The shortest route to a state may include an earlier policy failure. A longer route to the same state can be entirely valid. Our regression test caught a case where the second route exceeded the requested depth. The safe-path search now honors its own depth limit.

## Accomplishments and lessons

The local stretch benchmark reached 131,072 states and generated 1,114,112 transitions in 1.26 seconds median over three timed trials. A full-path reference was faster on some tiny cases. Generated differential tests and the clear blocking-repair example taught us to check both the accuracy and the usefulness of a result.

## What's next

Validate the installed experience, measure source coverage with operations teams, extend the supported workflow grammar and validate saved versions and permission rechecks on a test tenant.

## Judge instructions pending validation

1. Insert the verified installation and YouTube links here before publication. Use a Jira Cloud test site with admin installation consent. Optional policy provenance requires Confluence on the same site.
2. Open Apps → Counterpath. The initial example runs automatically. Click Play, then Test repairs. Compare Disable issuance with Check approval revision. Apply the revision check in the sandbox. Look for seven reachable states and a valid completion. Save both versions in Evidence center to compare their guards.
3. Open Configure, enable split read and commit, enable a retry and run verification. Select another finding. Switch the process picker to Employee onboarding and inspect the deadlock.
4. Export evidence and use the README replay command. No real workflows change.
5. For connected testing use the sample setup and permission checklist in ATLASSIAN_INTEGRATION.md. State the exact verified data source in the final entry. Confirm one visible blocker as a security requirement. Compare against a model without review.
6. If validated, ask Counterpath Investigator about obsolete approval in the procurement example. For MCP use Rovo Studio with verify-workflow and scenario procurement. Remove untested steps and bonus selections.

Development installation only. Production access and bonus claims require separate verification.
