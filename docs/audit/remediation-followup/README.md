# Remediation follow-up: explicit dispositions, R3 lifecycle and R4 validity

## Status — do not read this as full audit closeout

Recorded session date: **2026-11-03 UTC**. Audit-supplied date labels and Git/runtime clock timestamps can differ; they are not rewritten to make them agree. Original artifacts and hash manifests remain unchanged. This document records the discrepancy, not proof of a historical execution date.

Implementation is **PARTIAL for the overall remediation program**. The local source includes prior R1 containment and unrelated desktop/microinverter work, which must be preserved and not accidentally included in a follow-up commit. No external engineering specialist, owner sign-off, field validation, native-platform acceptance or release approval is fabricated here.

## Auditor criterion 4 — explicit contract decision

The containment criterion is **unsupported soil evidence rejected as unassessed must not publish a successful comprehensive city/soil-strength response**. It is not a prohibition on every estimated response after a network failure. ADR-046 decision 3 intentionally retains qualified analytical transport fallback. The former handoff sentence “HTTP failures publish no city/soil strengths” was too broad and is superseded by this distinction, not retroactively treated as a passed literal requirement.

The maintained actual application HTTP test now executes both behaviors:

- repeated unsupported valid texture → no-store 502, `ok:false`, no city/soil payload;
- supported recovery → 200;
- upstream SoilGrids 503 at a different uncached location → no-store 200, `estimatedFromGlobalModel:true`, `isSoilLive:false`, `live:false`, local-model bearing provenance;
- initialized disposable database bytes remain unchanged through all requests.

An estimated label **does not establish safety** or enforce design eligibility. A fail-closed transport policy or explicit fallback opt-in would be a new compatibility decision, not a cosmetic change to the old criterion. It remains open alongside the unknown-strength consumer schema. No claim that this narrower definition is independently owner-ratified is made.

## Software fixes implemented

### R3 — cancellation and state-cycle ownership

Owner: `src/engine/dataGateway/circuitBreaker.ts`.

- Half-open AbortError returns the trial slot, releases in-progress accounting, does not count a provider failure and does not serve fallback.
- Generation identity prevents stale in-flight completions after reset/reopen from corrupting the new cycle's success quota, in-progress accounting or failure state.
- Every transition resets half-open successes; a failed old cycle cannot shorten a later recovery requirement.

Tests use quotas 1/2/4, repeated cancellation, concurrent quota exhaustion, mixed cancellation/success, and stale success/failure/abort while a new probe remains active. This implements and verifies the reproduced cancellation lockout fix; it does not certify every provider/service cancellation path.

### R4 — false convergence from omitted paths

Owner: `src/engine/core/annualYieldEngine.ts::reconcile5PathConvergence`.

- Requires all five named finite, nonnegative values rather than filtering failures away.
- Invalid paths are listed explicitly, return `invalid_paths` and cannot converge.
- Any zero-energy path returns `zero_energy_unassessed` and cannot converge; zero is not relabeled missing.
- Existing positive-energy ratio threshold and rounding remain unchanged.

Tests cover each path with nonfinite/negative/missing/wrong-type values, all-zero and mixed-zero cases, equal values and exact/above 1.05 ratio. This **does not close physical five-path parity or production enforcement**. The phase03 script's unused import is not represented as a gate invocation. Aligning AC/DC/export/storage/time boundaries is still required before installing a project gate.

Full rationale, acceptance and compatibility: [ADR-047](../../adr/ADR-047-breaker-generations-and-convergence-validity.md).

## Communication and legacy vectors

The repository README now describes unsupported-site rejection, atomic climate availability cost, retained transport fallback, lack of negative caching and unsafe interpretation of estimated/legacy strengths. This supplies user-facing documentation beyond the ADR; no new UI notification workflow is claimed.

The four original incomplete/overlapping/duplicate vectors still assert the deliberate rejection behavior introduced by R1. Supported-density variants still verify provenance. ADR-046 and CHANGELOG document their changed expectations. **Owner ratification remains pending**; implementing a test or receiving an auditor report is not authority to sign on someone else's behalf.

## Evidence and reproducibility

`state-red.txt`: executable pre-fix failure at half-open attempted-trial count. `state-before.txt`: first attempt blocked by absent tsx; `npm ci` repaired the missing locked dependencies, not production behavior.

`exits.txt` and named logs record three initial gateway processes, full lint/build/benchmarks/smoke/core coverage, and three final gateway processes including the new actual HTTP 503 test plus final lint. Test commands are maintained in `npm run test:gateway` (state contracts, soil parser/provider, soil HTTP, legacy gateway suite), not only ad hoc scripts. CI configuration already invokes that command; local execution is not remote CI proof.

Gateway replay:

```bash
npm ci
env -u VITE_REAL_INTERNET REAL_INTERNET=true npm run test:gateway
npm run lint
npm run build
npm test
npm run test:smoke
npm run test:coverage
```

Tests mock external providers; no live-source acquisition or live Redis test is asserted. HTTP tests use a real loopback application server and a disposable initialized database. Numerical benchmark retained-target bifacial WARN must remain visible. Coverage is the existing core-only selection, not whole-product coverage. Final per-command results are appended below after execution.

## Open work — explicitly not accepted or not completed

| Work package | Remaining obligation / stop condition |
|---|---|
| R1 full schema | Nullable/unknown strength across ClimateCity, overrides, persistence, reports and all foundation consumers; no unknown→zero/default substitution. Existing numeric-only atomic schema remains. |
| Legacy rock snapshots | Non-destructive provenance-aware migration/review; preserve original evidence and user-entered values. Generic structural defaults still exist; no mass rewrite authorized by a guessed mapping. |
| R2 frost/Broms | Reconcile path policy with an approved basis and verify applicability, site overrides, persistence and reports. No arbitrary replacement frost depth or FoS is installed. |
| R3 broader lifecycle | Fixed reproduced lockout plus cycle ownership; wider service/browser cancellation and native-runtime coverage still need their own tests. |
| R4 actual parity gate | Define common energy boundaries and integrate actual consumers, not merely tests; no tuning to force agreement. |
| Negative caching | Not implemented: requires bounded expiry, caller abort, no stale-success substitution and supported recovery semantics. |
| Owner sign-off | Four legacy-vector changes and acceptance-contract clarification need authorized ratification; cannot be self-awarded. |
| Independent artifacts | Auditor-supplied clean-run testimony acknowledged; external raw logs were not supplied as workspace artifacts and are not invented. |
| Remote CI / merge checks | Existing workflow wiring is not a successful remote run or required-branch-protection proof. No merge authorization. |
| Models and remaining audit | Bifacial independent reference, Vmp measured evidence, thermal/weather applicability, explicit POA contract migration, timestamp units, typed error telemetry, reproducible heavy receipts and whole-model reference remain open. |
| Platforms / standards | Native Windows/macOS/Safari, final container, qualified structural review, field evidence and conformity assessment remain absent. |

These items cannot responsibly be marked finished by changing text, fabricating coefficients, deleting caveats, or approving our own work. The next safe implementation priority remains R1 cross-consumer unknown-strength handling followed by R2 policy work; the discrete software fixes above do not waive that order of engineering risk.

## Executed final results

- Working tree: gateway three initial and three final independent process runs PASS; lint/build/benchmarks/smoke/core coverage PASS.
- Isolated candidate: archive of published `f8c343e` plus exactly the changed breaker, annual-yield engine, state tests, HTTP tests and gateway command; separate `npm ci` PASS. No unrelated desktop code was copied. Gateway PASS in three independent process runs; lint/build/benchmarks/smoke/core coverage each PASS. This is an isolated precommit candidate, not an auditor's independent execution or a checkout of a future commit.
- Lint: zero errors, 93 warnings. Benchmarks retain stored bifacial WARN. Smoke is 5/5 in-memory integration.
- Remote branch history was fetched and local history/index synchronized to published `f8c343e` without modifying any of 3,146 hashed working files. This resolves the checkout's missing-local-commit discrepancy while preserving unrelated work.
- Documentation remains PARTIAL for program closeout; R3 cancellation fix and R4 invalid-path rejection are VERIFIED_WITHIN_SCOPE under ADR-047's software criteria. R4 production parity, R1 full schema and R2 engineering-policy work remain open. Release NOT_ASSESSED.
- Raw logs contain runtime clock timestamps; original R1 evidence is not rewritten. New follow-up logs have trailing whitespace normalized for patch hygiene without removing diagnostic/result lines.
