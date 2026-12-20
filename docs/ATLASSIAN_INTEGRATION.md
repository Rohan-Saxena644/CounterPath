# Atlassian integration runbook

Counterpath is registered in Counterpath Labs. Preserve the existing app ID. Both builds passed on Node 24.24.0 with the official SDKs. The owner confirmed a successful development deployment of 2.0.0. The owner confirmed installation and a successful hosted procurement example in Jira on the demo site. Continue with [hosted checks](#hosted-checks). Production deployment of major version 2 succeeded on December 20. Production sharing, fresh installation and optional Confluence checks are pending.

|Capability|API / module|Scope|Product|Evidence here|Restrictions and fallback|
|---|---|---|---|---|---|
|Workbench|[jira:globalPage](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-global-page/), Bridge and resolver|no site read for examples|Jira required|Jira development installation and hosted procurement result|8 states, 8 transitions, stale approval. Jira import observed.|
|Selected work|[issue v3](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/), expanded transitions|read:jira-work|Jira|Hosted demo issue and six visible transitions|Current visible actions only. Denied root fails the import.|
|Definitions|[workflows/search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-workflows/)|read:workflow:jira|Jira|One definition visible on demo site|Workflow viewing or admin rights may be needed. Inspect up to five definitions. Never infer validator semantics.|
|Policy|[page v2](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/)|read:page:confluence|Confluence optional on same site|storage text mocked|Up to 420 characters shown as text. Clear optional page ID and reimport if unavailable.|
|Related work|[jiraWorkItemHierarchy](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/)|[read:graph:issue:jira](https://developer.atlassian.com/platform/teamwork-graph/scopes/)|Teamwork Graph|Hosted query rejected. Mapping tested with fixtures only|First 20 BLOCKED_BY edges. Empty can mean filtered. Jira REST links stay separately labeled.|
|Saved versions|[KVS API](https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/)|storage:app|Forge installation|tests/versions.test.ts and mocked SDK in tests/forge-boundary.test.ts|Recheck source permissions, conditional write options, prefix query and TTL on tenant. Browser preview stores only local examples and fixtures.|
|Pinned example|[KVS](https://developer.atlassian.com/platform/forge/storage-reference/kvs/)|storage:app|Forge installation|Map tests|One example definition per account until delete or overwrite. Preview uses localStorage.|
|Investigator|[rovo:agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/) and [action](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/)|no enterprise access|Rovo|dispatcher tests|Public examples only, hosted action payload unverified.|
|Tools|[rovo:mcp](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/)|same actions|Rovo Studio|YAML keys compared|Client exposure needs admin enablement. No external client tested.|

## First networked terminal session

Use a dedicated development site where the developer has Jira install rights. Use the repository’s .nvmrc to select Node 24. The CLI documentation checked on December 19 lists Node 24.22.1 or later in the 24.x line and Node 22.23.4 or later in the 22.x line. The current gate ran on Node 24.24.0. Benchmarks used Node 26.13.1. Follow [Forge setup](https://developer.atlassian.com/platform/forge/getting-started/) and [scoped login](https://developer.atlassian.com/platform/forge/cli-reference/login/). Create a token at https://id.atlassian.com/manage-profile/security/api-tokens with Forge selected. Use the CLI's hidden prompt. Never paste credentials into chat or pass tokens as command arguments.

```sh
cd ~/projects/atlaissan
nvm install
nvm use
node --version
npm run forge:setup
npm run forge:setup -- --install
```

Review the plan before using `--install`. It runs npm install in this directory, pins any missing SDK dependencies in package.json and the lockfile, installs the CLI globally in the selected Node environment if absent, then runs both the hosted build and the local verification gate. No sudo is needed under nvm. If a step fails, stop and inspect the first error. Once both builds pass, use your own terminal for authentication.

```sh
forge login
forge whoami
npm run forge:doctor
```

## Authenticated verification

The owner registered this project on December 19. Never repeat registration for this app. If the ID is missing, recover it from the [developer console](https://developer.atlassian.com/console/myapps/) under Counterpath Labs. [Registering again creates a distinct app identity](https://developer.atlassian.com/platform/forge/cli-reference/register/).

Run in the signed-in terminal from the repository root.

```sh
nvm use
npm run verify:forge
```

This checks local prerequisites, tests, both builds, the backend webpack bundle and official lint. The command does not deploy or install anything. The sandbox's credential file error is specific to its own environment. Keep credentials in the owner's terminal.

### Backend packaging

Forge CLI 16.2.0 reads the root tsconfig.json for ts-loader. It must allow JavaScript output. The type-check scripts use --noEmit or tsconfig.forge.json separately. Server code uses the package.json imports #core/* and #backend/* so direct Node execution and Forge webpack resolve the same TypeScript files.

Run `npm run verify:bundle` for an offline regression check with the installed CLI on Linux. scripts/check-bundle.mjs uses the CLI's internal Node webpack configuration and verifies the compiled exports, example trace and repair. Revisit it if the CLI changes. The command rebuilds Custom UI, then scripts/forge-ui-smoke.mjs loads it with Node 24 experimental VM modules and jsdom. It steps through procurement, applies both a blocking and a viable repair, selects the onboarding deadlock and rechecks four JSON downloads. The host bridge, download target and identity are simulated. Only the resolver and UI bundles are real. Runtime wrapper downloads, archive upload and live execution still require an actual authorized deployment.

### Manifest compatibility

The [manifest reference](https://developer.atlassian.com/platform/forge/manifest-reference/#rovo-metadata) requires app.rovo for rovo:mcp. The owner's authenticated CLI reported a missing field with a 5 January 2027 deadline. We restored the metadata and added a regression test for the tag, description and combined keyword limits.

The standalone @forge/manifest 13.11.0 schema still rejects the field. In CLI 16.2.0 the local manifest linter runs without that schema and a separate server-side linter handles remote checks. The authenticated `forge lint` recheck on December 19 reported “No issues found.” Keep the metadata in place.

## Choose a development site

An existing Jira development site with installation permission is sufficient. If you need a separate site, Atlassian documents [demo development sites](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/) with Jira, Confluence and Rovo. Only when you intend to provision one, run `forge site provision` after logging in with a current CLI. This can create a site or return your existing active one. Record the expiry privately. Use a separate project with synthetic test work. Seeded data alone does not establish a Counterpath test.

Check [existing installations](https://developer.atlassian.com/platform/forge/cli-reference/install-list/) from the signed-in terminal with `forge install list --environment development`. Match the environment, site and Jira product. The scope notice during deployment does not establish whether this site has an installation.

Review [multiple-app compatibility](https://developer.atlassian.com/platform/forge/app-compatibility/) and the actual consent screen. For a first [installation](https://developer.atlassian.com/platform/forge/cli-reference/install/) on an approved test site, substitute its hostname.

```sh
forge install --environment development --site YOUR-SITE.atlassian.net --product jira
```

For the demo site path, provision explicitly. The owner's CLI returned `INSTALL_TARGET_NOT_FOUND` twice when no demo site existed. It did not offer automatic provisioning.

1. Run `forge site provision` and wait for a ready site. If interrupted, run the same command again to check status.
2. Confirm the site, then run `forge install --demo-site --environment development --product jira` and review permissions.
3. Run `forge install list --environment development` and check the Jira entry for the expected site.

Use `--upgrade` only when updating a matching existing installation. Open Counterpath in Jira and test procurement replay and a repair before importing work.

Connect optional Confluence on the same site when available. Verify both Jira-only and multi-app behavior. Confirm the graph object scope with the organization admin. Use [Atlassian's user-context graph instructions](https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/). The adapter builds a work item ARI from trusted cloud ID and numeric issue ID. It sends a curated GraphQL field selection. No raw Cypher is used.

Other documented curated inputs include atlassianTeamMembers(teamAri), atlassianTeamsBySpace(spaceAri), jiraWorkItemGoals(id), confluencePageOwners(id) and confluencePageLinkedConfluencePages(id). These are outside the current adapter. Do not request those scopes or claim those relationships.

## Hosted checks

Open the app link printed by the Jira install command. Confirm the default example shows Stale authorization and replay Approve → Edit → Issue. Select Test repairs and compare Check approval revision (Safe with progress) with Disable issuance (No valid completion). This exercises an example. Verify a real Jira work item separately.

If Jira shows only gray placeholders, open the Firefox Web Console (Ctrl+Shift+K), hard reload (Ctrl+Shift+R) and inspect the first relevant exception. In Network (Ctrl+Shift+E), check the iframe document and JS requests for blocking, pending requests or HTTP errors. Try the same URL with the same account in a clean browser profile. Avoid changing site permissions until the failing request is understood.

For `dnsNotFound` on the workbench document, open `about:networking#dns` in a Firefox tab and click **Clear DNS Cache**. Hard reload Jira. If the problem persists, compare on another permitted network such as a personal hotspot, clearing the browser DNS cache again. If only one network fails, ask its administrator to check DNS filtering and access to [Atlassian’s custom app CDN](https://support.atlassian.com/organization-administration/docs/installing-and-managing-app-access/) at `*.cdn.prod.atlassian-dev.net`. Use the exact failed hostname from Network for a system lookup with `getent ahosts HOSTNAME` on Linux. Omit the scheme, path and query. Firefox may use a different DNS resolver from the system. Do not disable security controls, pin CDN addresses or reinstall the app to troubleshoot DNS.

If DNS cache clearing made no difference, check the latest failed document in Network. Test its hostname alone from the affected desktop. Replace HOSTNAME with the host ending in .cdn.prod.atlassian-dev.net and omit all paths and query parameters.

```sh
curl --silent --show-error --max-time 15 --output /dev/null --write-out 'HTTP %{http_code}\n' 'https://HOSTNAME/'
```

A curl (6) error indicates failed name resolution. An HTTP response, including 403 or 404, establishes that the terminal received a response for the root path. Browser DNS, proxies and access to the actual workbench can still differ. Check the current iframe error before changing anything.

Run `nvm use` in the project, then `forge logs --environment development --since 10m --limit 20` immediately after the failed load. Empty logs cannot establish whether the resolver ran. Record only status codes, sanitized errors and times. Keep tokens, cookies, query strings, full HAR files and sensitive payloads private. The initial example needs no imported work or Confluence page.

For optional Confluence access, copy the Confluence command from the successful Jira install output. Check that the hostname matches the approved demo site and the environment is development. Review consent, then check both products with `forge install list --environment development`. Test a visible page ID separately.

## Diagnose the first import

Start with a work item you can open in Jira. Leave the page and field blank on the first attempt. Once Jira works, add each optional reference separately. The first-run user must be able to review any [Forge consent prompt](https://developer.atlassian.com/platform/forge/apis-reference/fetch-api-product.requestjira/). Test a fresh account as well as a returning account. The SDK error shape and actual prompt still need live confirmation.

|What you see|Next check|
|---|---|
|Jira key changed or item not visible|Use the current key and confirm the account can open that issue.|
|Graph has no visible results|Check that security blocks the request in that direction. The response can be filtered.|
|Graph query rejected or unavailable|Check scope, tenant availability and the curated query. The importer discards partial edges. Use an explicitly labeled Jira REST link if available.|
|Workflow definitions denied or limited|Continue with reviewed template actions. Workflow inspection shows at most five definitions and 20 transitions per definition.|
|Confluence page denied|Verify page permission and the optional connection. To proceed without a page, clear the page ID and import again.|
|Invalid amount|Check the numeric custom field ID, visibility and whole-dollar range. Clear it to model amounts manually.|
|Rate limited|Wait and retry. Avoid repeated refreshes.|

The Vite build checks both output destination and loaded transport modules. The local tests check manifest key uniqueness and handler references. Only the official CLI and live tests can validate platform behavior.

## Rehearse the mapping locally

Run `npm run demo:context`. The four variants use only synthetic inputs from fixtures/procurement/context.ts. In the standalone UI select Context explorer → Load sample → Require selected review → Run verification. Repeat with Below threshold. Review removed requires explicitly choosing Model without review. The Graph access denied variant still shows the Jira REST source. No sample operation is registered by the Forge resolver. Use `npm run verify:evidence -- fixtures/procurement/review-evidence.json` to reproduce the paired searches.

## Authorized live test plan

1. Have a site admin prepare an isolated project labeled Counterpath test. Create request, finance, security and fulfillment work with synthetic content. Set security to block the request. Optionally create a test policy page specifying a $20,000 threshold. No setup writes are in this app.
2. From Apps → Counterpath → Context explorer enter the actual request key and optional numeric page ID. If a numeric custom field is available, enter its exact ID (for example customfield_10001) and confirm its value represents the revised price in whole USD, from 1 through 10,000,000. It must differ from the modeled initial amount. Missing, fractional or hidden values block this mapping. Leave it empty to model both prices manually. Check visible status, workflow warnings and exact relationship source. Confirm a model without review and verify using $8,000 and $24,000.
3. Select the security blocker from Teamwork Graph if actually present, otherwise label the source Jira REST. Choose Require selected review, verify and look for MandatoryReview in the finding selector. Check the paired state and finding counts with and without review. Confirm the policy and digest changed. If authorized, change the test field from 24,000 to 12,000 and reimport. Under the default threshold only the obsolete approval should remain. The threshold and action semantics are user inputs.
4. With test-site permission, remove that link, refresh and explicitly model without review. Rerun and compare. Check that an outdated selection is refused. Repeat with a user missing page or link permissions. Test 403, empty and throttled paths without recording personal data.
5. Invoke Counterpath Investigator with “Can the procurement example use obsolete approval?” Check the actual action invocation and result ID against the example. In Rovo Studio expose verify-workflow, get-counterexample and evaluate-repair to a test agent. Invoke with scenario procurement. Repeat onboarding. Third-party access is optional and disabled by default. Request admin consent before changing any settings.
6. Verify export downloads in the Custom UI sandbox and recheck the file locally. Collect sanitized screenshots only after success. Record product, scope decisions, date, each failure and each supported call in PROJECT_STATUS.

## Saved version acceptance

1. With account A, save the original and a repair. Save each twice, then reload. Check that each retains its first timestamp. Compare, reopen and verify the changed guard. Verify concurrent duplicate saves and check listing visibility after refresh.
2. Sign in separately as B. Check that A's versions are absent. Using a test harness with B's own authorized session, verify that requesting A's test ID yields no data and cannot delete A's copy.
3. Save a connected model as A. With test-site consent change the referenced page version or remove test access. Confirm that the library lists only an opaque ID, date and origin, refuses open and compare, and still permits owner deletion.
4. Confirm expiry options against installed SDK types and the tenant. Record the observation date and leave real expiry behavior pending until observed.

## Distribution gate

Review [invocation limits](https://developer.atlassian.com/platform/forge/limits-invocation/) and [Forge pricing and Rovo allowance ownership](https://developer.atlassian.com/platform/forge/forge-platform-pricing/) before site load tests. Rovo draws on organization credits and Forge actions use platform resources. No paid inference service is configured. Keep stress runs local.

After an approved production deploy with `forge deploy --environment production`, use the developer console Distribution sharing flow in [Atlassian's distribution guide](https://developer.atlassian.com/platform/forge/distribute-your-apps/). Confirm required Jira and optional Confluence, copy the actual link and test installation as an independent admin. Check accessibility throughout judging. Avoid Marketplace submission on this app while sharing is needed. Never submit the local preview as an installation link.
