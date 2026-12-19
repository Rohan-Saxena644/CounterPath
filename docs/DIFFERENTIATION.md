# Positioning and prior work

These are comparisons of documented tasks. They do not establish feature exclusivity.

|Established approach|Question it helps answer|Counterpath demonstration|
|---|---|---|
|[Jira transition rules](https://support.atlassian.com/jira-cloud-administration/docs/edit-an-issue-workflow/)|What checks or actions apply at a transition?|Show the local guard passing while an invariant over two revisions fails.|
|[Jira approvals](https://support.atlassian.com/jira-software-cloud/docs/troubleshoot-approvals-in-business-projects/)|How is approval behavior configured and diagnosed?|Model what happens if a decision predates a material edit.|
|[Process mining in Power Automate](https://learn.microsoft.com/power-automate/process-advisor-overview)|What patterns appear in event logs?|Explore feasible schedules of a declared model even without a historical example.|
|[Camunda BPMN](https://docs.camunda.io/docs/8.9/components/modeler/bpmn/bpmn-primer/)|How do activities, joins and branches describe a process?|Generate a trace reaching a cross-team wait and compare alternative guards.|
|[Copilot Studio data policies](https://learn.microsoft.com/en-us/microsoft-copilot-studio/admin-logging-copilot-studio)|Which connectors and data movements should an agent be allowed to use?|Treat an automated commit as one modeled actor step and inspect failure against business state.|
|[TLA+ and TLC](https://lamport.azurewebsites.net/tla/tools.html)|How do reachable states of a formal model behave?|Expose a small finite language, business templates, evidence and repair comparisons through an operations UI.|

The engineering contribution is the combination of explicitly confirmed source interpretations, finite scheduling, replay and rerunning small patches against progress constraints. The evidence for context sensitivity is currently a mocked change test. A live source change must be demonstrated before making a hosted integration claim. The algorithms are established. Natural-language explanations cannot supply missing transitions or prove a model correct.
