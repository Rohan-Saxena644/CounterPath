# Policy language v1

```json
{"op":"implies","args":[{"field":"issued"},{"op":"==","args":[{"field":"approved"},{"field":"revision"}]}]}
```

This predicate holds before issuance or when the revisions match. Use e and f in src/core/model.ts to author the equivalent tree. Literal booleans, safe integers and finite strings are values. Field names must exist in domains. All fields have nonempty homogeneous domains, at most 64 distinct entries. Effects copy a field or constant and must fit the target domain for every possible input. No arithmetic, script execution, remote lookups or dynamic collection expansion occurs.

|Operation|Operands|
|---|---|
|==, !=|Two like-typed values. Field comparisons to constants check membership.|
|<, <=, >, >=|Two numbers. A threshold can lie between modeled amounts.|
|in|One operand and one to 32 compatible literals|
|and, or|Two to 33 predicates|
|not|One predicate|
|implies|Antecedent and consequent|

The validator caps depth at 12, total predicate nodes at 1,024, fields at 48, actions at 64 and policies at 16. Model JSON is capped at 48,000 UTF-16 code units. The operator switch and closure compiler share a closed grammar. Rules must return booleans. Static membership is the supported collection operation.

Studio combines up to four explicitly confirmed comparisons under one completion implication. When selected, Confluence page version is recorded as the rule version. The exact model digest distinguishes rule edits under the same source version. Treat page content as reference text. Reconfirm after a source change.
