# Architecture

```mermaid
sequenceDiagram
    actor User
    participant UI as React Custom UI
    participant R as Forge resolver
    participant A as User-context APIs
    participant S as Model service
    participant C as Pure engine
    User->>UI: Select key and optional page
    UI->>R: context
    R->>A: Read item, blockers, workflows, page
    A-->>UI: Normalized facts and coverage warnings via resolver
    User->>UI: Confirm relationship and rule
    UI->>R: verify with selection and version
    R->>A: Recheck current visibility
    R->>S: Request plus fresh facts
    S->>C: Compile and search original and variants
    C-->>S: Paths, safety and progress
    S-->>UI: Run, provenance and comparisons via resolver
```

This diagram describes the source path. Only local and mocked execution has been tested. The Vite alias selects local.ts or forge.ts. Separate output directories prevent an example-only bundle from being deployed by mistake. src/index.ts is the platform boundary. It binds authenticated identity and asUser readers. Only example pins and the saved version library use KVS.

src/backend/context.ts recognizes a selected root and bounded relationship sets. A link alone implies no policy. service.ts builds one of two finite templates, substitutes confirmed inputs and attaches a completion rule. The optional field supplies a whole-dollar edited amount. The compiler checks site, issue ID, timestamp, amount, selected edge and policy version against fresh observations. A confirmed review triggers a second exploration omitting only that mapping. Only explicitly supported semantics enter the engine. Versioned observations and a digest travel outside the search state. Repeated identical example requests derive the same ID from their semantic input. Timing is separate.

src/core contains no imports outside the core. Typed closures, state transitions, exploration, SCCs and repair templates are independently testable. benchmarks/reference.ts uses interpreted evaluation and its own queue and update loop. Both share validation, so differential tests cannot establish the validator is correct.

The preview can load four synthetic contexts through a local-only adapter. Evidence records the origin and the offline CLI rebuilds the model from the sanitized observation before rechecking both searches.

## From candidate to version

The UI sends a repair name. In src/backend/service.ts, resolveModel rebuilds the original, verifies it, regenerates the candidate set and applies the named change to a separate model. The new run has its own digest, findings and progress checks. Its applied field identifies the original result and the changed guards or effects. Returning to the original drops the selection. Repairs are one level deep, including combined templates.

The workbench keeps up to eight runs in React memory. A separate pin stores one replaceable example configuration. VersionLibrary.tsx uses the versions resolver for explicit saves, comparison, reopening and deletion. The Forge adapter is untested on a tenant. The preview uses localStorage and synthetic data.

1. Save verifies the request again, including user-context source reads. The model digest must match the displayed model.
2. src/backend/versions.ts derives a key from the account hash and a digest of schema, engine, owner, request, model digest and result summary. Excluding timestamps makes retries converge. The storage adapter requests create-only writes and rereads after a conflict.
3. List returns opaque connected IDs, origin and creation time. Open loads a single owner-scoped record, checks expiration and content identity, fetches fresh observations and reruns verification. Both model digest and summary must match. Compare also refreshes the active connected model. Deletion requires no access to former sources.
4. Each record has an 8 KiB application limit and 30-day lifetime. The list and admission check use eight results. Concurrent saves of distinct models or delayed query visibility can exceed that target. The list sorts the returned page only. There is no cross-account sharing. Offline evidence remains the way to replay historical observations after sources change.
