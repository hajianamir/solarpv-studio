# M02 explicit-base refresh and missing-work rebuild

## Candidate and result

Working-tree candidate on `arena/dac8b35f-solarpv-studio`, baseline `7fac7ec064b7c5a769f463b548f4209d588d70a5`. No commit/push/merge. The merged baseline had287registrations, no later diode seams/error contracts, and no later expression fixtures. Old conversation claims were not used as execution evidence. Fresh actual gates reproduced the independently audited9/51inventory before implementation.

| Explicit comparison base | Before | After | Stale |
|---|---:|---:|---:|
|53d382174fe660313d8a2bae9d1cec2e30705b64|9|**9**|0|
|935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b|51|**9**|0|

All remaining missing occurrences are the original Kimber set:8nested rain-unit expressions and1allocation occurrence with a previously rejected output-insensitive8to9byte mutation. **M02 remains release-blocking; both actual reference gates still FAIL exit1.** Missing-field fixtures were not exempted. No native Safari/field/standards/whole-model acceptance claim.

## Implementation and acceptance linkage

Plan: `m02-rebuild-plan.md`. Governing decision: ADR-038.

### B1 — refreshed source/gate inventory

Fetched the two missing historical commit objects without changing branches. Installed dependencies from lockfile (`npm ci --ignore-scripts`). Actual unchanged pre-rebuild gate commands failed9/51as expected; complete occurrence inventory agrees,0stale. Parent gate prints only first30plus21omitted; `before-inventory.json` enumerates all51distinct IDs/owners/expressions/ranges/lines. Reusable `scripts/report-m02-expression-inventory.ts` mirrors actual gate file scope and uses its unchanged extractor; missing history fails closed. Inventory is not a numerical acceptance substitute.

### B2 — reconstructed28direct witnesses

Independent generator `scripts/fixtures/physics/generate-m02-rebuild.py` uses pinned pvlib0.13.1/SciPy1.17.1 plus Python Decimal/math, not application outputs.28direct fixtures passed independent baselines, exact-node visits and output-changing mutations before registration:
-2ASHRAE guards: AOI60degrees,b=.05, independently computed IAM.95. Absolute5.01e-7allows half six-decimal API quantum plus binary noise, not empirical accuracy.
-7MPPT raw voltage/display occurrences: independently derived complete result objects.13boundary/display cases include below/equal/above each raw bound using exact1/256V offsets while displays coincide, and non-tie2vs3decimal displays. Negative measured voltage coefficients with explicit25C cold/cell inputs isolate zero temperature deltas. Absolute1e-10numeric tolerance; Booleans/messages exact. Synthetic coefficients/readiness metadata are not manufacturer evidence.
-4solar ENU/azimuth expressions: full geometric SPA output at35.69latitude,0longitude,2025-06-21T12:00UTC.24additional SPA cases cover northern/southern near-poles, other latitudes and UTC midnight at longitude±170. Explicit SPA altitude0m,pressure101325Pa,temperature12C,delta_t67s. Predeclared NOAA/SPA model-difference budget.1degree, not an accuracy guarantee; maximum observed coordinate difference.021988305281894327degree. Raw-angle/range checks avoid concealing invalid normalization with periodic metrics. No zenith/nadir or exact-pole uniqueness claim.
-15direct legacy diode expressions: independent SciPy Brent full81point traces and full result objects, mathematical-zero residual targets, unrounded Voc and derived sampled MPP/fill/efficiency. Explicit STC circuit parameters bypass summary-input extraction. Ordinary Iph10A plus deliberately nonphysical1000A stress. Absolute2e-9covers declared stopping budget(at most1.1e-9A in these cases), small root deviations and binary noise; rounded outputs must match, not merely fit within a display quantum. No extraction/product validation.

After these registrations, `direct-inventory.json` reports9/23missing,0stale,315records. Initial28can be replayed with `scripts/test-m02-reference-batch.ts m02-rebuild-`, which uses isolated captured pre-extraction diode source rather than undoing live production.

### B3 — strict expected-error capability

This rebuild **explicitly changes the harness capability**; it is not labeled an unchanged harness. Exactly one of expected/expectedError, exact name/message object, independentErrorJustification, exact supported native Error/RangeError/TypeError prototype, zero tolerance and no value encoding on errors. Independent calculation/source metadata remain mandatory. Throws are separate from returned values, preventing forged return markers. Baseline must throw exactly after visiting the selected node; mutant must also visit and produce a distinguishable outcome. Same error, unsupported/non-Error throw, import/binding/missing-export failure, unvisited node or internal probe/generator budget failure is not accepted coverage. Success-fixture behavior is preserved.

`test-physics-reference-errors.ts` passes positive and negative controls for ambiguous/malformed expectations, wrong type/message/prototype spoofing, missing independent justification, tolerance/encoding misuse, unexpected success, unchanged mutation, throw before node visit, import failure, internal generator budget, non-Error throw, returned marker forgery and ordinary success/baseline-failure behavior. New tests are wired into the package gate test entry. Textual justification alone is not evidence certification: independent fixture applicability still requires review.

Source extractor, direct binding, required-base selection, directory exclusions and operator/value perturbation rules were not changed.

### B4 — accepted diode helper extraction

Three pure exported numerical seams in the same module: evaluateLegacyDiodeResidual, evaluateLegacyDiodeAxis, solveLegacyDiodeAxis. Explicit numeric circuit/axis/fixed-coordinate inputs replace the inaccessible callbacks. Arithmetic/order, endpoint checks/preference, finite/NaN/infinity distinctions, tolerance,128step budget, errors, legacy extraction/translation, result shape and policy are preserved in tested cases. No separate reference-solver fallback or new fitting/adoption API.

`scripts/test-m02-diode-equivalence.ts` compares live production candidate against captured original source(`diode-before.txt`) and deletes temporary modules.126exact output/error comparisons pass: irradiance0/50/200/1000/1400,temperature-20/25/65/85,series1/2/10,legacy extraction including counterexample-family parameters,explicit parameters,invalid-domain cases and1000A stress. Full rounded points, unrounded diagnostics, shape and error names/messages match exactly. Equivalence tests are not independent physical references.

Three resolved observability witnesses:
- Lower-endpoint evaluation: synthetic underflow linear limit F(v)=1-v on[1,2]V,tolerance.1. Baseline returns1; exact flo0to1 perturbation returns1.0625. Zero reference tolerance.
- Initialization: same linear limit on[0,2**128]V,tolerance1e-10. Independently checked binary powers reach2V at midpoint127 and exact1V at midpoint128. Initializer0to1 permits127steps and throws instead. Zero reference tolerance. Huge-scale/underflow parameters are algorithm witnesses, not physical modules.
- Increment: Decimal precision300 proves root of1e-100-expm1(v)-v/1e100 on[0,650]V cannot meet1e-130A tolerance within128bisections, since midpoint>=650/2**128and expm1(v)>=v. Expected exact nonconvergence RangeError is the declared API budget contract; ++to--produces a distinguishable outcome after exact-node visits. Successful-return-only witnesses cannot distinguish that counter, so no false mutant kill is claimed there.

All22new occurrences(18helper+4parent) passed independent baselines/mutations **before registration**. Fourteen nested occurrences are now directly covered. Four introduced helper calls/dispatch obligations were covered too, not ignored. Five now-absent intermediate parent registrations were removed; four replacements registered, with callback literal folded into explicit coordinate dispatch. Original files are retained. `id-ledger.json` records14nested mappings,4introduced helpers and all5retired intermediate records/replacements. Those5records were created during this rebuild stage, not deleted from the merged287record baseline. Net manifest count287+28-5+22=332.

### B5 — fresh verification

Durable outputs in `m02-rebuild-evidence/`:
- `before-gate-*.txt`, `before-inventory.json`: actual pre-rebuild9/51FAIL,0stale.
- `direct-generation.txt`, `direct-initial.txt`, `direct-inventory.json`:28independent baseline/mutations PASS;9/23intermediate inventory.
- `error-controls.txt`: strict contract and fail-closed controls PASS.
- `helper-generation.txt`, `extracted-initial.txt`:22new independent baseline/mutation checks PASS before registration.
- `equivalence.txt/json`:126exact original/candidate output/error comparisons PASS.
- `generator-replay.txt`: all direct/helper fixtures and13MPPT/24SPA/two81point diode references byte-identically replayed.
- `all-registered.txt`: all332current registered fixtures executed with independent baseline/visit/mutation checks PASS, plus full component matrices and inventory fail-closed controls. Independent Python reevaluated the circuit at production's unrounded Voc: residuals-1.0299798514079583e-10A and-9.462587796660316e-10A; reported diagnostic differences0. Reported trace maxima satisfy tighter case-specific stopping budgets. API exposes only rounded trace currents, so exact hidden stopping residuals at every trace point were not independently reconstructed; the max diagnostic is compared to independent mathematical-zero budget and its expression sensitivity is checked.
- `after-gate-*.txt`: both actual historical explicit-base commands still FAIL exit1for9Kimber gaps. Expanded gate tests independently rerun all332registrations before source gate failure; this does not turn the failed required gate into PASS.
- `direct-isolated-replay.txt`:28initial witnesses replayed successfully against isolated captured pre-extraction source after live extraction.
- `branch-base-gate.txt`: gate against this branch's actual base7fac7ec PASS,22changed occurrences each independently executed. This narrower branch-diff PASS does **not** erase the9inherited Kimber gaps or satisfy the two required historical-base comparisons.
- `lint.txt`: PASS,93warnings/0errors.
- `build.txt`, `core.txt`, `smoke.txt`, `coverage.txt`, `bounded-diode.txt`: PASS. Core retains retired-unverified-bifacial stored-target WARN; smoke5/5is in-memory,not browser E2E; coverage is configured scope,not whole-engine assurance.
- `priority-mutations.txt`: baseline/equivalent periodic-remainder control PASS;5/5targeted incorrect mutants killed on assertions,including polar guard,ENU handedness and biased equation of time. No whole-engine mutation score.

Environment Node22.22.3,npm10.9.8,Python3.11.2; complete Python packages in `python-versions.txt`. Ignore-cache environment path `.cache/m02-rebuild-venv`. Model-policy/historical exports remain unchanged. Browser/native Safari, exact-head remote CI, export readback and whole-model UQ were not rerun; earlier audit receipts are not relabeled as fresh results. No remote root-cause inference or native-platform acceptance.

## Reproduce

Historical commit objects must be present; missing history intentionally fails closed. Numeric generators require pinned Python environment; TypeScript reference execution uses installed Node dependencies and system Python standard library for separate residual reevaluation.

```sh
.cache/m02-rebuild-venv/bin/python scripts/fixtures/physics/generate-m02-rebuild.py --helpers --check
npx tsx scripts/test-m02-reference-batch.ts m02-rebuild-
npx tsx scripts/test-m02-reference-batch.ts m02-extracted-
npx tsx scripts/test-m02-diode-equivalence.ts /tmp/diode-equivalence.json
npm run test:physics-reference-gate
npx tsx scripts/report-m02-expression-inventory.ts /tmp/inventory.json
PHYSICS_DIFF_BASE=53d382174fe660313d8a2bae9d1cec2e30705b64 npm run verify:physics-reference-gate
PHYSICS_DIFF_BASE=935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b npm run verify:physics-reference-gate
```

Last two commands intentionally still exit1. Working-tree identities and sourceHead are recorded in inventories; sourceHead is not a new commit containing this patch. Receipt hashes cover current files and generated logs,not an independent audit approval.

## Remaining work / rollback

Next: a separately reviewed exact fixture I/O/owner strategy for8Kimber bigint/DataView nested expressions, plus meaningful allocation sensitivity. No rounded Number conversion, dotted export alias, parent/component substitution, excluded-directory move or artificial guard solely to kill a mutant. Preserve2.0.0threshold/recompute policy and historical output distinction.

Stop on output/error drift, independent disagreement, stale/lost occurrence or any wrongly accepted insensitive/unvisited/error fixture. Selective extraction rollback restores `diode-before.txt`, its intermediate records and snapshot/test expectations; do not erase prior historical artifacts or unrelated work. If removing strict error support, remove its registered error fixture first. Full rebuild rollback is a selective inverse of these files,not git reset/clean. Both required gates remain red; do not merge or claim M02/release/field/conformity acceptance.
