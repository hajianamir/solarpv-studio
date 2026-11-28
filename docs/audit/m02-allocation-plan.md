# M02 allocation-boundary work package

Scope: final allocation expression44ed4a00b6dc. No production arithmetic,buffer size,guard,policy or AST inventory changes. Do not hide/reclassify the node. Existing default oversized mutation must remain rejected.

- A1 primary-source research: pin ECMAScript es2025 commit/spec hash; verify Float64/BigUint64 widths and DataView bounds algorithms. Independently demonstrate capacities0..16 for fixed buffers, separate reads/writes.
- A2 explicit opt-in arraybuffer-byte-shortfall-v1 fixture strategy: only directly selected positive bounded integer literal in the sole argument of unshadowed new ArrayBuffer; reduce NtoN-1. Require independent sensitivity justification and successful independently checked baseline. Baseline/mutant must still reach the exact node; unchanged output still fails. Reject unknown strategies, wrong AST/constructors, shadowing/rebinding, resizable/options forms, invalid capacity, error baselines, missing justification. No blanket allocation exemption.
- A3 prove fail-closed with overprovisioned/unused capacity and original oversized default probe; preserve wrong-output/import/unvisited controls. Generate the actual Kimber full-output Fraction fixture, execute before registering. No artificial production guard/metadata observer.
- A4 actual historical gates against53d3821 and935b01a must pass without missing/stale registrations; all342registered fixtures and prior equivalence/policy/export tests pass. Report author-local expression-gate completion separately from independent audit, CI/native Safari and release eligibility.

Stop/revert only this strategy/registration on baseline disagreement, unsupported target, unvisited or unchanged mutant credited or earlier fixture regression. Retain historical rejected draft, prior local receipts, versioned exact-binary/recompute policy and user work. No commit/push/merge.
