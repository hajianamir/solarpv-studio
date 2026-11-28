# Current-main audit follow-up plan

Reviewed base:53d382174fe660313d8a2bae9d1cec2e30705b64. Work is on the assigned arena/ad8b2ce9-solarpv-studio branch. The supplied independent report is a partial audit, not certification. This verification record predates publication. The user subsequently requested publication to main; changes will be published from the assigned session branch through a draft PR targeting main. Direct main commits are not performed in this session, and failed gates prohibit merge.

## Acceptance declared before production changes

- K01: reproduce M-01's [0.3,0.5,0] one-hour/zero-threshold witness, then require loss[2]=.001 within1e-14fraction. Owner calculateKimberSeries; propagate through evaluateAnnualReferenceLosses and configured waterfall without changing input schemas, provenance or opt-in behavior.
- K02: rolling rainfall must have no subtraction residue, preserve every materially positive accepted rain value, and use strict greater-than for threshold. Do not add an arbitrary epsilon or disallow zero thresholds. Specify binary-number boundary semantics; compare independent rational arithmetic and pvlib for unambiguous cases across15/30/60minute/daily cadence, windows, grace, washes, drought and caps. Add a full annual integration witness and browser import check if available. Positive equality/sub-ULP edge behavior must be explicit, not claimed universally identical to pandas floating rolling arithmetic.
- K03: retain linear traversal and bounded per-sample work; exercise35040annual records. Version calculation metadata to distinguish corrected results. No serialized schema migration or automatic financial adoption.
- P01: reproduce stale priority mutation test, repair actual directional sensitivity rather than demand rejection of equivalent modulo removal. Require passing baseline/equivalent control and assertion kills for all genuine mutants.
- G01: run exact audited-parent-to-working-tree physics gate and current-base-to-working-tree gate. Missing/stale independent expression records remain release blockers. Do not generate reference targets from implementation, waive expression rules or claim that component vectors close M-02.

Required checks: repository lint/build/core/smoke/coverage, existing Kimber/reference integration tests, new regression and mutation tests, full expression gate, affected import browser. No native Safari/Windows or field/tool certification inferred from Linux tests. Stop merge/release on red or unavailable required gates.

## Proposed numerical policy / rollback

Use exact integer accumulation of the finite nonnegative IEEE754 input values in units of2^-1074mm. This is representation bookkeeping, not a physical model change: each validated input is converted without rounding, additions and removals cancel exactly, and strict threshold comparison is exact for those represented inputs. No epsilon, rain quantization or positive-rain deletion. Exact equality of binary sums to a binary threshold does not always coincide with human decimal equality or pandas floating summation; document and test that boundary. Integers are at most about2100bits plus log2(window length); input traversal remains linear. Do not export BigInts or introduce shared mutable state.

Rollback: selective inverse patch only, with recalculation of imported annual losses and invalidation/review of derived sizing/finance by the user; no stored inputs are migrated. Do not silently restore known-false dry-window cleaning for release. If compatibility/performance is unacceptable, stop adoption of affected reference inputs pending a reviewed alternative.

## Review/evidence

Pending execution. Three internal review passes and observed results will be appended; these are not independent external validation.

## Executed outcomes and review passes

### Pass1 — ownership/contracts

Read Kimber validation, annual evaluation, import, waterfall and status surfaces. All accept zero threshold and finite nonnegative rainfall; no input schema or fallback/adoption owner is changed. The defect reproduced before production edits: regression expected[0,0,.001], observed[0,0,0]. The exact independent-auditor annual browser script in the supplied attachment was inspected and adapted to assert the corrected value; no whole attachment patch applied. Existing fixture targets/manifests are untouched. Source-level algorithm details and rollback are in ADR-036. **Plan adjustment:** retain existing result metadata/modelVersion rather than rewrite independent full-object fixtures under the guise of regenerated numerical evidence. Version1.0.0alone cannot identify the fixed implementation; source hashes in the receipt do. A metadata/provenance migration is deferred and explicitly not counted as implemented.

### Pass2 — correctness/evidence

Exact integer decoding was derived from binary64 normal/subnormal representation, using validated nonnegative finite numbers only; sign of accepted-0is irrelevant. Function-local storage prevents cross-call interference. Removal uses the identical encoding of the added value. Arbitrary epsilons, decimal rounding, rejecting valid zero thresholds and repeated whole-window sums were rejected. Regression covers MIN_VALUE, tiny rain, MAX_VALUE, mixed scales, strict binary equality/adjacency, .1+.2vs.3policy,144exact-rational cadence/window/grace/wash cases, cap, annual arithmetic and configured waterfall. Initial annual hand-energy assertion used an inappropriate1e-12Wh absolute-only tolerance; observed1.46e-11Wh arithmetic roundoff, corrected the test to fraction absolute1e-12plus relative2e-12 (8760additions×machine epsilon budget). Event decisions still use exact assertions/no tolerance. This adjustment is not concealment of a model mismatch.

Independent pvlib comparison script produced75cases each under explicitly installed0.13.1and0.16.1, max loss fraction delta2.220446049250313e-16. These are software/reference comparisons, not a field or proprietary-tool benchmark. Manual wash exact-timestamp policy is checked by rational tests; pvlib's date-only wash API is not falsely equated with it. The existing20Kimber and33annual integration fixtures pass unmodified, including timezones/serialization/fallback checks.

Priority mutation reproduction failed at the absent unique UTC-wrap source target, after its unmutated baseline. Replaced that obsolete target with two directional mutants (constant polar azimuth restored, reversed east handedness), added8existing independent SPA polar vectors, and require redundant-remainder-removal to pass as an equivalent control. All5genuine mutants are assertion-killed, baseline/control pass, and source copies are cleaned in finally. No production solar formula changed.

### Pass3 — runtime/delivery

Full repository lint, build, npm test, smoke and scoped coverage pass. The new numerical test is imported into the core runner, observed executing in both test and coverage logs. A production-bundle Chromium UI import of the complete8760hour synthetic witness passes and displays85.36130136986301%, not0%; the supplied independent pvlib value is85.36130136986304%. This proves bounded English Chromium import, not every locale/export/native platform. The35040sample engine case completes; two-pointer traversal remains linear. No hardware-independent browser responsiveness guarantee is made. No BigInt is serialized. Browser and numeric package commands were rerun after final test formatting, both exit0; browser check is registered in the existing CI Node matrix, but no new remote run is claimed.

## Required gate / CI stops

Initial audited-parent gate attempt stopped because the sandbox was shallow and lacked935b01a. Restored trusted history using `git fetch --unshallow origin`, without switching/creating a branch or changing source. Reran the actual audited-parent-to-working-tree gate: FAIL,62violations (30printed,32omitted). Current-main-base-to-working-tree gate: FAIL,17violations (12missing exact-expression records,5stale records). These counts describe the **modified working tree**, not the historical main report's54violations. No expression records were waived/deleted/relabeled, and the numerical tests are not represented as expression-level evidence. **M-02is NOT repaired.** New exact representation expressions need legitimate independently sourced executed sensitivity evidence as well as inherited gaps; this patch is not mergeable simply because component tests pass.

Read-only GitHub check-run lookup for exact supplied main SHA53d3821succeeded. Captured returned checks show Node20/22/24, physics gate and foundation FAILURE; selected Windows operational, Linux/Windows direct pvlib, geometry and container checks SUCCESS. No cause inferred solely from status, no checks restarted, and no fresh local-patch remote/platform success claimed. Native Safari, broad platform matrix and independent full-system/weather/field/standards work remain NOT_RUN here.

An initial Python provisioning command named nonexistent `services/pvlib_worker/requirements.txt` and failed; corrected to the existing pinned `services/pvlib_study/requirements.txt` in an excluded venv. Separate current pvlib environment uses0.16.1; full effective versions are in comparison outputs. Both environments are transient, not committed dependencies. Host timestamps may disagree with conversation date; preserve observed values only, not trusted calendar evidence.

## Disposition

- Implementation: **PARTIAL** overall (M-01andM-03bounded repairs implemented; M-02and metadata-version migration open).
- Verification: **PARTIAL** (listed local checks pass; required expression gates fail, no fresh remote/platform/independent full-audit acceptance).
- Release: **BLOCKED**. At verification time, no commit, push, PR, merge or release had been performed; subsequent publication does not change the blocked release assessment. Broad audit UNVERIFIABLE scope is unchanged.

Evidence: `main-53d3821-evidence/` and `main-53d3821-verification.json`. Rollback/adoption cautions: ADR-036. Prior reports and receipts remain historical and untouched.
