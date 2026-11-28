# M02 continuation — exact Kimber helper evidence

> Historical snapshot: the allocation gap described below was subsequently resolved locally by the explicit primary-source capacity-boundary strategy. See [final allocation follow-up](m02-allocation-followup.md). Preserve this report and its receipt as evidence of the earlier blocked state.

## Outcome

Working-tree follow-up on `arena/dac8b35f-solarpv-studio`, source HEAD7fac7ec064b7c5a769f463b548f4209d588d70a5. Previous rebuild had332registrations and9missing against both historical bases. This turn addresses8nested rain-unit occurrences while explicitly leaving allocation sensitivity open. No commit/push/merge.

| Historical comparison base | Before | After | Stale |
|---|---:|---:|---:|
|53d382174fe660313d8a2bae9d1cec2e30705b64|9|**1**|0|
|935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b|9|**1**|0|

Remaining ID: `src/engine/reference/kimberSeries.ts#calculateKimberSeries#44ed4a00b6dc`, `literal:newArrayBuffer(8)`. **M02 is still release-blocking; both historical reference gates still FAIL exit1.**341records are registered and independently executed. Branch-base7fac7ec gate PASS is narrower and does not waive the inherited allocation gap.

## Scope and contracts

Plan: `m02-kimber-helper-plan.md`; decision: ADR-039. No rainfall arithmetic, endian defaults, threshold/replay policy, historical artifact, output shape or validation policy was changed. Parent still validates finite nonnegative rain and owns exactly one8byte DataView per request. The extracted `calculateKimberRainUnits(value,bits)` reuses that same scratch view; no per-rainfall/global buffer and no string/Number conversion in production. Export is a directly testable numerical seam, not a new validated user-input API.

Explicit harness capabilities added:
- Opt-in `js-exact-values-v1` input/expected encoding in a separate Node-only codec. `$bigint` is a canonical decimal integer string up to4096characters, decoded to native bigint; strict equality rejects rounded Number, string, null or a different integer even if numeric tolerances are huge.
- INPUT-only `$dataView` describes exact bytes,byteOffset,byteLength, bounded to4096bytes. Reject malformed/extra/unknown/ambiguous tags, non-byte entries and invalid offsets/lengths. Every baseline/mutation invocation gets fresh storage; encoded fixture JSON is never mutated. DataView expected outputs are deliberately rejected because generic object-key equality cannot prove byte equality.
- Fallback bigint perturbation stays bigint and adds a nonzero magnitude-derived integer rather than substituting a string. This is an explicit mutation-domain capability extension; operator mutation, source scope/extractor, direct binding, exact-node visits, error contracts and distinguishable-outcome requirements are retained. Existing undefined/value/error encodings remain backward-compatible.

`test-physics-reference-exact-codec.ts` passes large integers above2**53, canonical/malformed bounds/types, tag ambiguity, DataView expected-output rejection, byte ranges/offsets, non-aliasing/freshness and real exact-node fixture execution. A view-mutating fixture throws before its target on a dirty buffer, so shared baseline/mutant storage would fail rather than accidentally pass.

## Independent references / sensitivity (K1/K3)

Generator `scripts/fixtures/physics/generate-kimber-helper-exact.py` uses only Python Fraction/math/random standard library. Expected integer is `Fraction.from_float(value)*2**1074`, asserted integral. No application import/execution, application numeric output or production bit-decoding formula used as oracle. Detector output supplies IDs only. Descriptive model metadata is API contract, not scientific evidence.

182exact binary64 cases include zero/negative zero, smallest subnormal, largest subnormal, smallest normal, decimal examples, adjacent values, powers/exponents, maximum finite and deterministic random finite values. Each is checked twice in reverse order with one reused offset DataView; sentinel bytes outside its view stay unchanged, checking overwrite and view-relative behavior.

Eight independent helper fixtures use native bigint expectations and zero tolerance. All8exact nodes are reached and output-changing mutations pass. Three full-output parent witnesses cover changed add/remove nodes and newly detected threshold call. Their rainfall uses the smallest positive binary64 input: threshold0→1integer-unit perturbation suppresses strict cleaning and changes output; add/remove mutations also become visible. Exact Fraction O(n²) windows independently derive all event decisions/losses. Floating loss tolerance1e-12+2e-12relative, never integer/event slack.

All11fixtures passed baseline/visit/sensitivity checks **before registration**. Migration retains old files:2parent add/remove registrations are absent after call rewrite and replaced;8nested expressions map one-to-one by expression/occurrence to the exported helper;1new threshold call is covered. Ledger in `id-ledger.json`. Count332-2+11=**341**,0stale. Repeated `1n<<52n` occurrences remain distinct, not text-deduplicated.

## Preservation / regressions (K2/K4)

`test-kimber-helper-equivalence.ts` compares live candidate against captured pre-helper source(`baseline-source.txt`) in a temporary sibling module, then removes it.136exact in-memory full-object comparisons pass across cadence/window/grace/threshold matrix, subnormal/extreme rain, manual wash, unsupported input responses, drought,8,760sample annual input, intentional `[.1,.4,0]`/threshold.5policy witness and20existing fixture inputs. Exact comparison includes undefined fields and metadata; result hashes are supplemental serialized receipts, not substitutes for deep equality. This is implementation equivalence, not independent physical evidence.

Fresh tests:
- `focused.txt`:11independent exact-node baselines/mutations;182Fraction vectors checked twice with reused offset view; parent full-output witnesses PASS.
- `codec-tests.txt`: strict typed-fixture positive/negative controls PASS.
- `equivalence.txt/json`:136exact original/candidate full-object comparisons PASS.
- `generation.txt`, `replay.txt`: independent generation and byte-identical replay PASS.
- `all-registered.txt`: all341current registrations pass baseline/visit/output-sensitive mutation checks, plus prior MPPT/SPA/diode reference matrices and independent Python unrounded-Voc residual reevaluation. Prior receipt source identities remain historical; this receipt supersedes them for current edited source/test files without rewriting old evidence.
- `direct-registry.txt`:7direct parent bookkeeping/threshold witnesses PASS; helper evidence is separately executed.
- `cancellation.txt`: existing minimal/drought/extreme/strict binary threshold,144exact-rational cadence/window/grace/wash cases, annual and configured waterfall,35,040samples PASS. This internal alternate representation is not relabeled as an external physical reference.
- `pvlib-0131.txt`: independently executed pinned pvlib0.13.1 software comparison75cases PASS; maximum loss-fraction difference2.220446049250313e-16; annual85.36130136986301%. Bounded synthetic compatibility only; near-threshold intentional binary-policy distinctions are not forced into universal pandas equivalence.
- `policy.txt`: current/unavailable metadata, historical fixture preservation, raw project restore/current-policy recomputation, serialized waterfall and EN/FA rendered disclosure PASS.
- `exports.txt`: actual DOCX/XLSX/JSON writer readback and selected restore/recompute PASS. Not every real historic project.
- `lint.txt`: PASS,93warnings/0errors.
- `build.txt`, `core.txt`, `smoke.txt`, `coverage.txt`: PASS. Retired-unverified-bifacial stored-target WARN remains; smoke5/5is in-memory not browser E2E; coverage is configured scope,not whole-engine assurance.
- `gate-*.txt`: historical-base gates FAIL exit1for exactly1allocation gap each. Expanded gate tests run all341current fixtures; required gate failure is not reclassified as PASS.
- `branch-base-gate.txt`: against branch base7fac7ec PASS,33changed occurrences independently executed. Not historical M02 closure.

Browser/native Safari, exact-head remote CI, whole-model UQ and field/conformity acceptance were not rerun or inferred from these tests. No weakening/exception/excluded-directory workaround was used for a missing expression. Build pass is not native-platform acceptance.

## Allocation remains deliberately rejected

`kimber-allocation-rejected-draft.json` has an independently correct full-output baseline, but is **not registered**. `test-kimber-allocation-blocker.ts` asserts the unchanged-output rejection through the actual harness. Current fallback numeric perturbation changes the selected8byte capacity literal to12, still enough for every fixed8byte access; baseline/mutant outputs agree. Older narrative references to8→9also describe oversized-capacity equivalence, not current sensitivity evidence. `allocation-rejection.txt` records the rejection, with zero coverage credited. The negative control is CI-wired so later work cannot silently register it.

A meaningful insufficient-capacity strategy needs a separately reviewed harness sensitivity change with bounded resource/domain controls. Do not relocate allocation into excluded plumbing, insert an artificial guard solely to kill the mutant, remove the ID or claim a full-output component comparison closes it. None of those changes was made here.

## Reproduce / identity / rollback

```sh
python scripts/fixtures/physics/generate-kimber-helper-exact.py --check
npx tsx scripts/test-physics-reference-exact-codec.ts
npx tsx scripts/test-kimber-helper-registry.ts
npx tsx scripts/test-kimber-helper-equivalence.ts /tmp/kimber-equivalence.json
npx tsx scripts/test-kimber-allocation-blocker.ts
npm run test:physics-reference-gate
npx tsx scripts/report-m02-expression-inventory.ts /tmp/kimber-inventory.json
PHYSICS_DIFF_BASE=53d382174fe660313d8a2bae9d1cec2e30705b64 npm run verify:physics-reference-gate
PHYSICS_DIFF_BASE=935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b npm run verify:physics-reference-gate
```

Last two commands still exit1. The allocation negative-control test exits0only when the draft is rejected. Source HEAD is baseline,not a commit containing uncommitted edits; before/after inventory and final hash receipt identify actual working-tree source/manifest/artifacts. Standard-library helper generator needs no scientific dependencies; pvlib comparison uses prior ignored `.cache/m02-rebuild-venv` with recorded pinned package versions.

Stop on policy/output drift, inexact/type-coercing bigint equality, aliased input storage, unsupported tag acceptance, lost/stale occurrence or falsely credited sensitivity. Selective helper rollback restores captured pre-helper source and2retired records/removes11new ones, with snapshot/test wiring adjusted, preserving the previous diode rebuild and all historical artifacts. Codec support cannot be removed while typed fixtures remain registered. No git reset/clean, commit,push or merge. **M02 remains blocked by1applicable allocation expression against both historical bases.**
