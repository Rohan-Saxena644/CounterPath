# Reading a result

|Classification|Interpretation|
|---|---|
|INVALID_MODEL|verifyModel rejected malformed input or bounds. Resolver input validation may reject earlier.|
|VIOLATION_FOUND|At least one replayed witness fails a modeled invariant. Check completeness separately.|
|INCONCLUSIVE|No concrete failure was found and required behavior is unknown.|
|NO_VIOLATION_UP_TO_BOUND|Supported search found no failure before a cut.|
|VERIFIED_WITHIN_MODEL|Supported search exhausted reachable states with every invariant satisfied.|

The last four are ordered by precedence. Completeness describes search closure only. Every connected import lists unsupported real workflow semantics, so a clean connected search remains inconclusive. One witness is returned per violated policy up to the finding limit. Omitted counts additional detected policies. Unseen states may contain further failures. A frontier closed entirely by already-seen successors requires no extra exploration. The optional time hook is cooperative between states. Interactive requests use deterministic bounds. A failed hosted invocation must be surfaced as a request failure.

Safety, valid completion, reachable deadlocks and stranded states are distinct. A verified invariant can hold vacuously if no work can finish. Completion requires at least one path of safe states ending in a completion state. Even if every state can finish, an unfair scheduler may loop forever. On incomplete runs a missing witness means unknown. Stranded counts are withheld. Static cycles are clues for inspection.

The repair lab reruns a finite list of modified models, compares the original failure paths and records remaining and newly observed policy IDs. A candidate earns a positive modeled verdict only with exhaustive exploration, no failed policy, at least one valid completion, no reachable deadlock and no stranded safe state. Source gaps still apply. No global minimum is asserted.

Applying a template in the sandbox creates a fresh verification request. The baseline stays reproducible. The revised model states which changes supersede the baseline assumptions. Its evidence also records the original summary and eliminated witnesses, which the replay command recomputes. The paired without-review experiment applies only to the original connected model.

Evidence binds the request, selected provenance, bounds, engine version and SHA-256 of stable model JSON. Recheck rebuilds example and source-derived models from confirmed inputs and the stored observation, interprets the recorded witnesses and compares deterministic results including all patches and the optional without-review baseline. It does not authenticate who collected evidence, verify timing, consult original sources or certify the organization.
