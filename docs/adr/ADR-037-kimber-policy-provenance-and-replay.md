# ADR-037 — Version Kimber threshold policy and make replay semantics explicit

Status: local implementation; expression evidence and remote/platform acceptance remain release-blocking. Supersedes ADR-036's metadata-version deferral only; no change to its independently supported rainfall arithmetic.

## Contract and compatibility

The independent review of d42dbad supports M-01/M-03 targeted repairs and identifies an S3 provenance gap: old and corrected results could carry the same modelVersion1.0.0. New current and unavailable Kimber outputs use modelVersion2.0.0, algorithmPolicy`exact-binary64-rain-window-v1`, and replayPolicy`recompute-raw-inputs-with-current-policy; not historical-output replay`. Version2is deliberate: a near-threshold policy difference can change a cleaning decision, not merely display precision. The existing modelId is retained as model lineage, not a promise of universal pvlib parity. The referenceSoftware field identifies the reference implementation, not equivalence at every threshold.

The authoritative leaf owns these fields. Annual evaluation copies them to soiling metadata; configured waterfall, JSON serialization and report/status consumers retain them. Limitations and English/Persian visible status and waterfall descriptions disclose exact binary threshold behavior and recomputation. This is additive result metadata; input schemaVersion1and raw project inputs remain unchanged. Unavailable leaf results carry current identity but never claim successful computation.

### Historical replay policy

Opening/restoring raw project inputs evaluates them with the installed current policy. It is **recomputation**, not reproduction of an old result. No mode silently executes the defective legacy accumulator. Existing historical export files remain byte-for-byte unchanged on disk; previous totals are not relabeled2.0.0or retrospectively certified. Previously exported numeric values can differ when raw inputs are restored. Version1.0.0was ambiguous across the old and corrected implementations; source/commit identity is necessary for forensic review. No generic historical numeric-output replay engine is added. Preserve old artifacts separately when comparing them with new calculations.

The historical v1reference-result fixture is kept separately under`scripts/fixtures/kimber-historical-v1.json`; it is a historical API-contract/reference example, not a claimed real project export. Tests ensure it stays unchanged while raw inputs produce new policy metadata. A project-schema round trip and serialized waterfall verify current identity and no giant weather/sample arrays in result metadata.

### Threshold witness

For hourly rainfall[.1,.4,0], window2h, threshold.5mm, initial loss.1, loss rate.024/day and grace.04day, the exact represented first two inputs exceed represented.5by2^-55. Current losses are[.1,0,.001]. Pandas floating rolling arithmetic can round to equality and yield[.1,.101,.102]. This is intentional binary-input policy, not decimal arithmetic or a claim of exact pandas compatibility. The independent review supplied this witness; it is a compatibility regression, not field validation.

## Fixture/evidence integrity

Existing Kimber/annual fixture **contract metadata** is updated explicitly; scientific targets, inputs, numerical tolerances and reference provenance are unchanged. A migration receipt compares numerical projections before/after. Scientific outputs are not regenerated from TypeScript to match a patch. Independent Python generator contract metadata is updated for reproducibility; this is not new numerical validation. Existing historical receipts remain untouched.

Six direct rainfall/window expressions have separate full-output Python Fraction fixtures, using O(n²) exact-window reconstruction rather than the implementation's bit decode/add-remove method. Their exact AST visits, independent baseline outputs and executed mutation sensitivity must pass using the unchanged reference harness. Five registrations referring to absent expressions are retired; their old files remain available and removed IDs are recorded. This does not waive coverage for their replacements.

One attempted allocation fixture was rejected because the unchanged harness found its8→9byte allocation mutation output-insensitive. It is not registered or counted as evidence. Eight nested-helper expressions cannot satisfy the harness's current direct-export binding contract without a reviewed binding/refactoring strategy. Together with allocation and inherited gaps these still prohibit release. The gate's scope, direct-owner checks, perturbation rules and baseline assertions are not weakened.

## Runtime/CI investigation

Exact-head GitHub annotations expose native Safari failing disk preflight with`BLOCKED_NATIVE_DISK_ACCESS`/`NotReadableError`before App/worker/PDF checks. This is not proof of an underlying platform cause or an App pass; a Mac/Safari reproduction and complete rerun are required. Node audit step runs`test:audit`; local reproduction reaches the stale-reference gate. Detailed redirected CI logs remain inaccessible, so that local result is not claimed as independently proven remote root cause.

The foundation annotation narrows the chain to`verify:uq:remaining`after three successful checks. Before rebuilding, the local prior dist inspection found an index chunk1003091bytes versus an unchanged1000000per-JS-file budget. The nested verifier itself rebuilds; an initial local invocation selected unpinned system Python and failed upstream prerequisites, so it cannot establish the remote failure's cause. A shared pure reference-kernel chunk is introduced without raising the budget, skipping files or claiming reduced total download/startup bytes. The UQ verifier now always prints the budget outcome and largest chunks, allowing future check annotations to identify this otherwise silent rejection. The Node audit step uses the existing bounded annotation wrapper, preserving exit status and command scope. Full verification outcomes belong in the follow-up receipt, not inferred from code.

## Review and rollback

Contract review: no rainfall formula, input schema, manual wash/grace or financial/research adoption gate is changed. Numeric review: target fixture numbers and compatibility policy remain explicit; new independent witnesses are not mistaken for whole-gate closure. Runtime review: production Chromium, bilingual disclosures, raw-project restore, serialization and relevant UQ/browser checks are required. Native Safari/Windows and full optional foundation integration are separate evidence requirements.

Rollback: selective inverse metadata/UI/chunk-layout patch with revalidation; never restore the known cancellation defect to imitate old output. Keep historic source/artifacts for comparison. The existing optional-reference disable control restores explicitly labeled screening/manual inputs, not historical numerical equivalence. Do not merge/release with missing expression/platform evidence or red CI.
