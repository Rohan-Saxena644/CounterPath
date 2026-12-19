# Concurrency and stale reads

A single transition checks its guard against a snapshot and computes every assigned value from that same snapshot. The next actor sees the combined update. Each enabled action is one possible scheduler choice. The state includes information visible to future decisions.

|Step|Purchase revision|Approved revision|Cached revision|Meaning|
|---|---:|---:|---:|---|
|Initial|1|0|0|0 represents absent authorization|
|Approve|1|1|0|Finance signs|
|Read|1|1|1|Automation snapshots the signature|
|Edit|2|1|1|Requester edits the amount|
|Issue|2|1|1|A stale snapshot passes a presence check|

Enable Split read and commit to generate this trace. Even when Finance reapproves revision 2, the cache may still say 1. CurrentSnapshot captures that failure independently of CurrentApproval. The combined patch checks both at commit. Without the split option an Issue step is indivisible. No worker threads, real purchases, assumptions about thread memory models, wall-clock fairness or hidden operations participate.

For n independent single-use tasks there are n! complete orderings and 2^n subsets. Remembering the last actor would distinguish some otherwise equivalent subsets. The benchmark models intentionally omit such history. Retries are bounded to one extra fulfillment. A security review persists across edits in this abstraction. Change that model before using it to interpret a revision-specific security policy.
