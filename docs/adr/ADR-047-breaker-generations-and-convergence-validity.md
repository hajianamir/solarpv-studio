# ADR-047 — Breaker probe ownership and five-path validity

Date recorded: 2026-11-03 (session governing UTC date).
Status: implemented for software-defect remediation; not engineering/model acceptance.

## Authoritative contracts

`CircuitBreaker.execute` owns asynchronous request admission and completion. A caller cancellation is not a provider failure and cannot consume one of the finite successful half-open probes required to close the breaker. A completed request owns only the state generation in which it was admitted; reset or transition invalidates that state ownership, not the caller's promise result.

`reconcile5PathConvergence` is a diagnostic of five named nonnegative finite annual-energy values. Its existing positive-energy ratio requirement is max/min <= 1.05. Filtering missing/invalid paths before evaluation changes the proposition being tested, and previously allowed two equal valid values to conceal three failed paths. No physical formula, ratio threshold, statistical distribution or stored target is changed here.

## Decisions

1. Add a monotonically incremented state generation on every transition/reset. Request completions may update breaker state or trial counters only while their generation remains current. Stale requests still settle for their original caller; stale non-cancellation errors retain the existing optional fallback behavior but cannot reopen the current breaker.
2. On same-generation half-open caller cancellation, return the attempted trial slot and release its in-progress count. Do not record a failure or serve fallback for AbortError. A failure in the current generation still reopens the breaker. Reset half-open success counts at each transition so a failed prior cycle cannot contribute successes to a later cycle.
3. Five-path input validation enumerates all five required names, rejecting NaN, infinities, negative values and runtime missing/wrong-type values. It does not filter them. Add `evaluationStatus` and `invalidPathNames`; invalid inputs return `isConverged:false` with unavailable numeric diagnostics. Existing numeric fields remain numeric (NaN/Infinity for unavailable values); JSON serializes nonfinite diagnostics to null, so consumers must honor the explicit status.
4. A valid zero-energy path is not missing, but is `zero_energy_unassessed`, not converged. Establishing comparable zero-generation coverage requires an explicit future contract. Positive finite values preserve the previous ratio computation, rounding and threshold.
5. The helper remains a diagnostic, **not an installed production five-path gate**. Tests call it from maintained `test:gateway`, already invoked by existing CI configuration. This closes the false-pass defect, not the open problem of aligning calculation boundaries and integrating a project gate.

## Acceptance and tests

`test-remediation-state-contracts.ts` covers:
- quotas 1, 2 and 4, repeated cancellations beyond the quota, no failure/fallback poisoning, successful recovery;
- concurrent probes at capacity, cancellation freeing exactly one slot, successful closure;
- stale success/error/cancellation after reset/reopen, while a fresh probe remains active;
- all five named paths, equal values, exact 1.05 boundary, above-boundary values;
- each path replaced by NaN, either infinity, negative, undefined, null and a numeric string;
- zero-energy explicit non-convergence.

These are software state/validation regressions, not independent physical reference fixtures. The state-test failed before the fix at the consumed attempted-trial count. Full worktree lint/build/benchmarks/smoke/core coverage and three gateway runs accompany the change. The HTTP transport-fallback contract test is separately expanded under ADR-046 clarification.

## Compatibility and rollback

No saved schema is migrated and no historical outputs are rewritten. Diagnostics with invalid paths intentionally no longer pass; consumers constructing the report interface must account for the new status fields. Pure computation remains clock/network free. Breaker generations affect only request lifecycle ownership, not provider parameters or auth.

Do not roll back by restoring false convergence or cancellation lockout. A regression requires a selective corrected state-machine patch and the same concurrency tests. Structural frost, strength schemas and five-path comparability still require separate accepted evidence. No release or conformity claim follows from these changes.
