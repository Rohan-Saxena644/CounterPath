# Counterpath privacy policy

Updated 20 December 2026

Rohan Saxena provides Counterpath, a workflow verification app for Jira built on Atlassian Forge. This policy covers the hosted app and the separate local preview. For questions or requests about your data, use the customer support contact on the Counterpath installation page.

## What Counterpath reads and why

You can try the built-in examples without importing a work item. When you choose to import, Counterpath uses your Atlassian permissions to read the selected Jira work item and help you model a process. This can include its key, summary, project, type, status, assignee display name, update time, transitions, related items, workflow definitions and Teamwork Graph relationships. You can also select a numeric Jira field for the revised amount or a Confluence policy page for its title, version and a short excerpt.

Counterpath uses this information to display context, check the assumptions you select and reproduce a run. Verification and repairs run in a sandbox. They do not edit your Jira or Confluence content. Avoid entering personal or sensitive information in model rules.

## What stays in Forge

Counterpath uses a hash of your Atlassian account ID to associate records with you within the installation. This identifier can link records to your account.

- **Saved versions** expire after 30 days. They contain model settings, amounts, rules, any selected repair, a result summary, timestamps and technical identifiers used to reproduce the run. Connected versions can include the site and work item identifiers, issue key, update time, selected relationship identifier and label, field ID, and page ID and version. The app rechecks source access when you reopen a connected version.
- **Pinned examples** retain one example configuration until you replace or unpin it. Connected models cannot be pinned.

Counterpath does not copy the imported assignee name, issue summary, page title or page body into saved versions. Information already displayed can remain in your open browser tab. Close the tab when you finish on a shared device.

## Processing and sharing

The hosted app uses Atlassian services and Forge storage. The verification engine does not send your inputs to an external AI service. Counterpath's Rovo and MCP actions work with built-in examples only. Atlassian operates the underlying platform and manages its own logs, backups and retention. See [Atlassian's privacy policy](https://www.atlassian.com/legal/privacy-policy).

The separate local preview uses example data and browser storage. Other people using that browser profile may be able to see saved examples. Clear site data to remove them.

## Your controls

Use **Saved versions** to delete an entry or **Unpin example** to remove a pin. To correct saved inputs, delete the old version and save a new one. Deleting a saved version leaves the original Jira and Confluence records intact.

Evidence files you download can include model inputs, amounts, source identifiers, relationships and results. Keep them private and delete copies separately. Counterpath cannot recall files you share.

For help accessing, correcting or deleting app data, contact support through the installation page. Include the site and the action you need help with. Do not send credentials or private work item content.
