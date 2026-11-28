# M02 final allocation — local expression-gate completion

## Outcome

2026-11-03; branch `arena/dac8b35f-solarpv-studio`; unchanged Git HEAD `7fac7ec064b7c5a769f463b548f4209d588d70a5`, plus the captured working-tree changes. **Both actual historical M02 reference gates now PASS**, not merely the narrower branch-base comparison. No commit, push or merge performed.

| Explicit historical base | Changed expressions | Missing before → after | Stale | Gate exit |
|---|---:|---:|---:|---:|
|53d382174fe660313d8a2bae9d1cec2e30705b64|35|1→**0**|0|0|
|935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b|63|1→**0**|0|0|

Registry:341+1=**342**, no duplicates/manifest validation errors. All342registered baselines, direct owner bindings, exact-node visits and distinguishable mutations pass. Inventory alone is not execution evidence; the actual gates include the full fixture suite. Inventory still says release BLOCKED deliberately: independent/native/CI acceptance is not inferred from this local result.

## Research and solution

The final ID is `src/engine/reference/kimberSeries.ts#calculateKimberSeries#44ed4a00b6dc`, literal8in `new ArrayBuffer(8)`. Default8→12oversizing is insensitive and remains **rejected**. It was not deleted, hidden, relabeled or exempted.

Retrieved primary ECMAScript es2025 source via GitHub, resolved annotated release tag to immutable commit `84b38ad852ff426795fa29cebc06949027336c64`, and verified source SHA256 `6a1f7273d2b349356bbeb4b47c500d8e9cb847bb14c7f012b0b86a42f8c6289b`. Source and clauses: [pinned standard](https://github.com/tc39/ecma262/blob/84b38ad852ff426795fa29cebc06949027336c64/spec.html), `sec-setviewvalue`, `sec-getviewvalue`, `sec-dataview.prototype.setfloat64`, `sec-dataview.prototype.getbiguint64`, `sec-dataview-buffer-byteoffset-bytelength`, `table-the-typedarray-constructors`. Float64 and BigUint64 require8bytes. For full fixed views at offset0, index+8>viewSize throws RangeError; capacity7fails,8succeeds,12also succeeds. Bounded machine-checked findings/tag/commit receipts are in `m02-allocation-evidence/`; the full upstream spec remains ignored cache, not vendored.

Added explicit opt-in fixture strategy `arraybuffer-byte-shortfall-v1`: only eligible fixed direct ArrayBuffer byte-count literal NbecomesN−1. Mandatory independent justification; success baseline required; bounded literal and AST/constructor restrictions. There is no new blanket runtime-error acceptance: the preexisting value-fixture mutant-only rejection capture already supports this outcome. Baseline/import/probe/visit/error rules remain intact. Unknown strategies, inappropriate targets, options/resizable forms, syntactic constructor shadowing/explicit rebinding, invalid capacities and unsuccessful baselines fail closed. This static check is not a general JavaScript global-integrity proof. See ADR-040.

The actual independent full-output fixture is freshly generated using the stdlib Fraction oracle; generation and execution occurred **before registration** (`before-registration.txt`). Only the selected8→7literal changes in temporary source; independent direct execution confirms native `RangeError`, not reporting metadata or probe machinery (`actual-mutation.json`). Production source is unchanged by this final work: original shared8byte buffer, numerical arithmetic,2.0.0exact-binary threshold/recompute policy and persisted provenance remain intact. This is a programming-resource boundary, not an extra physical-model validation claim.

## Executed verification

- `test-physics-reference-capacity.ts`: capacities0..16,separate float64write/biguint64read; opt-in8→7positive control. Default8→12, overprovisioned16→15and unused buffers remain rejected. Wrong numeric baseline, missing/unknown strategy/justification, error baseline, zero/fractional/oversized capacities, wrong AST/constructor, options, shadowing/rebinding, import/baseline exception and unvisited node controls pass. Source replacement/range test1000→999passes.
- `test-kimber-capacity-reference.ts`: actual full-output independent baseline, exact selected literal/source delta, exact-node sensitivity, direct native RangeError confirmation and source-unchanged assertions PASS.
- `npm run test:physics-reference-gate`: all342registered checks, strict expected-error and exact codec tests,182Fraction helper vectors,136exact full-object Kimber comparisons,126exact diode comparisons,13MPPT/24SPA/two81point diode comparisons PASS. Independent Python Voc residual reevaluation remains unchanged.
- Both explicit-base `verify:physics-reference-gate` commands exit0; changed counts35and63respectively, logs retained.
- `npm run lint` PASS(client/Node types and ESLint;93warnings,0errors); `npm run build` PASS.
- `npm test`, `npm run test:smoke`, `npm run test:coverage` PASS. Coverage is configured core scope, not whole-engine assurance. Stored unverified bifacial target remains WARN, not promoted.
- `npm run test:kimber:cancellation`, `npm run verify:exports`, `npm run verify:physics-registry` PASS. Smoke is in-memory integration, not browser E2E.
- Independent generator `--check`, pinned standard assertion and `git diff --check` PASS. Receipts hash current artifacts and relevant source/manifest files; prior reports/receipts remain historical snapshots.

## Reproduction

```sh
python scripts/research-dataview-capacity.py
python scripts/fixtures/physics/generate-kimber-capacity-reference.py --check
npm run test:physics-reference-gate
PHYSICS_DIFF_BASE=53d382174fe660313d8a2bae9d1cec2e30705b64 npm run verify:physics-reference-gate
PHYSICS_DIFF_BASE=935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b npm run verify:physics-reference-gate
npx tsx scripts/report-m02-expression-inventory.ts
```

Research replay needs `.cache/ecma-research/spec-pinned.html`, obtained with `gh api -H 'Accept: application/vnd.github.raw+json' 'repos/tc39/ecma262/contents/spec.html?ref=84b38ad852ff426795fa29cebc06949027336c64'`. It verifies the exact recorded hash; normal tests/gates do not require network or this cache. Fraction generators need Python stdlib only.

## Acceptance limits

This closes the previously observed **local M02 expression-coverage gap** with explicit harness extension and primary-source evidence, not an unchanged-harness claim. It does not establish independent auditor acceptance, field/model accuracy, whole-engine or standards certification, fresh exact-head remote CI, or native Safari. Native Safari's prior disk-access blocker is unresolved; WebKit is not a substitute. F19annual-worker independent execution is not supplied by author-local tests. No merge/release eligibility claim. Stop/rollback the narrow strategy and registration if independent reruns disagree; do not tune production, weaken sensitivity or waive selected-node/owner requirements.
