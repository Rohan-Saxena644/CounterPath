# Forge release review · December 20, 2026

The local checks passed. Public release remains blocked by authenticated validation and distribution. The greatest uncertainty is the behavior of connected sources and permissions on a real site.

|Severity|Source|Finding|Location|Description|Doc|Fix|
|---|---|---|---|---|---|---|
|Critical|general|Authenticated release check incomplete|`scripts/forge-doctor.ts:35-39`<br><pre><code>check(auth.status === 0, "Forge login check");</code></pre>|This workspace failed the CLI identity check. The prior successful Jira installation uses development.|[Distribution](https://developer.atlassian.com/platform/forge/distribute-your-apps/)|Run npm run verify:forge in the authenticated terminal. After approval deploy production, enable sharing and test the link from a fresh site.|
|Warning|tests|Connected sources need a hosted check|`tests/forge-boundary.test.ts:7-12`<br><pre><code>requestTeamworkGraph: vi.fn(),</code></pre>|Mocked reads and storage do not establish live permission behavior.|[Live test plan](ATLASSIAN_INTEGRATION.md#authorized-live-test-plan)|Import a permitted test issue, verify an actual relationship and recheck a saved version after changing access. Record the observed source.|
|Warning|resolver|Agent entry points have local coverage only|`src/index.ts:75`<br><pre><code>export const verifyExample = (payload: unknown) =&gt; tool("verify", payload);</code></pre>|The bundled examples run locally. The hosted action inputs and tool exposure are unconfirmed.|[Capability matrix](ATLASSIAN_INTEGRATION.md)|Test Investigator and the MCP tools separately before claiming those bonuses.|

## Checked locally

Reviewed manifest.yml, package.json, src/index.ts, backend context, service, versions and tools, the Custom UI entry and the compiled bundle checks. The Jira resource, named function exports and resolver calls match. SDK packages and the Node 24 bundle build passed. Product reads use user context. Version access checks the owner and refreshes connected sources when reopening. No external workflow writes were found in these handlers.

The compiled UI test uses a simulated Forge bridge and the actual built resolver. It checks delayed startup, replays the procurement witness, compares two applied repairs, opens the onboarding deadlock and independently rechecks four JSON exports. A timing failure exposed that the bridge can be called before React renders the pending state. The test now waits for that state while holding the response. Four consecutive bundle checks passed after the correction.

This was a release readiness review. Independent security assessment, hosted performance and live installation remain outside the local results.
