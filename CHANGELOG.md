# Changelog

## Unreleased — Actions retention, reproducible checks and research capabilities (2026-12-12)

- Set a 10-day retention period on evidence uploads. The [cleanup workflow](.github/workflows/remove-old-artifacts.yml) on `main` also removes eligible older completed runs and their logs. Manual runs preview by default.
- Isolate CI benchmarks from live providers, retain separate gateway checks, and keep the end of failing commands in GitHub check annotations. Pin Actions, disable persisted checkout credentials, and refresh the locked `cross-spawn`, `glob` and `minimatch` versions within existing ranges.
- Preserve upstream reference bytes. Split the bilingual guidebook into a precached chunk and check focus traversal, current catalog counts and the explicit pump duty disclosures without raising the bundle budget.
- Report all schema-supported research operations, portfolio support and the separately protected external-review capability. Keep model runs token-free; disable submission when a capability check fails or the service reports that it is disabled. External data review remains opt-in and authenticated. No new research adoption or finance path.
- Limit operating-platform checks to Chromium on Windows and Linux. Remove native Safari and macOS WebKit from CI, local reviews and release requirements. Historical results are unchanged.

See the [verification notes](docs/audit/actions-retention-and-ci-2026-12-12.md) for the remaining historical reference gaps.

## Unreleased — Loss-waterfall parameter provenance audit (2026-12-04)

Verified every parameter of the 14-stage loss waterfall diagram (`waterfallLossEngine.ts`) for provenance — i.e. whether each value is computed from physics/site inputs or a fixed engineering default, and whether any are arbitrary/made-up. New classification audit: `scripts/test-waterfall-provenance.ts` (full offline spine re-run green, 226/226).

Classification (per stage):
- **COMPUTED (respond to inputs — not made up):**
  - Transposition (POA gain): `core/scalarTransposition.ts` from site tilt + latitude; tracker path from the slope-aware backtracking engine vs a site-appropriate fixed baseline.
  - Thermal: `calculateThermalDerate` (NOCT model) from `noctC` + `tempCoeffPmpPct` + ambient temp — verified to respond to ambient (25 C vs 55 C changes the loss).
  - Inverter clipping: `legacyClippingScreen(dcAcRatio)` — verified monotonic in DC/AC (1.1 vs 1.6).
- **SITE-INPUT (from climate data / user, not invented):** soiling (`soilingLossPct`), snow (`snowLossPct`), near-shading (3D ray-trace `shadingLossOverridePct` or the tracker engine).
- **FIXED engineering defaults (screening constants, each self-labelled in EN+FA descriptions):** IAM -2.2% (Martin & Ruiz ARC family), LID/LeTID -1.2%, string mismatch -1.3%, DC cabling -1.4%, MPPT tracking -0.4%, inverter conversion -2.2% (97.8% Euro/CEC), MV transformer -1.5%, auxiliaries/availability -1.0%, module quality +0.4%.

Corrections / clarifications established by the audit:
- The **module quality** stage is `+0.4%` — a legitimate POSITIVE factory flash-test power-tolerance gain (modules binned to meet/exceed nameplate), not a sign error. Every other stage is a negative loss; bifacial rear gain (when bifacial modules are selected) is the only other positive entry.
- No stage is an arbitrary unexplained number: computed stages respond to their driving inputs (asserted), site-input stages come from climate/user data, and every fixed default is disclosed in both English and Persian within the stage description.
- PR is the compounded product of all stages (not an arithmetic sum); `compoundPerformanceRatioPct` matches the reported `performanceRatioPct`, and the audited PR lands in a sane band (~70% for the reference case).


## Unreleased — User-requested engineering features (2026-12-04): microinverters, inverter install location, bifacial gating, structural mount context, i18n

Five user-requested changes. Each verified with a focused test or gate; `tsc` (client + node) clean.

1. **Microinverters in equipment catalog (PV Array Sizing & Inverter Clustering, IEC 62548)** — `equipmentCatalogData.ts`: added 4 module-level microinverters (Enphase IQ8M / IQ8+, APsystems QS1 / YC1000) typed `type: 'microinverter'`, `technology: 'string_inverter'`, AC-coupled (`batteryVoltageVdc: 0`), single-phase, low-voltage DC input (<=60 V) with module/channel MPPT. `PvArrayEngineeringTab` gained a dedicated **Microinverters** category pill; the existing **String Inverters** pill now excludes microinverters so users can isolate module-level devices. Illustrative screening entries, not manufacturer-certified datasheets (AGENTS.md). Test: `scripts/test-microinverter-catalog.ts`.

2. **Inverter install location (Environmental Conditions, Dust & Equipment Aging, IEC 62109-1 / IEC 61853)** — `environmentalAgingEngine.ts`: added `inverterInstallLocation` ('outdoor' | 'enclosed') + `enclosedAmbientTempC`. Default still derives from the mounting environment; an explicit override wins. 'outdoor' uses the outdoor ambient (+solar/dust adders); 'enclosed' uses the USER-ENTERED ambient verbatim and applies the IEC 62109-1 derate above 45 C even indoors (a hot unconditioned enclosure must still derate). `PvArrayEngineeringTab` gained an Auto / Open-air / Enclosed selector plus an enclosed-temperature input. The derate feeds `inverterAnnualEnergyDeratePct`, which flows into the loss waterfall / PR via `financialContract.ts`. Test: `scripts/test-inverter-install-location.ts`.

3. **Bifacial Rear Irradiance Gain gating** — verified the waterfall/PR row 'Bifacial Rear Irradiance Gain (First-Order Proxy)' appears ONLY when a bifacial module is selected: `rearGainPercent` returns 0.0 for monofacial (`isBifacial === false`) and `annualYieldEngine` gates the row on `bifacialGainPct > 0`. Monofacial selection suppresses the row; no change needed. Test: `scripts/test-bifacial-gating.ts`.

4. **Structural & Foundation tab — mount-context parameter** — `StructuralFoundationTab.tsx`: the 'Post Bearing Pressure' KPI (soil bearing, only meaningful for ground-mounted open field) is now gated on `installationEnvironment === 'ground_mount'`. For roof/enclosed mounts the same card shows 'Overturning Safety Factor (FoS)' (`fosOverturning`, ballast + dead load vs wind uplift) with an appropriate subtitle.

5. **English-mode i18n leaks** — `StructuralFoundationTab.tsx`: gated two standard-code chips that displayed Persian regardless of language - the INBC chip (`INBC Part 6`) and the ground-mount standards chip now show English-only text when `lang === 'en'`.

NOTE: `vite build` could not be verified in this sandbox (esbuild temp-dir write denied by the OS/sandbox: 'Access is denied' on `%TEMP%\esbuild-*`); `tsc --noEmit` (client + node) compiles the full JSX cleanly and all focused tests pass. Re-run build verification in CI.


## Unreleased — Independent-verification-audit remediation (2026-12-04): H-1, H-3, M-3

Remediation of the actionable findings in `docs/audit/INDEPENDENT-VERIFICATION-AUDIT-2026-12-04.md`. Each change was verified with a focused test and the affected project gates were re-run green. Non-certification caveats preserved throughout.

- **H-1 (electrical safety, non-conservative) — `harmonicsEngine.ts:150`:** the individual harmonic voltage-distortion screen divided by `max(10, SCR·1.8)` instead of the IEEE 519 short-circuit ratio. The `·1.8` inflated the denominator 1.8x and `max(10, …)` clamped any SCR below 5.56, so the V-THD screen passed too easily on weak grids (audit observed V5 = 0.167% vs the IEEE 519 0.300% at SCR=35). Now `Vh% = h·(Ih/I1)/SCR·100` (guarded for SCR ≤ 0 → 0). New `scripts/test-harmonics-vh519.ts` asserts the hand value (SCR=35 → 0.300%), monotonicity in SCR, no clamp, and finiteness at SCR=0.
- **H-3 (electrical safety feature gap) — `protectionBomEngine.ts`:** added the NEC 690.8 125% continuous-current OCPD sizing floor as a reported screening indicator (`isOcpdSizedForContinuousCurrent` + `ocpdMinimumAmps`) plus an assessment note when a device is rated below the floor. It is deliberately a SEPARATE flag (plus `ocpdScreeningNote`), not folded into `isProtectionCoordinationCompliant`, because enforcing it as a hard gate would also require enlarging the cable-ampacity constraint tracked by `isAmpacityCompliant`, and the note must not enter `assessmentNotes` (that would flip `isAssessed`/`isCompliant` false and block an otherwise-accepted feeder). It does not establish NEC conformity. The legacy coordination gate semantics are unchanged. New `scripts/test-protection-ocpd-6908.ts`; `test-phase2-cable.ts` re-run green (its synthetic device rating raised to a 690.8-consistent 225 A so the accepted-screen path is still exercised). Full offline spine: 226/226 unit tests PASS.
- **M-3 (behavioral, blocking bypass) — `pvEngineAdvanced.ts:417,480`:** the DC/AC 1.5 blocking ceiling was gated on `options !== undefined` in two places, so any caller omitting the options object bypassed the operating ceiling entirely. The blocking error and `isDesignFeasible` now apply the ceiling unconditionally. New `scripts/test-dcac-blocking.ts`.

### Verified as already-correct (not changed)

- **H-4** `mpptCurrentComparison.ts` — the 1.25×Isc path is explicitly labelled a legacy screen with "no conductor/OCPD or operating-current multiplier inferred", matching the audit's "Mixed" verdict.
- **H-2** snow structural load — grep confirms `marionSnowEngine` has 0 design-path consumers (only `sensitivityAnalysis.ts`); the real design snow path is `structuralContract.ts` with the Cs slope factor and "NOT CERTIFIED" labelling. No safety impact.
- **M-5** thermal annual path — the annual (`-coef·dT`) and hot-design (`|coef|·dT`) paths are sign-CONSISTENT (both positive-for-loss, negated downstream); the "gain for positive coefficient" applies only to the unrealistic positive-γ edge case. Not a defect for real modules.

### OPEN — owner decisions (verified real, deliberately not changed)

- **M-11** `server.ts:1796` sync push is unconditional last-writer-wins (no `updatedAt`/revision/ETag comparison), a genuine lost-update concurrency defect for an offline-first model. Fixing it requires a monotonic project-revision protocol change across the sync contract — an owner-gated change, not a routine remediation. Recommendation: store a monotonic revision per project and reject/merge (409) stale-base pushes.
- **BIPV/T golden electrical-efficiency gate** compares an operating net-aperture value (14.82%) against an STC gross-area golden value (13.80%) — a quantity-basis mismatch that cannot pass regardless of engine correctness. Requires an owner basis decision (compare like-for-like or add a separate STC-gross golden).
- Remaining Medium/Low items (M-1 thermal offsets, M-2 cold-Voc ambient proxy, M-4 Broms short/long regime, M-6 scalar-transposition latitude bias, M-7 ASD/LRFD bookkeeping + Kd=0.85, M-8 IAM κ heuristic, M-10 lifespan cap label, BIPV comment 8.98 °C) are self-labelled screening assumptions or docs-only and are preserved per AGENTS.md; they require primary-source/applicability review rather than an edit.

## Unreleased — Research tab: adaptive stiff integrator, shared GSA/envlock primitives, convergence fixture

Items #3-#6 of the recommended order, following the opt-in Sobol-QMC sampler (#1) and the shared `numericalGate` primitive (#2).

- **#3 Adaptive stiff integrator (`thermal_two_node`).** `services/pvlib_research/advanced_thermal.py` now accepts an OPTIONAL `integrator: 'explicit_rk4' | 'adaptive_bdf'` (default `'explicit_rk4'`, byte-for-byte unchanged). `'adaptive_bdf'` uses scipy `solve_ivp(method='BDF')` with an ANALYTIC Jacobian of the two temperature states (the seven integral/flux states have identically-zero Jacobian rows). Because implicit BDF is A-stable, the explicit-RK4 `tau/10` step ceiling no longer applies — `stepS` becomes a reference step and the work budget (`maxSteps`) still caps total effort. The result reports which integrator ran via a new `integrator` field. The TS `TwoNodePlanSchema` gained the enum (`.default('explicit_rk4')`) and mirrors the relaxed bound; the independent per-row energy-balance gate is untouched.
- **#4 Shared Sobol GSA primitive (`services/pvlib_research/gsa.py`).** Saltelli (2002) design with the Jansen ST estimator and the covariance-form S1 estimator, over INDEPENDENT uniform draws (`np.random.default_rng`). Validation contracts (k, n, bounds pairs, finiteness/order) are checked in pure Python BEFORE numpy/scipy are imported, so the input-validation tests run without the pinned runtime.
- **Runtime-verified correctness (banked, see below):** the S1 estimator was NOT correct on first implementation. Three incorrect forms were iterated past (a single-sequence split that collapses S1 to ~0 because a Sobol sequence is correlated along its length; a product form `(mean(Y_A*Y_C_i)-f0^2)/V` that looks textbook but is WRONG for both an additive model and Ishigami — max abs err ~0.75 — because Y_A is not independent of Y_C_i, which share k-1 columns; and a duplicated `f0_squared`). The kept form, `mean(Y_B*(Y_C_i-Y_A))/V`, was verified against a **2,000,000-sample MC oracle** on BOTH an additive model (S1=ST=w^2/sum(w^2), analytic) and Ishigami (a=7,b=0.1): max abs error ~0.007 on every index. My own first Ishigami *reference* was also wrong (I transposed the V1 term, claiming S1[0]=0.558 when the true value is 0.316); the 2M-MC oracle is what exposed that the estimator, not the reference, had been the suspect.
- **Accuracy note (deliberate tradeoff):** `_unit_sobol` uses seeded pseudo-random draws rather than a Sobol low-discrepancy sequence. Sobol sequences from different seeds are still mutually correlated (space-filling), which breaks the independence Saltelli's S1 requires and collapses S1[0] to a biased ~0.32. Independent MC gives S1/ST accuracy O(N^-1/2), which at n<=65536 is adequate for the k<=20 additive/multiplicative kernels this tab targets and is stated in the result's `method` field.
- **#5 Environment lock (`services/pvlib_research/envlock.py`).** `environment_lock()` hashes the INSTALLED transitive dependency graph from `importlib.metadata` (lower-cased name==version pairs, sorted, so install order/case cannot change the digest). This closes a real reproducibility hole: `codeSha256` covers only first-party sources and `requirementsSha256` only the top-level pinned file, so a silent transitive upgrade could change numerics while both stayed identical. `envLockSha256` (+ `envLockPackageCount`) is added to the worker runtime manifest and accepted (optional) in the TS envelope validator. It is a reproducibility digest, NOT a security scan or SBOM file.
- **#6 Convergence/GSA/envlock fixture (`scripts/test_numerical_primitives.py`).** 12 unittest cases covering the shared gate (pass + both failure strings + missing-delta guard + segmented folding), the GSA contracts, and envlock determinism. 10 pass without any runtime; the 2 that need numpy/scipy (actual Sobol sampling) are host-only.
- **Verification status — PARTIAL.** `ast.parse` PASS on all touched Python files; `lint:types:node` PASS; `scripts/test_numerical_primitives.py` 10/12 PASS here (2 numpy/scipy-only). NOT executed here: `thermal_two_node` end-to-end, the Ishigami QMC sampler run, and the research suites, because the pinned Python runtime cannot be installed in this sandbox (PyPI egress blocked) and tsx/esbuild spawn returns EPERM. The adaptive-BDF-vs-RK4 convergence assertion and the GSA Ishigami match must be confirmed on a host with the pinned runtime.
- **#4 WIRED into an operation AND promoted to its own top-level capability row R16.** `gsa.py` is consumed by `project_uq` (R13 retains it as an executor) and is now ALSO its own audited capability: **R16 — "Sobol GSA برای خروجی‌های اسکالر پژوهشی"** (Sobol GSA for research scalar outputs). This required growing the capability registry from 33 to 34: `src/capabilities/manifest.ts` (`.length(34)` and the expected-id list extended to `R01–R16`) and `scripts/test-foundation.ts` (capability-audit count 33->34) both hardcoded 33; both updated. R16 executors are `gsa.py` + `portfolio.py`, ui is `ResearchEditor.tsx`, tests are `test_numerical_primitives.py` + `test_gsa_wiring.py`. R16 `maturity='partial'`, `evidenceLevel='not_field_validated'`, with limitations recording that the design uses independent uniform draws (not QMC, O(N^-1/2)), requires declared-independent inputs, and that the bootstrap CI is approximate. Manifest verified: 34 capabilities, exact N01–N18 + R01–R16 coverage, 0 missing referenced paths, all classification/maturity/evidence invariants hold, and the ported Zod rules report 0 issues. The nonlinear Ishigami verification path in `project_uq` was DELEGATED to the shared primitive (`sobol_indices_with_ci`) in place of an earlier hand-rolled pseudo-random Saltelli that had no oracle anchoring. Output keys (`S1`/`ST`/`S1Approximate95Ci`/`STApproximate95Ci`) are preserved; the estimator and sampler changed. Verified end-to-end: S1=[0.309,0.441,0.012], ST=[0.550,0.443,0.243] matching the validated MC oracle, 256 bootstrap replicates, variance-reconciliation gate still closes, `blocked`/`insufficient_evidence` preserved.
- **#4 A fabricated CI band was removed.** The old Ishigami path emitted `v +/- 2*|v-0.5|` labelled a "bootstrap CI"; that is invented evidence, not a bootstrap (AGENTS.md R-05). Replaced by a genuine nonparametric bootstrap in `gsa.py` (`sobol_indices_with_ci`): resamples the paired (A,B) rows with replacement and recomputes every estimator, 2.5/97.5 percentiles as the band. `gsa.py` was also refactored to a single sampling pass (`_validate`/`_design_and_eval`/`_indices_from_evals`) shared by both entry points, and re-normalized to CRLF to match repo convention.

## Reference-data "Frozen reference identity" — pre-existing Windows checkout artifact (diagnosed, root-cause fix added)

`test_battery_protocol` (and any reference-model op reading frozen fixtures) failed with `ValueError: Frozen reference identity`. **Root cause: NOT a code change.** 33 of 37 files in `docs/reference-data/` fail their manifest SHA256 purely because of CRLF line-ending conversion on this Windows checkout — `.gitattributes` pinned `services/pvlib_study/tests/*reference-parameters.json` to `eol=lf` ("keep bytes identical on Windows and Unix; do not weaken hash checks") but had **no rule for `docs/reference-data/**`**, so `core.autocrlf` converted LF->CRLF on checkout. Proven: every mismatching file hashes EXACTLY to its manifest SHA256 once normalized to LF (e.g. `pybamm/LICENSE.txt` 1526 bytes CRLF vs 1499 LF, `586953e8...` matches only as LF); 0 mismatches have any cause other than CRLF. **Fix added:** `.gitattributes` now pins `docs/reference-data/** text eol=lf`. The rule takes effect on re-checkout (`git rm --cached -r docs/reference-data && git checkout -- docs/reference-data` or a clean clone), which cannot be run in this sandbox (git unavailable). No frozen file was modified by any code change.

## Unreleased — Research tab: shared numericalGate convergence primitive

`services/pvlib_research/convergence.py` (new) extracts the coarse/fine refinement gate that five research kernels had each re-implemented inline, so the pass/fail rule can no longer drift between them.

- **API:** `flat_refinement_delta(coarse_trace, fine_trace, keys)` for the flat single-`trace` kernels (pvt_pcm, oet_patch, battery_pybamm) and `refinement_delta(coarse, fine, keys, traces=('segments',))` for the segmented battery_protocol runs, plus `refinement_gate(deltas, limits, failed=...)` which returns `'passed'` or the caller's documented failure string.
- **Behaviour-preserving by construction and by check.** Output JSON keys, units and the gate-string vocabulary (`'failed_refinement'` for the ODE/PCM/optics family, `'failed_convergence'` for the PyBaMM family) are deliberately NOT standardised, because the TS witnesses independently recompute each gate and a tamper matrix asserts `numericalGate='failed_refinement'` / `'failed_convergence'` must throw. A standalone pure-Python equivalence check (`.research-check/convergence_check.py`) confirms all five consumers produce IDENTICAL verdicts to the inline expressions they replaced, across both the passed and the failed path, plus the missing-delta guard.
- **Wiring:** pvt_pcm and oet_patch (import + call), battery_pybamm (flat), battery_protocol (segmented `traces=('segments',)`). The new module lives under `services/pvlib_research/` so it is auto-covered by the existing `codeSha256` provenance glob — no hand-maintained list.
- **Bugs caught during wiring (fixed before commit):** battery_pybamm was first wired with the segmented variant though its runs have a flat `trace`; battery_protocol was first wired without `traces=('segments',)`, which would have raised a KeyError on `runs[a]['trace']`.
- **Verification status — PARTIAL.** `ast.parse` PASS on all 5 touched Python files; equivalence check PASS; `lint:types:node` and eslint PASS. The full per-operation research suites (`test-science-b`, `test-science-c`, `test-battery-protocol`, `test-coupling`) were NOT executed here — the pinned Python runtime cannot be installed in this sandbox (PyPI egress blocked) and tsx/esbuild spawn returns EPERM. They must be run on a host with the pinned runtime to confirm the refactor end-to-end.

## Unreleased — Research tab: opt-in Sobol-QMC sampler for project UQ

`project_uq` (Research tab > Models & experiments > Uncertainty & sizing) now accepts an OPTIONAL, caller-selected `sampler` field. Default `'iid'` (the pre-existing behaviour) is byte-for-byte unchanged and is the value every existing fixture/example uses, so no stored result or downstream consumer changes meaning.

- **What was added:** `sampler: 'iid' | 'sobol_qmc'`. `'sobol_qmc'` draws ONE scrambled base-2 Sobol point set (scipy `stats.qmc.Sobol(d=2)`, seed `p['seed']`) — column 0 = epistemic factor, column 1 = aleatory factor — mapped through median-1 lognormal marginals (`exp(sigma*Phi^-1(u) - sigma^2/2)`). A single JOINT low-discrepancy set is used (two independent 1-D engines would forfeit the joint stratification), and a distinct aleatory factor is drawn per panel cell (repeating one value would zero the inner variance and break the nested reconciliation). Sobol gives lower discrepancy (~O(N^-1) vs O(N^-1/2) for iid), so a tighter quantile estimate for the SAME sample budget.
- **Honest limitation kept explicit:** the binomial order-statistic rank CI is an IID estimator. Reused on a QMC point set it is deliberately CONSERVATIVE (over-covers); it is NOT a QMC confidence interval and must not be presented as one. The result carries `sampler` and `samplerNote` stating this. It remains `not_field_validated`, `projectApproval='blocked'`, `status='insufficient_evidence'`; no automatic energy/finance adoption.
- **Wiring:** `services/pvlib_research/portfolio.py` (validation + draws + output) and `src/studies/portfolioAnalytics.ts` (Zod `sampler` enum; the `.passthrough()` result validator already tolerates the new output fields). The existing independent variance-reconciliation + monotonic-quantile gates are unchanged and still enforced.
- **Verification status — PARTIAL.** `npm run lint:types:node` PASS, `npx eslint src/studies/portfolioAnalytics.ts` PASS, python `ast.parse(portfolio.py)` PASS. Two standalone pure-Python checks PASS: lognormal marginal mapping (median-1, correct variance) and the nested reshape/variance-reconciliation layout. The full `project_uq` end-to-end and `npm run test:portfolio` were NOT executed here — the pinned research Python runtime (pvlib 0.13.1/numpy/scipy) is not installed in this sandbox, PyPI HTTPS egress from the Python runtime is blocked (TCP connects, the GET fails), and tsx/esbuild spawn returns EPERM. A QMC-vs-iid convergence fixture (asserting equal-budget error reduction) must be run on a host with the pinned runtime; it is recorded as an OPEN gate, not waived.

## Unreleased — Engineering audit remediation (F-01, F-02, F-07)
Targeted remediations from the 2026-12-03 full engineering audit (docs/audit/FULL-ENGINEERING-AUDIT-2026-12-03.md). Screening/non-certification language preserved throughout; no conformity assessment is claimed.

- **F-07 (foundation, safety-relevant):** `src/engine/geotech/bromsMethod.ts` — the Broms lateral screen no longer assumes a single fixed pile width D = 0.15 m for every section. Added a `PILE_SECTION_TABLE` (C150x50x2.5 D=0.150, W6x9 D=0.102, W6x12 D=0.152 m) with `allowableMomentKnM` (Zx·Fy, Fy=345 MPa), and the section/depth/width are now resolved to a fixed point (bounded, ≤5 iterations) so capacity uses the selected section's actual width. The previous fixed D OVERESTIMATED lateral capacity for the lightest section (W6x9 ~102 mm) — an unconservative bias — and underestimated W6x12. `assessmentStatus='unassessed'`, the deprecated `isFosSafe=false`, and the UNASSESSED head-restraint/regime/groundwater notes are unchanged. `scripts/test-phase2-broms.ts` was tightened to assert the safety guarantee (overload always blocks + surfaces an explicit reason) rather than a coincidental reason that was calibrated to the buggy fixed-width model; the direct extreme-shear exhausted-search assertions are retained.
- **F-01 (PV thermal, opt-in):** `src/engine/core/thermalDerate.ts` — added `calculateCellTemperature()` with an OPT-IN `model: 'noct' | 'faiman'` selector. `'faiman'` implements T_cell = T_air + G_poa/(u0 + u1·v_wind) with the published IEC 61853-2/-3 defaults (u0=25.0, u1=6.84) and REQUIRES wind — absent wind returns `evaluated=false` + `unavailableReason` and does NOT silently fall back to NOCT. The default `'noct'` path (incl. UNVALIDATED mounting offsets) is byte-for-byte unchanged and remains the default; Faiman output is never auto-promoted into financial/annual-energy inputs. New `scripts/test-thermal-faiman-option.ts` asserts default-NOCT parity, a Faiman hand fixture, and no-silent-fallback.
- **F-02 (PV string sizing, opt-in):** `src/engine/pvEngineAdvanced.ts` — added optional `SiteDeratings.recordLowCellTempC`. IEC 62548 / NEC 690.7 correct Voc to the coldest CELL temperature; when this is supplied the cold Voc / MPPT upper window uses it directly (with a disclosure warning) and when absent the legacy AMBIENT-min proxy is retained and disclosed. Default behavior unchanged. New `scripts/test-coldvoc-celltemp.ts` asserts default-proxy parity, higher per-module cold Voc, and a tighter maxModules bound under a colder cell temperature.
- **F-09 (foundation, modernization):** `src/engine/geotech/foundationRecommendation.ts` — extracted the inline base-score literals and per-option score clamps into an exported, auditable `FOUNDATION_BASE_SCORES` table. Behavior-preserving: every base score and clamp bound is identical, and all per-site soil/slope/wind/snow-frost modifiers are unchanged. Foundation scores remain screening *preferences* (0–100 installation suitability), never safety numbers. New `scripts/test-foundation-scoring-config.ts` asserts table integrity, clamping, and that dense/flat vs rocky/steep preference ordering is preserved (85 vs 20 for driven pile).
- **F-10 (BESS, provenance):** `src/engine/batteryEngine.ts` — added exported `BATTERY_CHEMISTRY_DATA_PROVENANCE = 'generic_screening_placeholder_not_manufacturer_data'` documenting that the chemistry DoD/efficiency/cycle-life/C-rate/temperature/cost figures are generic screening placeholders, NOT manufacturer datasheet values. Sizing equations and all profile values are unchanged; the disclosure forbids treating them as bankable without a vendor datasheet. New `scripts/test-battery-provenance.ts`.
- **D-02 (satellite data, provenance accuracy):** `src/engine/dataGateway/climateDataProvider.ts` — documented at the request boundary that PVGIS MRcalc is pinned to API `v5_2` but does not pin `raddatabase`, so PVGIS auto-selects SARAH-2 (Europe/Africa/ME) / ERA5 (elsewhere); the region-specific `sourceDataset` labels describe that selection and are NOT read back from the response (which does not reliably expose the resolved dataset). Version and dataset selection are now centralized/named at the request. No provenance contract or label value changed; gateway regressions 24/24 PASS.
- **ADR-011:** `docs/adr/ADR-011-broms-section-table-and-wind-applicability.md` — records the F-07 Broms section-property decision (incl. the test-calibration rationale and safety containment) and the F-06 wind velocity-pressure applicability boundary (formula deliberately left unchanged pending primary-source/applicability review; per-foot `Ke` exponent and Kd placement documented as non-conformity screens).

### New finding raised during remediation (OPEN — owner decision, deliberately NOT changed)

- **F-14 (satellite/soil data, robustness — OPEN / owner decision):** `ExternalDataGateway.getComprehensiveSiteData()` does not catch `UnsupportedSoilTextureError`, so a texture outside the empirical correlations (observed live for Munich 48.1351/11.5820: clay 20 / sand 60 / silt 20 %, ρ 1.45 g/cm³) propagates out of `Promise.all` and fails the whole site-data acquisition instead of returning partial/unassessed soil.

  **Why it was deliberately left unchanged.** The `SOIL_STRENGTH_UNASSESSED` throw is a **correct evidence contract** (refuses to invent strength/classification) and is independently asserted by `test-soil-unassessed`, `test:gateway` and `verify-audit-remediation`. An attempted gateway-boundary catch that returned a partial result required fabricating a `SoilClassification` (e.g. `'loose_sand'`) for the placeholder, because `SoilClassification` has **no neutral member** — that would make downstream consumers (foundation selection, salt corrosion, provenance, structural) treat an invented classification as real, violating "texture alone cannot establish a classification/strength." A clean fix requires adding a neutral `SoilClassification` member and auditing its ~10 consumer files / 48 references, which is an **owner-gated modeling change**, not a routine remediation. The change was therefore reverted byte-identical.

  **Consequence (documented, not fixed):** the default-**online** regression spine (`npm test`) is network-data-dependent — it passes offline (`REAL_INTERNET=false`, exit 0) and passed the 3× audit runs, but can fail online when the provider returns such a texture. This is pre-existing (the failing modules predate the session). Resolution path: owner-approved neutral `SoilClassification` member + gateway-boundary catch returning `soilStrengthAssessment='unassessed'` with provenance and **no** invented bearing capacity/classification.

## Unreleased — Phase-4 hygiene: typed engine snapshot boundary (scoped)

- Replace the `InMemorySolarDatabase` write-only `Array<any>` outbox and `exportSnapshot()`/`importSnapshot()` untyped boundary with an exported `OutboxRecord` interface and an explicit optional-field shape (`any` → 0 in that file; repo `no-explicit-any` warnings 93 → 90). Behavior-preserving: per-collection partial import is unchanged so the snapshot-recovery path keeps its semantics; a zod whole-object gate was deliberately rejected as it would change partial-import behavior on an unrunnable path. Residual `any` in external-provider (NASA POWER/PVGIS/Nominatim/Overpass) and user-metadata/envelope seams is explicitly deferred because those parser edits cascade into `test:gateway`/`verify:exports`, which cannot be executed in this sandbox — provider file confirmed reverted byte-identical. No physics/formula change. See ADR-060.

## Unreleased — Phase-3 evidence-class: Perez POA source-comparison and mounting-disclosure pinning

- Verify Perez POA as a faithful port of pvlib 0.13.1 irradiance.py (source comparison: kappa, delta, eps, 8 clearness bins at 1.065/1.23/1.5/1.95/2.8/4.5/6.2, F1 clamp, B clamp, term1/term2/term3, sky_diffuse clamp; repository-only additions: ground-reflected term with albedo=0.2 and total clamp at 0). Evidence class rises to "source-comparison verified," not independently component-compared. Add scripts/test-phase3-mounting-pinning.ts (registered in test:phase3) pinning the unvalidated mounting offsets (0/+6.5/+14 C) and the unvalidated-source disclosure, plus conservative ordering, NOCT G=1000 arithmetic witness, and hot vs annual overestimation. No physics/formula change. Mounting offsets remain UNVALIDATED screening assumptions, NOT validated against Faiman/King/IEC 61853. See ADR-059.

## Unreleased — Phase-2 correctness: single-sourced DC/AC tiers and transposition adoption gate

- Consolidate the DC/AC (ILR) advisory tiers into exported named constants (`DCAC_RATIO_TARGET=1.25` / `DCAC_RATIO_ADVISORY=1.35` / `DCAC_RATIO_BLOCKING=1.5`) so the warning trigger, its Persian message text and the blocking feasibility gate cannot disagree (fixes the former >1.4-trigger vs 1.35-message mismatch). Add a static adoption gate proving the deprecated constant-transposition annual-yield helper (`1.168/1.25`) has zero production consumers and cannot silently re-enter energy/finance paths. Extend `test-phase2-mppt-current.ts` with a DC/AC tier regression and register two new Phase-2 tests. No physics/formula change; blocking tier (1.5) unchanged. See ADR-058.

## Unreleased — Phase-1 structural safety: Broms exhausted-search blocking state

- Promote the Broms lateral-capacity exhausted-search flag to a first-class `isSearchLimitExhausted` field on `StructuralAnalysisResult`, and add a blocking bilingual UI banner (`data-testid="struct-broms-search-exhausted"`) stating that a capped 4.0 m embedment is a search floor, not a solved pile depth. Extend `scripts/test-phase2-broms.ts` with a deterministic exhausted-search regression. No physics/formula change; the Broms screen remains `unassessed` and never approves a pile. See ADR-057. Type-checked and ESLint-clean; `tsx` test execution blocked by the host sandbox (recorded, not waived).

## Unreleased — dependency-aware cleanup and canonical reference manifest

- Retire 16 unreferenced superseded PR21–25 narrative reviews from the active tree, with SHA256 inventory and Git recovery instructions; preserve all executable tests, reference fixtures, active findings and gate receipts. Record explicitly delegated owner ratification of the scoped ADR-046/047/048 contract decisions; no release or structural approval.
- Replace the shared reference manifest's generator-family ordering anchor with identity-based canonical UTF-8 serialization, recursively sorted keys and duplicate/nonfinite rejection. Add `verify:manifest-canonical` with read-only/adversarial tests to the full reference gate and dedicated CI job. Use the common serializer in tracked Python manifest writers, preserving all 354 published records and numerical fixture bytes. See ADR-049, ADR-050 and `docs/maintenance/README.md`.

## Unreleased — CI remediation contracts and validation references

- Repair the maintained remediation suite's soil expectations without deleting original payloads: assert typed rejection and exact 23.3% depth weighting, retain supported dense-soil checks, and add supported provenance variants. The suite now completes 78 assertions; owner ratification remains separate.
- Register five convergence input-validation predicates with independently generated language-semantics/software-contract witnesses, explicitly not physical validation. Preserve the reference gate unchanged, including exact-node binding, execution and mutation sensitivity; no allowlist or exemption.
- Return explicit nullable invalid-path diagnostics instead of NaN/Infinity so TypeScript and JSON consumers share the same missing-value contract. Positive-energy calculations and the 1.05 policy remain unchanged. See ADR-048 and `docs/audit/ci-remediation/README.md`; full R1/R2, model evidence, and release approval remain open.

## Unreleased — R3 lifecycle and R4 convergence validity

- Return canceled half-open circuit-breaker probe capacity without counting provider failures or invoking fallback. Track state-cycle ownership so stale request success/failure/cancellation cannot corrupt recovery after reset/reopen; reset success quotas at transitions.
- Require all five named finite nonnegative paths in the convergence diagnostic; report invalid inputs and zero-energy coverage as explicitly unassessed/non-converged instead of dropping failed paths. Preserve the positive-energy 1.05 ratio policy; this is not a production five-path parity gate.
- Add maintained concurrent/state-generation and invalid-path regressions to `test:gateway`, and actual application HTTP coverage distinguishing unsupported-soil 502 rejection from retained estimated transport-fallback 200. Publish the soil-query availability limitations in README. Full R1 schema/migration, owner sign-off and R2/model/remote-CI acceptance remain open. See ADR-047 and `docs/audit/remediation-followup/README.md`.

## Unreleased — R1 unsupported soil-strength containment

- Reject unsupported texture-to-strength inference with a typed unassessed error instead of assigning rock/limestone and 350 kPa bearing capacity. Parse provider evidence outside transport failover so repeated unsupported responses cannot silently become analytical strengths or cached successes. Preserve supported screening branches, qualified offline/transport fallback, and existing saved snapshots. Add parser, repeated-request/recovery/cache, actual HTTP rejection/no-persistence, and legacy-vector regressions to `test:gateway`. This is safety containment, not a validated soil model or full R1 closure; unsupported comprehensive site queries can now fail explicitly. See ADR-046 and `docs/audit/remediation-r1/README.md`.

## Unreleased — equipment-driven AC phase selection

- Use a single AC leg unless valid installed AC three-phase equipment exists; prevent automatic/manual L2/L3 allocation from implying three-phase service. Show single-phase current and inapplicable inter-phase balance correctly in Persian/English, retaining saved assignments for future three-phase topology. Preserve energy and selected inverter/feeder hardware constraints. See ADR-043 and `docs/audit/load-phase-selection.md` for tests and qualifications.

## Unreleased — PR59 independent review R-01/R-02 follow-up

- Remove the adjacent groundwater helper’s driven-pile safety assertion for every depth; show unknown/unassessed versus supplied-unverified guidance in English/Persian. Stabilize fallback city identity so clearing a supplied depth is not undone by an internal rerender. Extend actual browser checks beyond the scenario container to missing, shallow, deep, supplied and cleared input states.
- Give the Node20/22/24 build/audit matrix a full-history checkout and explicit checks for both required historical audit commits; retain all gate rules and steps. Reproduce depth-one failure and full-history success with the exact CI audit command in an isolated local clone. Remote all-green status and native Safari disk-access preflight remain separate obligations; no merge/release approval. See docs/audit/pr59-independent-review-followup.md.

## Unreleased — continued fresh-main findings F-01 through F-04

- Consolidate financial UQ LCOE unit conversion in a directly testable boundary helper; add four independently derived scalar exact-node fixtures for conversion/null, coastline validity and input provenance. Retain all gate rules and zero-gap assertions; registry now has 346 records.
- Mark drainage/groundwater outputs as unassessed scenarios with per-input default/supplied-unverified provenance, preserve unknown UI inputs, and remove unsupported civil-work, pile-depth and safety-factor prescriptions.
- Reject nonfinite/negative coastline distances at directly invoked engine boundaries and persisted schemas; UI invalid drafts no longer silently clamp to a low band.
- Preserve the existing soiling marginal and 4.5% normalization arithmetic while correcting the documented median/moments/percentage-point units and baseline assumption. Add independent SciPy quadrature and actual-pipeline downstream comparisons. No site/standards/field or independent release acceptance implied. See ADR-042 and docs/audit/continuation-remediation.md.

## Unreleased — fresh-main findings F-01 through F-03

- Reject financial UQ runs with any undefined/nonfinite trial LCOE instead of substituting zero; preserve an allowlisted worker/runner error and bilingual UI disclosure with no partial distribution. Canonical financial rounding and valid distributions are unchanged.
- Withhold protective coating recipes from every distance-only corrosion band and manual override (`coatingRecommendation: null`); remove prescriptive English/Persian UI and require site-specific engineering assessment. Screening derates remain uncalibrated assumptions, not ISO classifications. Consumers must handle the explicit null.
- Correct the inverse-normal absolute-error claim without changing its arithmetic; add 3,986 independent SciPy 1.17.1 fixture points and sampled-domain regression checks. This is not a proven global bound, standards/field validation or release acceptance. See ADR-041 and docs/audit/fresh-main-remediation.md.

## Unreleased — reference-runtime resolution and external-evidence handoff

- Provision and verify separate pinned reference/core runtimes; execute the original science-B, science-D, reference and applied aggregate gates successfully without weakening assertions or internal timeouts. Preserve refreshed and historical gate evidence. Add an actual compiled SSC303/PySAM7.1.0 electrical-boundary comparison and hash-verified public measured-data candidates, explicitly not qualified field evidence. No production numerical changes in this tranche. Licensed normative assessment, supported commercial-tool projects, field qualification and independent acceptance remain open; release is not approved. See docs/audit/reference-runtime-resolution-results.md and docs/audit/external-acceptance-handoff.md.

## Unreleased — bounded full-system audit campaign

- Harden the explicit fixed-buffer reference mutation guard against destructuring/update/loop-target rebinding and TypeScript import-equals shadowing, with reproduced negative and unrelated-read positive controls. Production numerical behavior is unchanged. Record broad engineering, workflow/security, Chromium, Python and independent component/CAD checks with preserved failures and open standards, optional-runtime, Docker, native-platform and independent acceptance gaps. This is a partial audit, not exhaustive validation or release approval. See docs/audit/full-system-review.md.

## Unreleased — M02 fixed-buffer boundary evidence

- Add an explicit opt-in fixed ArrayBuffer shortfall mutation, justified by commit-pinned ECMAScript DataView bounds algorithms. Preserve default oversized rejection, strict baseline/owner/visit/error rules and unchanged production. One independent Fraction full-output fixture closes the final local allocation gap:342registered checks PASS, both historical gates PASS,0missing/0stale. No field, independent-auditor, native Safari, remote CI or merge/release acceptance implied. See ADR-040 and docs/audit/m02-allocation-followup.md.

## Unreleased — M02 exact Kimber helper evidence

- Add strict opt-in BigInt/DataView-input fixture encoding and a directly exported rain-unit helper that reuses the original request-owned buffer. Preserve exact threshold/replay policy and tested full outputs. Eleven fresh independent witnesses replace eight nested obligations and two changed parent registrations; all341registered fixtures pass,136exact full-object equivalence cases pass. One allocation-sensitivity gap remains against both historical bases; no exemption or merge acceptance. See ADR-039.

## Unreleased — M02 expression evidence rebuild

- Rebuild missing independent ASHRAE, MPPT voltage/display, SPA geometry and diode full-trace evidence from baseline7fac7ec. Add strict expected-error fixtures with fail-closed controls and directly testable diode residual/axis/root seams; preserve tested outputs/errors across126exact comparisons. All332registered fixtures pass locally; inherited missing expressions reduce51to9,0stale. Remaining9Kimber expressions and native-platform acceptance are not waived. See ADR-038 and docs/audit/m02-rebuild-followup.md.

## Unreleased — PR56 policy provenance and bounded gate/CI follow-up

- Version Kimber results as2.0.0 with explicit exact-binary algorithm and raw-input recomputation policies, including unavailable leaf results and annual/waterfall serialized metadata. Add visible English/Persian threshold and historical-replay disclosures; retain raw input schema1and historical artifacts. No rainfall arithmetic change.
- Update existing fixture contract metadata only, retaining numeric targets; preserve a separate historical v1example and add the independently supplied [.1,.4,0] threshold-compatibility regression, restore/serialization and bilingual browser checks.
- Add6independent Python Fraction direct-expression witnesses with executed exact-node sensitivity. Retire5registrations for absent expressions without deleting old fixture files. Remaining nested/allocation and inherited expression gaps still block release; no reference-harness weakening.
- Expose UQ bundle-budget outcomes, split shared pure reference kernels without raising the existing per-chunk limit, and expose bounded Node audit failure annotations. These changes do not establish fresh remote/native Safari acceptance. See ADR-037 and the PR56 follow-up receipt.

## Unreleased — main audit M-01 / M-03 bounded repairs

- Fix false Kimber rain cleaning after rolling-window cancellation, including zero thresholds, using exact accumulation of finite IEEE754 rainfall inputs. Keep strict rain-threshold and grace/wash semantics; near decimal threshold equalities are explicitly binary-input policy, not guaranteed pandas rounding parity. Existing model metadata version alone does not distinguish the correction; see ADR-036 and source identity.
- Add minimal/drought, threshold/extreme-scale, exact-rational cadence/grace/wash, annual energy/waterfall and actual Chromium annual-import regressions; register numerical checks in core tests and the browser regression in CI.
- Repair the stale priority solar mutation target with actual polar-direction mutants and an explicitly passing periodic-equivalence control.
- Independent expression evidence gate M-02 remains open and release-blocking. No claim of complete audit, field validation, standards conformity or native-platform acceptance.

## Unreleased — remaining partial-audit repairs (F01–04/F07–12/F15–20)

- Qualify scalar POA in both report languages, correct annual-yield route comments, label coastal bands as internal/ISO unassessed, and remove unsupported PVGIS monitoring Class A metadata. Retain unvalidated screening assumptions rather than invent weather/site evidence.
- Remove the optional ASHRAE85° cutoff; bracket/residual-check legacy diode roots; compare raw MPPT voltages and use stable east/north solar direction near poles. Correct the80%MPPT-budget label. Legacy parameter fitting, scalar Isc and sampled MPP limitations remain.
- Preserve0°C and51.2V controls; show actual nominal BESS voltage and explicitly unassessed voltage-window/BMS/topology compatibility.
- Add actionable exact-history test prerequisites, repair original physical-browser advanced-editor navigation, and give thermal subprocesses deterministic EOF, bounded capture/deadlines/cancellation and guaranteed cleanup.
- Attribute initial battery inventory through actual delivered energy/losses/auxiliaries; do not erase direct PV value when initial SOC is unused. Replace quadratic Kimber/window/wash scans with linear operations and preserve pinned component fixtures.
- Add independent pvlib SPA/IAM, browser, HTTP, large-input subprocess, annual attribution and35040interval performance regressions. Historical failed attempts retained. See ADR-035 and remaining audit receipt: the required independent-expression gate is not waived by component/broad test success; full verification/release remain blocked while its evidence gaps are unresolved.

## Unreleased — independent audit priority repairs (F05/F06/F13/F14/F21/F22)

- Retire fixed scenario availability/cable percentages to null with unassessed statuses; remove unsupported uptime, redundancy, fire/SPD and fixed lowest-TCO claims. All presets remain illustrative rather than assessed installations.
- Preserve supplied positive PSH below1in scenario generation/LCOE; expose first-year proxy energy and policy identity. Keep nonpositive handling and unrelated legacy assumptions explicit.
- Correct bilingual row-report wording to winter-solstice-noon screening only, with no4hour/IEC clearance promise. Derive projected single-module ground coverage from selected dimensions instead of4.6m; missing dimensions are unavailable.
- Add36independent Decimal accounting vectors,24actual-base compatibility cases, an ideal solar-hour-angle witness, bilingual SSR and ongrid/offgrid/report browser regressions. See ADR-034 and `docs/audit/independent-handoff-935b01a/`. The supplied audit remains incomplete; other findings/release gates remain open.

## Unreleased — explicit bounded-reference I–V metrics selection

- Keep the legacy illustrative curve as default and add a separate opt-in reference-metrics view using the existing strict bounded solver. No nameplate fitting, catalog copying or legacy fallback.
- Require explicit bounded-length JSON; distinguish available/dark/invalid/numerical/unconverged states and clear stale results on edits. Drafts reset on leaving and are not project/energy/financial adoption inputs.
- Add bilingual independent-metric browser/failure/isolation coverage and SSR checks. Numerical formulas, tolerances and reference vectors remain unchanged; see ADR-033 and the explicit-reference guide. Full U05 and Phase2/3 remain open.

## Unreleased — thermal scalar origin qualification

- Stop labeling every supplied annual thermal-loss scalar as an8760sample synthetic profile; source and time coverage cannot be inferred from a scalar.
- Add versioned screening-only thermal input qualification to fresh waterfall/report JSON and bilingual UI; historical reports without it remain explicitly unknown.
- Preserve all thermal, energy,17-slot adapter and financial arithmetic; add30actual-base report comparisons plus named/canonical/JSON/bilingual SSR and production-browser readback. See ADR-032 and the thermal-origin guide. Full U02/U07 and Phase2/3 remain open.

## Unreleased — versioned pump-duty draft persistence

- Save opt-in explicit duty settings across tabs, local saves and portable/report project snapshots; never persist trusted results or adopt energy/finance values.
- Add strict `pump-duty-settings-v1` unmatched-user-assumption inputs, nullable incomplete drafts and legacy absent-field defaults. Invalid supplied settings block restore; invalid edits clear the affected field with notice.
- Add isolated English/Persian production-browser lifecycle regressions, including actual last-local-save restore/cancel and malformed stored-draft preservation; register the combined browser command in Ubuntu CI.
- Retain all pump and financial arithmetic and no-guarantee disclosures. See ADR-031 and the pump guide; full U19 and Phase2/3 remain incomplete.

## Unreleased — explicit steady-duty pump energy comparison

- Add a strict opt-in steady-duty energy policy with explicit volume/head/runtime/fluid/efficiency/DC-energy inputs and separate hydraulic, shaft, motor-electrical and drive-DC boundaries. Preserve full precision; reject invalid and numerical-failure domains.
- Add an initially empty temporary comparison panel; no PSH/legacy assumptions are copied, no project inputs are saved, and no finance/annual-energy adoption or water guarantee is allowed. Legacy numerical API remains unchanged.
- Qualify legacy motor/PV/monthly UI as unassessed heuristics; remove the false1.25motor-service-factor claim. Add864independent Decimal comparisons, five numerical-failure witnesses,18executed expression witnesses,48actual-base legacy comparisons and real-browser form/NPV-isolation tests. See ADR-030 and `docs/features/PUMP-DUTY-ENERGY.md`. Full U19 and Phase2/3 remain incomplete.

## Unreleased — explicit conventional periodic IRR assessment

- Add a strict, opt-in annual IRR policy with full-precision rates, explicit project/equity/currency/rate metadata, bounded bisection and normalized residual checks. Distinguish no sign change, unsupported nonconventional flows, outside-domain roots, invalid input and numerical failure.
- Iranian screen now uses this assessment with localized unavailable reasons instead of the legacy first-guess/rounded scalar. Legacy public financial outputs, ledgers, NPV and saved settings remain unchanged; no automatic financial adoption.
- Correct stale bilingual table disclosure: annual input and full-precision ledgers are distinct from presentation rounding and the legacy rounded LCOE.
- Add 164 independent Decimal root/status cases, eight NPV cases, 33 executed expression witnesses, project/equity ledger integration and real-browser assertions. See ADR-029 and `docs/features/PERIODIC-IRR-ASSESSMENT.md`. U16b/U16c remain partial.

## Unreleased — qualified full-precision Iranian benefit indicators

- Add an explicit-policy, strict-input screening indicator API with unrounded penalty/outage proxies; retain old rounded financial API results and cash flows unchanged.
- Show separate bilingual assumption-qualified million-Toman values, with no automatic financial adoption or guaranteed-savings claim.
- Add 168 independent Decimal reference cases, three executed expression sensitivity witnesses, negative/serialization/legacy/UI tests and production-browser assertions. See ADR-028 and `docs/features/IRANIAN-BENEFIT-INDICATORS.md`. U16b/U16c and Phase2/3 remain partial.

## Unreleased — retire invalid Student-t UQ execution

- Reject new Student-t financial/sampler/Worker execution without a silent Gaussian fallback. Preserve Gaussian arithmetic and verify exact baseline deterministic hashes in all three system modes. The prior latent-kurtosis benchmark was not a copula-margin validation and now checks explicit retirement instead.
- Export strict UQ archive v2 with `gaussian-only-retired-student-t-v2` policy. Keep valid v1 archives intact/readable but inspection-only in this engine, including Gaussian v1; unknown policies/families cannot gain replay eligibility. New v2 exports require a v2-capable reader.
- Add genuine historical v1 fixture generation, direct/actual-Worker/production-browser compatibility tests, bilingual policy disclosure and CI regression coverage. See ADR-027 and `PHASE-2-3-REMAINING-EXECUTION.md`. U20, Phase2/3 and release remain partial/blocked.

## Unreleased — Phase4 verification kickoff

- Add a local baseline/integration/platform verification harness that records exact script definitions, checkout and executable-input hashes, runtime, command exits and log hashes. Preserve failed attempts and reject incomplete or changed-source results; a local PASS never authorizes release.
- Add negative harness tests and a Phase4 acceptance/work-package plan. No production numerical, saved-project, UI or adoption-policy changes. Phase2/3 and required reference/platform stops remain active.

## Unreleased — Phase3 primary-source research and offline reference cases

- Acquire 28 SHA256-pinned public source/data artifacts with a repeatable GitHub acquisition script and offline integrity checks; retain large upstream files in ignored cache.
- Add executed references for 60 thermal, 16 M&R IAM, 96 infinite-sheds, 30 full-year clipping, 27 pump duty, six financial and 20 Student-t CDF cases, plus an explicitly seeded De Soto fit with retained default-fit failure and coefficient residuals. No production numerical replacement or automatic adoption.
- Replay actual thermal/bifacial/pump discrepancies without laundering them into accuracy PASS; integrate research replay into `test:phase3`. Document each package's evidence, decisions and remaining manufacturer/site/normative/runtime/integration stops in `PHASE-3-DEEP-RESEARCH.md`. Phase3 remains partial and release blocked.

## Unreleased — production UQ convergence diagnostic

- Add opt-in offline multi-budget/multi-seed diagnostics around the unchanged production Gaussian financial sampler, deterministic per-run hashes and explicit ascending CDF envelopes for energy, NPV and LCOE. Integrate regression checks into `test:phase3`. No public consumer or financial adoption.
- Reject non-Gaussian families in this new diagnostic: legacy Student-t latents use a normal marginal CDF and must not be represented as a validated t-copula. Existing legacy behavior is not silently changed or reinterpreted.
- Selected-seed ranges are not confidence intervals or an N=100 guarantee. See ADR-026. U20, full Phase3 and release remain incomplete/blocked.

## Unreleased — bounded explicit-reference diode API

- Add strict versioned `desoto_reference_bounded_v1` per-module STC inputs and an explicit public `evaluateReferenceDiode` API, separate from legacy summary-input extraction. Retain normalized input/provenance/conditions, model identity and financial-adoption ineligibility in successful/dark results.
- Implement separate De Soto translation and bounded implicit Isc/Voc/continuous-MPP roots, without beta-based Newton guesses or exponential clipping. Invalid, nonfinite and unconverged inputs return explicit unavailable results; darkness remains distinct zero output.
- Add72independent full-reference cases,862component/solver-policy comparisons,51invalid-contract tests and66executed mutation-sensitive expression witnesses. Same-parameter failed-root witness converges to45.0006576V in the new kernel; the old API and its188.23V defect remain unchanged/qualified, not silently reinterpreted.
- No App/I–V/calibration/catalog/project/HTTP/annual/financial selection, durable schema change or automatic fallback. See ADR-025 and the bounded-reference guide/evidence card for numerical domain, source hashes, failures, rollback and remaining fitting/adoption limits. Full U05/Phase3 and release are not complete.


## Unreleased — Phase3 single-diode reference boundary

- Start independent U05 evidence work without waiving incomplete Phase2/release gates. Add a pinned offline pvlib0.13.1 generator,48explicit-reference parameter cases/3,888curve points, offline replay and a model evidence card with domain/source hashes/tolerances and unresolved regimes.
- Separate reference-parameter translation from heuristic STC extraction and sampled versus optimized MPP. Preserve all production numerical formulas/signatures/results; clarify aggregate legacy vt semantics in comments only.
- Reproduce unused gamma_Pmp, beta-as-initial-seed, approximate Isc and a severe extreme-beta unconverged Voc defect. Keep solver-reliability/adoption claims blocked rather than adjusting tolerance or silently substituting another model.
- Correct bilingual I–V page/help claims: fixed illustrative module,80interval sampled MPP and cosmetic shading toggle, not a bypass-diode circuit simulation. Add actual production-browser KPI-invariance assertions.
- See ADR-024, `PHASE-3-PLAN.md`, `PHASE-3-STATUS.md` and `docs/guides/single-diode-validation.md` for evidence limits, next numerical repair and rollback. This is not full U05/Phase3 validation, conformity or financial-adoption approval.


## Unreleased — named production scalar transposition owner

- Extract unchanged fixed-tilt screening arithmetic into `core/scalarTransposition.ts`, named `legacy_latitude_tilt_screen_v1`; retain the old waterfall export as a deprecated identity re-export. No energy coefficients, report shape or project inputs changed.
- Name/qualify the policy in bilingual waterfall/help, including the retained tracker1.168anchor. Explicitly deprecate the unused alternate constant-gain annual API rather than silently changing its historical behavior.
- Add122independent Decimal/Taylor cases,15executed mutation-sensitive expression witnesses,153exact actual-base scalar comparisons and a production-import guard. Existing canonical/roof/report/browser compatibility checks remain. See ADR-023 and the scalar-transposition guide; broader policy migration and annual-model harmonization remain open.


## Unreleased — explicit Iranian screening policy and NPV identity

- Persist Iranian-screen inputs and strict TOMAN/nominal discount, tariff escalation and OPEX escalation through tab changes, project save/export/import and report input snapshots. Preserve intentional zero interest/discount; reject invalid edits/imported policies without silently replacing them.
- Correct the Project NPV label defect by separating pre-debt project and post-debt equity NPV. Keep `npvMillionToman` as a deprecated equity alias. Both use the explicitly selected screening discount, not an assessed WACC/equity-rate model.
- Stabilize positive near-zero ordinary-loan annuity with log1p/expm1; retain the exact-zero branch. Add48independent Decimal ledgers and actual production-browser zero-interest/custom-policy/local-save/project-file/NPV checks alongside existing18legacycases.
- Expose policy and financial-adoption ineligibility, entered/applied unverified tariff floors and unavailable numerical failures. Retain legacy eight-argument mathematical policy when no explicit ninth argument is supplied. See ADR-022 and the Iranian economic-policy guide for migration/rollback and remaining U16b limitations.


## Unreleased — roof named-waterfall migration and generator references

- Complete the remaining roof production-consumer routing through the named waterfall boundary; remove its production import-guard exception while retaining deprecated positional/17-slot APIs and benchmark compatibility tests.
- Extend reference execution to directly declared exported synchronous generators: compare final returns, bound next calls, request cleanup on exhaustion, and prevent harness failures from being credited as numerical mutation sensitivity. Existing direct-owner/executed-node/reference/sensitivity requirements remain.
- Add four independent Decimal/analytic full-return roof cases and eight populated-scene actual base-version comparisons with cooperative parity; preserve snapshot mismatch and invalid-input/cancellation behavior. No physical coefficients or adoption eligibility change. Common transposition and broader Phase2 work remain open; ADR-021 documents evidence and limits.


## Unreleased — named canonical waterfall routing

- Route canonical annual yield through the configured named waterfall API shared with App and the waterfall tab. Preserve numerical/default/alias/override semantics and JSON reports; omit inactive undefined tracker diagnostics in memory.
- Retain and mark the 17-slot tuple and positional APIs deprecated. Add explicit slot/default/alias and import-guard regressions, actual pre/post canonical and roof JSON comparisons, and five independent Decimal composition cases with an executed mutation-sensitive call fixture.
- Roof's private-generator positional call remains a baseline-pinned exception, not a completed migration. Common transposition policy and overall Phase2 remain partial/release-blocked. See ADR-020 and the updated annual-thermal guide.


## Unreleased — strict simple LCOE and raw MPPT current acceptance

- Add strict named LCOE availability: distinguish invalid/zero-generation/numerical failure (null) from genuine zero-cost energy (0). Centralize discounted cost/energy arithmetic, retain the deprecated numeric adapter's legacy compatibility, and keep full precision through scenario results.
- The LCOE HTTP endpoint now consumes degradation, reports currency/valuation/energy basis and inputs, and rejects unsupported fields/coercions instead of silently ignoring them. Successful results remain numerical screening outputs with financial adoption disabled. Scenario UI distinguishes unavailable and valid-zero values in both languages.
- Compare unrounded per-channel operating and legacy-factored short-circuit currents in direct MPPT, array sizing and central sizing; displayed two-decimal currents no longer grant capacity. Manufacturer rating evidence remains independently required.
- Add 42 independent Decimal LCOE cases, 40 exact Decimal current boundaries, actual HTTP/bilingual rendering/customer-mode browser checks and mutation-sensitive expression fixtures. See ADR-018/019 and the simple-LCOE guide for compatibility, qualified scope and rollback. Overall Phase2 remains incomplete.


## Unreleased — unchanged clipping-screen consolidation

- Deduplicate the inherited clipping screen into one explicitly qualified owner, preserving the deprecated annual API's pre-clamp/raw and four-decimal fields and the waterfall's unrounded loss stage.
- Add 14 independent Decimal arithmetic characterizations and exact-expression mutation fixtures. These verify unchanged extraction, not physical clipping accuracy. Transposition/17-slot policy consolidation remains open; see ADR-017.

## Unreleased — Phase 2 hemisphere and signed annual metadata

- Reverse the synthetic annual temperature harmonic in the southern hemisphere; explicitly use no hemispheric annual harmonic at the equator. Preserve annual PSH normalization and existing hot-design behavior. New results carry the named synthetic policy and zero/positive-irradiation state.
- Zero PSH now returns a neutral thermal-loss budget instead of a spurious 100% loss; missing/nonfinite/inconsistent hourly thermal inputs reject. A supplied annual mean is no longer labeled verified provider data.
- Preserve cold-gain sign in canonical annual metadata. Include the thermal profile in supplemental project-report JSON and policy/availability in visible reports and XLSX, with actual production-browser readback assertions.
- Add 32 independently reconstructed numpy/pvlib integration cases and five exact-expression mutation-sensitive fixtures. These verify the declared synthetic policy, not measured-weather accuracy. See ADR-016 and `docs/guides/annual-thermal-screening.md` for compatibility/rollback and open Phase2 work.


## Unreleased — Phase 2 wind SI and thermal ownership

- Correct wind elevation exponent units (published per-foot coefficient now converts metre inputs), unify omitted and explicit3m default height, and reject invalid height/exposure/Kd/Kzt rather than silently clamping factors. Legacy wind screen remains qualified, not a code-conformity result.
- MPPT fallback hot-cell temperature now comes from the shared NOCT/mounting owner; optional NOCT/environment inputs and explicit hot-cell override are supported. Scalar annual thermal loss preserves cold gains and coefficient sign; hot-design convention is unchanged.
- Add independent pvlib/Decimal component fixtures and direct-export mutation checks; replace old regressions that encoded the metre-unit/.88-default defects. See ADR-015 for domains, rollback and remaining Phase2 work. No full-completion or release approval.


## Unreleased — Phase 2 cable, pile and precision follow-up

- Use the same steady-state voltage-drop evaluator for cable candidate selection and reported drop. Require explicit AC equivalent reactance, equal-sharing arrangement and source; unknown arrangement and exhausted searches cannot pass. Optional fields survive project parsing and have bilingual input controls. Invalid-temperature/PF/reactance UI results fail closed.
- Unsupported Broms pile domains and their structural/sensitivity consumers cannot declare safety. Retain numeric legacy diagnostics, not an approved design; remove misleading recurrence-period and compliance labels.
- Preserve full-precision million-Toman capital/debt/revenue/OPEX/generation/cumulative ledger values and NPV in the Iranian financial screen, with 18 independent Decimal ledgers. Economic assumptions remain illustrative; other U16b work remains open.
- See ADR-014 for evidence, tested domains, compatibility, rollback and remaining Phase 2 blockers. No release/conformity approval.


## Unreleased — Phase 2 scoped numerical-contract repairs

- Preserve explicitly supplied negative annual thermal loss as gain in the waterfall; reject invalid explicit overrides and expose the same optional input in the canonical annual API. Pinned pvlib 0.13.1 component fixture and mutation-sensitive reference gate; not annual weather/model validation.
- Forward shared foundation moment/capacity/FoS instead of reconstructing from a fixed clearance; evaluate diagnostic wind sensitivity through the same shared input path.
- Withhold unsupported lightning protective angle/separation as null/unassessed; retain old quantities only as named diagnostics and replace imperative installation advice with bilingual limitations. UI and JSON regression coverage.
- Preserve deprecated 17-slot waterfall interface; correct its arity documentation. See ADR-013 and Phase 2 research/status. **Phase 2 remains incomplete; no release/conformity approval.**


All notable changes to SolarPV Studio are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Phase 1 exit review and Phase 2 start
- Repair evidence-readiness edge cases: invalid supplied MPPT wiring is unassessed in both sizing consumers; impossible non-null manufacturer source dates reject while unknown dates remain null. No electrical/current multiplier changes.
- Remove remaining structural recommendation header/report governing-code compliance wording and qualify legacy geometry/default/parity statements.
- Start Phase 2 U14: forward the shared net uplift reaction to recommendation results/reports instead of recomputing with a fixed 1.15 pressure multiplier. Preserve existing shared reaction, wind and soil equations; add optional shared geometry/dead-load input typing.
- Add 108 synthetic consumer-parity cases (72 expose the old duplicate expression), Markdown/input readback and actual production-browser recommendation-report assertions. These are consistency checks, not independent physical validation.
- Phase 2 remains in progress; moment/capacity reconstruction, other kernels and blocked normative/manufacturer references are not claimed complete. See ADR-012 and the Phase 2 status for compatibility, rollback and executed gates.

### Phase 1 audit contracts and evidence containment
- Separate actual DC, installed AC and requested AC in the summary adapter; SLD uses actual DC, including its existing shared PDF input.
- Iranian illustrative financial screening uses the eligible annual Financial screening basis, not representative-day ×365. It is intentionally unavailable for adopted operational energy because the scalar model cannot value dispatch/import costs.
- HUD now labels/displays waterfall screening PR instead of a derating multiplier with a truthy fallback; retain legitimate zero and do not impose a universal 100% ceiling.
- Qualify surviving electrical/Broms/structural conformity, official financial-baseline and unsourced PR-benchmark claims; disclose unverified illustrative Iranian assumptions and tariff floors.
- POA v1 retains its legacy south-zero default with deprecation metadata; all explicit/generic surface and solar aliases must agree after normalization. Conflicts/unknown conventions reject rather than silently changing orientation.
- Add backward-readable MPPT rating-basis/source/date/conditions metadata and explicit electrical evidence readiness. Unknown/generic current ratings, missing coefficients and assumed wiring remain unassessed; legacy 1.25 arithmetic and numerical aliases are preserved and qualified.
- Register illustrative economic assumptions with unknown source/effective dates, mark bifacial sensitivity unsupported, and retain qualifications in financial/structural screens and report artifacts. Clarify historical tracker version attribution versus pinned component fixtures.
- Add screening SLD SVG download; verify actual SVG and print/PDF capacity readback, DOCX/XLSX/JSON qualifications, evidence project round-trip and adopted-operational blocking in production-browser checks.
- Complete Phase 1 contracts/containment dispositions, ADR-011, contract guide, hash-checked current TS/Python evidence inventory and all 56 finding dispositions. Normative/manufacturer model validation remains BLOCKED where evidence is missing; inherited 56-expression CAD reference debt remains unresolved. No full-release approval.
- Compatibility: no project schema migration; corrected capacity/energy can change previous Iranian financial outputs. Re-review old exports. Rollback/stops and validation limitations: `docs/adr/ADR-011-phase1-contracts-and-evidence-containment.md`, `docs/audit/dual-independent-audit-review/PHASE-1-STATUS.md`.

### Final runtime validation follow-up
- Final tested runtime revision `3222aab`: real-container health, Node 20/22/24, Windows operational validation, Linux/Windows pvlib study, independent CAD artifacts and foundation checks pass remotely. The independent formula-reference gate remains failed (56 records missing); no full-release PASS.
- Update the direct-study isolation test to locate the current screening-only waterfall title without removing the unchanged-screening assertions.
- Fix a real final-image boot failure: copy registered `docs/reference-data` required by server-imported study contracts into the runner stage.
- Surface bounded, escaped container failure diagnostics through GitHub Checks while preserving failure status and redacting the generated runtime secret.
- Replace stale inline-batch text expectations with the delegated launcher preflight checks; exercise missing/broken/repaired dotenv and uuid entry points.
- Keep feature-branch physics checks relative to main rather than the previous push, so follow-up commits cannot hide earlier unreferenced formula changes.

### Independent CAD artifact verification
- Independently check module/DC-capacity accounting with Decimal and artifact counts, site area with GEOS, and row aggregates from artifact coordinates; reject five additional corrupted metrics. These component checks do not waive full-model reference requirements.
- Fix a real external-parser failure in DXF export: supply R2000 entity subclasses and LAYER table metadata; use deterministic unique handles with HANDSEED and explicit meter/metric headers.
- Add pinned test-only ezdxf/Shapely/GEOS verification of 61 actual files, structural audit without repair, geometric constraints and third-party round-trip; include ten reason-specific negative cases and a dedicated CI job.
- Add a complete advisory review of 56 changed CAD expressions. This inventory neither waives the reference gate nor labels internal siting policy as independent engineering validation. See docs/features/CAD-INDEPENDENT-ARTIFACT-VERIFICATION.fa.md.

### CAD access-road and pitch audit remediation
- Separate MV station bays from the central through-road and reserve their full corridor before accepting PV tables; derive capacity from the accepted footprints.
- Return requested/effective pitch with explicit centimeter-grid adjustment; use effective pitch for placement, GCR, shading indicator and DXF annotations.
- Render/export the same road and station polygons, including explicit perimeter strips and every station; suppress unavailable layouts/exports and disclose screening-only siting assumptions.
- Add rectangle/connectivity and actual DXF read-back tests plus production Chromium SVG/download/error-recovery checks; include geometry regressions in the main suite and CI.
- Fix M06/M09 setup: require analytical-screening consent, assert project creation before authorization checks, test missing-consent rejection, and isolate the M01–M22 persistence path.
- See docs/features/CAD-ACCESS-PITCH-REMEDIATION.fa.md for acceptance, limitations and rollback. Independent expression-reference and final-runtime release requirements are not waived.

### Portable agent skills
- Refine the project skill into a normative procedure: defined terminology, stable requirement/phase IDs, explicit phase exit evidence, criterion-to-check traceability, numerical comparator semantics, scoped stop conditions, and independent implementation/verification/release states. Align review guidance and templates with those definitions.
- Restructure the primary skill as a task-routed bundle: six detailed reference guides, nine task runbooks, three reusable delivery assets, and nine explicit native-agent evaluation cases. Sync and verify complete bundles, including missing/drift/link checks, without claiming native-client or semantic certification.
- Add a comprehensive `solarpv-studio-engineering` primary skill for the entire project lifecycle, with architecture ownership, risk-based verification, domain acceptance, security/data/financial boundaries, platform delivery and release stop conditions. Keep audit/navigation/string-sizing as specialist companions.
- Standardize all four skills on shared SKILL.md name/description YAML frontmatter, usage triggers, procedures, and output contracts.
- Add Codex `.agents/skills` and Claude Code `.claude/skills` discovery copies with dependency-free sync/validation commands and CI parity checks. No numerical-model behavior changes.

### Accepted audit corrections
- Preserve optional manufacturer Vmp temperature coefficients through catalog selection, adapters and project snapshots; validate negative finite values across voltage-window engines and HTTP percent/fraction aliases.
- Share coefficient selection and disclose that Pmp/Isc fallbacks are not guaranteed conservative; retain missing-data numerical defaults.
- Add corrected AGENTS.md and audit/navigation/string-sizing skills without unsupported “verified” anchors or blanket coefficient-conservatism claims. See docs/features/VMP-COEFFICIENT-AUDIT.md for acceptance, limits and rollback.

### Remaining remediation (2026-11-03)
- Fixed deterministic POA azimuth contracts, owned concurrent shading workers and cooperative cancellation, CAD footprint/count consistency, rear-beam geometry, tracker shading/energy weighting, and low-load diesel rounding/zero-load handling.
- Added pinned independent component-geometry fixtures and HTTP/native Chromium/lifecycle regressions (`npm run test:remaining`). See `docs/operations/PRIORITIZED-REMEDIATION.fa.md` for acceptance, rollback and limits.
- Retired the unreproduced stored bifacial target as a visible WARN, retaining its discrepancy rather than tuning to it. Whole-model independent validation and local Docker runtime evidence remain blocked; no annual/field accuracy certification is claimed.

### Changed
- Phase 1 data protection: distinguish missing snapshots from failed recovery, validate imports off to the side, latch failed paths against all saves including shutdown, and expose degraded health. Copy complete transitive server source into the production image, use locked local tsx and supported Node, and add a real no-source-mount Docker smoke gate (local Docker unavailable). Remove eight disposable coverage files and four obsolete PR28 session instructions; retain active tests and referenced evidence. Two-phase plan and recovery guide: `docs/operations/PRIORITIZED-REMEDIATION.fa.md`.
- Register and execute ten independent SPA/string-feasibility reference witnesses in `npm test`; regenerate expected values without production outputs and test exact-node mutation sensitivity. Keep baseline/import failures fail-closed while recognizing executed mutant runtime rejection. Mark all structural diagnostic results and spreadsheet states explicitly NOT CERTIFIED; withdraw residual ASCE compliance claims without relabelling the legacy coefficients as an implemented standard. Global reference gate and model-replacement work remain open.
- Fix UTC-boundary solar azimuth with an independent 887-case NREL-SPA fixture; run it in `npm test`. Return explicit infeasible string status without clamping impossible strings to one module; support measured Vmp coefficients and warn on proxies. Require quick-size longitude and HTTP analytical-screening opt-in, retain provenance in saved projects, use the shared financial engine, scale-match demo equipment, and withdraw PVsyst-grade waterfall wording. See `docs/features/PRIORITY-AUDIT-REMEDIATION.fa.md`.
- Unify the workspace visual system: refined light/dark surfaces, responsive measured shell, accessible workflow navigation, page hierarchy, shared form/table/card sizing, and persistent comfortable/compact density. Bundle licensed Persian/English variable fonts locally instead of Google Fonts; improve mobile focus handling, reduced-motion and print separation. See `docs/features/WORKSPACE-DESIGN-SYSTEM.fa.md`.
- Retire the explicit AC interface requirement editor in every project mode and remove its active calculation, save, SLD and report dependencies. Discard legacy payloads with a migration warning/confirmation; retain independent feeder safety inputs and catalog consistency checks. MV architecture uses its own positive collector voltage, not a second injection declaration. Recomputed old projects may differ; review before finance.
- Replace the research JSON-only default with model parameter forms, actionable service/model/auth readiness, refresh/retry and server-computed result tables with provenance. Preserve advanced JSON, authentication, cancellation and no automatic financial adoption. See `docs/features/AC-RETIREMENT-RESEARCH-EXECUTION.fa.md`.
- Modernize ExcelJS-scoped CSV/ZIP dependencies to fast-csv 5.0.8 and unzipper 0.12.5, removing deprecated lodash.isequal/fstream/rimraf. Upgrade ESLint to 10.15 and react-hooks plugin to 7.1 while preserving the existing two Hooks rules. Align installer/launcher Node checks with the new runtime requirements; add real CSV/streaming XLSX regression tests. See `docs/features/DEPENDENCY-MODERNIZATION.fa.md`.
- Isolate research from site/climate editing in a lazy-loaded, bilingual Research & Laboratory tab with four tool sections and thirteen model topics, accessible keyboard/RTL/mobile navigation, and unchanged research authentication/adoption boundaries.
- Remove the duplicate System Mode & Grid Strategy dashboard: retain utility AC requirements and MV bay engineering under `electrical_requirements`, and place customer on-grid/off-grid policy with outage/autonomy inputs in Electrical Loads. Preserve project schema, engine calculations, saved inputs, and the last customer mode when switching project families. Update help and browser regression navigation. See `docs/features/RESEARCH-WORKSPACE.fa.md`.

### Added
- Double-clickable Windows `install.bat`: installs lockfile-pinned app and development dependencies, verifies them, and initializes `.env` without replacing existing settings. `start.bat` and the managed Windows runner reuse it for repairs; Node.js/npm prerequisites are checked with actionable errors. Optional Python research engines remain separate.

### Fixed
- PC launcher now detects stale/missing direct dependencies (including `@noble/hashes`) even when `node_modules` already exists, repairs them through npm, and rechecks before starting. The managed server uses direct Node + tsx without a Windows shell shim, avoiding DEP0190 and preserving spaced paths. See `docs/features/PC-LAUNCHER-DEPENDENCY-REPAIR.md`.

### Added
- Opt-in B2 `battery_protocol`: pinned PyBaMM current/rest/charge stages with preserved cell state, separate spatial/tolerance/IDAS-step-bound sensitivity, charge/heating ledgers, strict independent output witnesses and authenticated API/SDK/editor integration. Default-off `BATTERY_PROTOCOL_ENABLED`; no energy/finance adoption, measured-cell or safety qualification. See BATTERY-PROTOCOL.fa.md and its gate receipt.

## [1.0.3] - 2026-11-04

### Added
- **RFC3 Unit Tests tab**: the full `runCoreUnitTests()` suite (146 tests) is now runnable from RFC3ReportsTab → "Unit Tests" sub-tab, with per-test status and details.
- **LHS Timing Label**: sub-tab 4 displays explicit LHS vs CMC execution timing breakdown alongside the speedup factor (R12).
- **Dual-panel Climate API view**: "Parsed" (ClimateCity) and "Raw Provider Response" (ClimateResourceData with metadata) shown side-by-side, proving what the provider actually returned.

### Changed
- **Section A Provenance**: now reflects the ACTUAL project city (threaded via prop) rather than hardcoded Tehran. Extracted to `buildProvenanceRows()` for unit-test coverage.
- **Fetch buttons**: display REAL_INTERNET ON/OFF mode badge so users know whether they are seeing measured or analytical data.
- **R6**: Bumped physics model versions in `PHYSICS_MODEL_REGISTRY` (`civil_geotechnical_broms` to 3.1.0, `pv_single_diode_core` to 2.5.0, `optical_iam_thermo_coupled` to 3.1.0, `climate_resilience_15min` to 3.1.0) to reflect E1–E7 audit improvements.

### Fixed
- **R1**: provenance hardcoded to Tehran regardless of project site.
- **R2**: "raw provider response" panel was rendering the parsed `ClimateCity`, not the gateway's `ClimateResourceData`.
- **R8**: Section B now defaults to expanded and persists user toggle state in `localStorage` (`solarpv_section_b_expanded`).
- **R9**: missing "analytical fallback" indicator on Climate API tab.
- **R10**: empty confidence badge when `ClimateCity.confidence` was `undefined`.
- **R11**: validation re-run benchmark yields to browser macro-task queue so spinner renders during execution.
- **R13**: salt corrosion engine allows explicit `distanceToSeaKm` user overrides when `resolveDistance` is active.
- **R14**: dead `catch` in `handleFetchClimateApi` — now live after R2 bypass (surfaces explicit error state with fallback data).
- **R15**: `ClimateCity.dataRetrievalDate` accurately populated from `climateResource.metadata.retrievalTimestamp`.

### Removed
- **R3**: `AdvancedFeaturesModal.tsx` (dead code — `isOpen` never set true; all functionality available in RFC3ReportsTab).

## [1.0.2] - 2026-11-04

### Fixed

- **STRUCT-1**: unified wind pressure formula between structural and foundation engines (was 13.5% different for the same site; Tehran 130 km/h now 0.598 kN/m² in both via shared `calculateWindPressureQz`).
- **STRUCT-3**: Broms clay lateral capacity now uses the FHWA-NHI-16-009 §10.4.4 iterative form (was a non-standard `(2 + e/L)` denominator with no reference).
- **STRUCT-4**: `fosSlidingApplicable` flag added - the friction-based sliding FoS is now marked applicable only for ballasted blocks; the UI no longer shows it for pile/pier types (use the Broms FoS instead).

- **STRUCT-2 (correctness fix)**: wind overturning moment arm now derived from panel geometry (W/2 + h·sinβ) rather than h_mean·cosβ, and the safety suite gained a **pile uplift capacity check** (beta method for cohesionless, alpha for cohesive, per Eurocode 7 / FHWA-NHI-16-009), previously absent. `isStructurallySafe` is now foundation-type-aware: ballasted blocks verify overturning FoS ≥ 1.5, pile/pier/screw verify uplift FoS ≥ 2.0. **Behavior change**: many 28-module tables at 130 km/h wind are now correctly flagged as uplift-undersized (FoS_uplift ≈ 0.1–0.4). Re-verify foundation depth and pile count for existing pile-based designs.

- **STRUCT-5 (low)**: added ASCE 7-22 §26.10.1 Ke elevation factor to wind pressure. qz drops ~4.2% at 1190 m (Tehran) and ~5.7% at 1620 m (Boulder). Sea-level sites unchanged. `calculateWindPressureQz` now accepts an optional `elevationM` argument; both callers pass `input.elevationM ?? 0`.
- **STRUCT-6 (medium)**: unified `cpUplift` and cos(β) treatment between `structuralEngine` and `foundationRecommendation` (exported `cpUpliftFor`/`cpDownforceFor`). Reported uplift-per-post diverged ~45% between tabs; now within 10% (residual is the dead-load model - v1.1.0). Note: the `fosUplift` result field is a REDEFINITION (previously deadLoad/uplift, meaningless) - it now means pile tension FoS per E5.1.
- **STRUCT-7 (medium)**: `foundationRecommendation` now includes wind downforce (1.2·qz·cpDownforce·A) in compression-per-post; previously omitted, under-reporting compression by 20-30% at high wind. `upliftPerPostKn` is now exposed in the output.

- **STRUCT-8 (low)**: `shadingSunPathEngine` winter-solstice altitude formula was `90 − latitude − 23.45` (Northern-hemisphere only), giving nonsensical `recommendedMinPitchM` for southern sites (Sydney 3.56 m — less than the 4.6 m collector width). Changed to `90 − |latitude| − 23.45` and made the winter-solstice profile hemisphere-aware (day 172 / Jun 21 label for southern latitudes). Northern sites bit-identical. Sydney: min pitch 3.56 m → 7.57 m (physically valid).
- **STRUCT-9 (documentation)**: snow-load `Ce·Ct·Is` assumptions are now documented in code. Current implementation uses `pf = pg·Cs·cos(β)` with `Ce = Ct = Is = 1.0`, omitting the 0.7 roof factor from ASCE 7-22 §7.4.1. This is conservative and physically correct for ground-mount panels (no roof-level wind/thermal reduction applies). For rooftop ballasted systems the 0.7 factor SHOULD apply; differentiated in v1.1.0. **No numerical change** in this release.

## [1.0.1] - 2026-11-03

### Fixed

- **ENG-1 (critical)**: solar position azimuth returned 180° inverted in both the morning and afternoon branches. Tehran summer 09:00 returned 265.9° (should be 94.9°); afternoon returned the mirror. Affects the `POST /api/v1/solar/position` endpoint and any future internal caller.
- **ENG-2 (high)**: off-grid battery autonomy sizing used the nighttime-only load instead of the full 24-hour load, undersizing the BESS by ~2×. A 20 kWh/day site with 2 days autonomy now correctly sizes to ~52.8 kWh gross (was ~24.8 kWh). On-grid outage sizing had a related bug (`outageHours / 24` instead of `outageHours / 12`). Both fixed via the new `computeAutonomyEnergyRequirement` helper.

- **ENG-3 (medium)**: inverter clipping loss was non-monotonic at DC/AC ratio = 1.3 (jumped from -0.2% to -0.065% as ILR crossed 1.3, then increased again - physically impossible since higher ILR must yield more clipping). Formula is now continuous and monotone. Note: annual yield for arrays with DC/AC > 1.3 shifts by a small amount (+0.2% additional loss at ILR = 1.4) - this is the correct behavior (the pre-fix formula under-counted clipping in the 1.3-1.5 ILR band).
- **ENG-4 (low)**: hot-case string sizing used the Voc temperature coefficient instead of the Pmp coefficient (IEC 62548 §7.2). Undersized the minimum-modules count by 1 in some hot climates. Fixed by using `betaPmpPerC` when supplied, falling back to `betaVocPerC` for backward compatibility. Some configs that previously emitted no MPPT-floor warning will now correctly warn that the string is too short for the hot-case MPPT minimum.

- **ENG-5 (low)**: `calculatePoaIrradiance` was a collapsed 3-bin approximation of the Perez 1990 model that also dropped the zenith-angle terms (`f13·θ_z`, `f23·θ_z`). Replaced with the full 8-bin coefficient table (Duffie & Beckman 4th ed., Table 2.5.1). Clear-sky diffuse POA now matches hand calculation to ~1 W/m² (previously under-counted by ~13 W/m² at very high clearness). Affects only the `POST /api/v1/solar/poa` endpoint; no internal physics path consumes this function.
- **ENG-7 (low)**: tracker transposition gain in `computeWaterfallLosses` used a hardcoded fixed-tilt comparison baseline of 30° regardless of latitude, over-crediting the tracker at sites where the true optimal tilt is far from 30°. Baseline is now latitude-derived (`|latitude| × 0.88`). User-visible: reported tracker gain drops from ~42% to ~29% at Singapore (1.35°N) and shifts at Berlin (52.52°N); Tehran (35.69°N) is near-invariant (~24%). The ×1.168 fixed-tilt-over-GHI anchor and the non-tracker 16.8% baseline are unchanged. The underlying sun-path's absolute `poa_fixed/GHI` ratio is still low (~1.045 vs the ~1.18 physical expectation) - separate issue deferred to v1.1.0.

- **ENG-6 (low)**: LCOE denominator floored at 1 kWh, inflating LCOE by up to 1000x for pathological inputs producing finite-but-sub-unit discounted energy. Floor raised to 0.001 kWh. No observable change for realistic plants (discounted energy is in the millions of kWh); the guard only affects degenerate inputs.
- **ENG-8 (none)**: removed dead `const b = (2π·(dayOfYear − 81)) / 364` in `shadingSunPathEngine.ts` - a Cooper-equation intermediate left behind when the declination formula was switched to Spencer. No behavioral change.

## [1.0.0] - 2026-11-03

### Changed

- README rewritten to describe the actual stack (React 18 + Vite 6 + TypeScript 5, Express 4 via tsx); the out-of-tree .NET 8 MAUI + Blazor Hybrid + Rust + PostgreSQL + gRPC roadmap docs are archived with an explicit "NOT THE CURRENT IMPLEMENTATION" banner (BUG-11).
- `scripts/sync-docs.ts` rewritten to derive ADR titles/statuses from `docs/adr/` source instead of a hardcoded list; `docs/STATUS-RFC-3.0.md` regenerated with all 10 ADRs (BUG-12).
- `metadata.json` capabilities corrected — phantom `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` removed (BUG-19).
- `.env.example` now documents every runtime-read variable: `VITE_REAL_INTERNET`, `PORT`, `NODE_ENV`; `.env`/`.env.local` confirmed git-ignored (BUG-20).
- Full TypeScript migration to `strict: true` (Phases 5.0–5.4: safe sub-flags, `noImplicitAny`, `strictNullChecks` + `strictPropertyInitialization`, umbrella flip; zero `@ts-nocheck` remain).
- `verbatimModuleSyntax: true` enabled with all type-only imports converted (BUG-15).
- CI now runs `npm run lint`, `npm test`, and `npm run test:smoke` on every PR/push (BUG-17).

### Fixed

- BUG-1: `process.env` read directly in browser-bound modules — replaced with a cross-runtime `runtimeEnv` helper + Vite `define`; `src/` is now `process.env`-free.
- BUG-2: user pricing silently reset to defaults on every project save/load round-trip — `UserFinancialPricingSchema` aligned to the canonical 21-field `UserFinancialPricing` interface.
- BUG-3: NaN battery SoC in the 24h simulation for zero-BESS (powerplant) mode — guarded, SoC pinned to 100; sim24h tab hidden in powerplant mode.
- BUG-4: circular dependency between `climaticData.ts` and `dataGateway/*` — shared types extracted to leaf module `src/engine/types/climateTypes.ts`.
- BUG-5: a 1 MW utility plant displayed a 48 V "DC bus" — inverter DC bus (from MPPT ceiling) and battery DC bus are now reported as separate KPIs.
- BUG-6: string sizing used STC Vmp for the MPPT upper bound, over-sizing strings ~2 modules in winter — now uses coldest-day Vmp per IEC 62548 §7.2.
- BUG-7: financial engine had zero golden-value tests — added LCOE (independent recomputation), NPV, and IRR golden tests.
- BUG-8: FinancialTab numeric inputs could produce NaN LCOE via `discountRatePct = 0` — per-field sanitizer with minimums added.
- BUG-9: two diverging equipment catalogs — engine `DEFAULT_*` now derived from the canonical `equipmentCatalogData.ts` via adapters.
- BUG-10: tracker config crash during render — `computeTrackerState` sample wrapped in try/catch with a bilingual warning; GCR/rotation/axis-tilt inputs clamped.
- BUG-11: README advertised a .NET 8 MAUI stack that does not exist in this repo.
- BUG-12: `sync-docs.ts` wrote hardcoded, incorrect ADR summaries to the status doc.
- BUG-13: four dead components removed (QuickSizing, SizingCalculator, EpcProposalModal, CatalogManager).
- BUG-14: no React error boundary — any render throw blanked the whole app; `ErrorBoundary` added around `<App/>`.
- BUG-16: WebGL/Leaflet resource leaks under React StrictMode double-invocation — idempotency guards and ref-nulling cleanup added.
- BUG-17: CI never invoked `npm run lint`; pre-existing `projectMigration.ts` type error fixed so lint is a hard gate.
- BUG-18: stale `bun.lock` coexisted with `package-lock.json` — removed; npm is the pinned package manager.
- BUG-19: phantom Gemini capability advertised in `metadata.json` with no corresponding code.
- BUG-20: `.env.example` was missing the variables the app actually reads.
- BUG-22: literal `\n` (backslash + n) artifact in benchmark output polluted captured evidence files — fixed and evidence regenerated.

### Security

- `process.env` fully removed from `src/` (BUG-1); browser bundle no longer reads Node env directly.
- Post-strict audit (`docs/evidence/post-strict-audit.md`) records a full security grep pass: no `eval`, no `dangerouslySetInnerHTML`, no plaintext http network calls, no `process.env` in src; `JSON.parse` validation review deferred (Phase 6.5).
- `.env` / `.env.local` confirmed git-ignored (BUG-20).

### Internal

- TypeScript strict-mode migration data: `docs/evidence/phase-5.0-baseline.md`, `docs/evidence/phase-5.3-measurement.md`.
- Post-strict audit: `docs/evidence/post-strict-audit.md` — 0 fix-now, 6 defer, 5 accept; verdict READY for v1.0.0.
- Test suite grew from 110 to 117 with regression tests for BUG-3 (NaN SoC), BUG-4 (module-cycle), BUG-6 (cold-Vmp MPPT), BUG-7 (LCOE/NPV/IRR goldens), BUG-9 (catalog unification).
- Bundled Leaflet CSS via `main.tsx` import; unpkg CDN link removed from `index.html`.

[Unreleased]: https://github.com/hajianamir/solarpv-studio/compare/v1.0.3...HEAD
[1.0.3]: https://github.com/hajianamir/solarpv-studio/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/hajianamir/solarpv-studio/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/hajianamir/solarpv-studio/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/hajianamir/solarpv-studio/releases/tag/v1.0.0

## Applied research (bounded A1/D3; default off)

- Add authenticated nonlinear PVWatts/LCOE scenarios and pinned Gregorian local-calendar/DST bill ensembles with API/SDK/editor support.
- Add upstream pvlib/IANA provenance, independent TypeScript witnesses, offline numerical, security/rollback and browser tests.
- No automatic finance/energy adoption, calibrated UQ, measured-load claim or full A1–D3 completion. See `docs/features/APPLIED-RESEARCH.fa.md`.

## C3 spatial research kernel (partial, opt-in CLI only)

- Add bounded conservative 1D isothermal enthalpy finite-volume melting kernel; no API/SDK/UI integration or PV-T/PEM coupling claimed.
- Add independently generated 70-digit Neumann fixtures, 13 tests including space/time refinement, energy conservation, offline execution and CLI rollback.
- No annual-energy/finance adoption or experimental/material qualification. See `docs/features/STEFAN-SPATIAL.fa.md`.

## Spatial Stefan product integration (bounded C3)

- Add strict authenticated API/SDK/editor path for existing Stefan kernel behind independent default-off SPATIAL_RESEARCH_ENABLED.
- Add O(cells) constitutive/grid/energy witnesses (not a full PDE proof), tamper/flag/rollback and production browser archive/cancel tests.
- Preserve research-only boundary; no coupling, field qualification or full A1–D3 completion claim. See `docs/features/SPATIAL-INTEGRATION.fa.md`.

## B3 all-incoherent optics (bounded, default off)

- Add actual optional tmm0.2.0 incoherent adapter for normal incidence and all-thick layers with nonabsorbing outer media.
- Add independent geometric-series/phase-average witnesses, frozen engine-source provenance, API/SDK/editor, auth and dual flag rollback tests.
- No roughness, mixed-stack, measured EQE, electrical yield or full-roadmap claim. See `docs/features/INCOHERENT-OPTICS.fa.md`.

## D2 selected-material inventory research (default off)

- Add real PV ICE replay for seven frozen c-Si baseline materials and versioned caller-declared annual kg reconciliation with explicit context/boundary.
- Add source acquisition/projection, independent area/mass and ledger witnesses, glass regression, auth/flag rollback, API/SDK/editor and browser tests.
- No verified site inventory, whole-module LCA, carbon/cost credits or full-roadmap completion claimed. See `docs/features/MATERIAL-INVENTORY.fa.md`.

## C3 bounded one-way PV-T/PCM to PEM coupling (default off)

- Derive PEM mean interval electrical feed solely from collector electrical energy, area and transfer efficiency; reject manual nested forcing.
- Add coarse/fine H2 sensitivity, signed global energy ledger, API/SDK/editor and independent flag rollback tests.
- No thermal feedback, preheat credits, instantaneous-power feasibility, real equipment validation or full-roadmap claim. See `docs/features/PVT-PEM-COUPLING.fa.md`.

## A1 descriptive interval calibration interface (default off)

- Add exact-rank absolute-residual bands, explicit unbounded small-sample encoding and disjoint-site temporal holdout metrics; reject overlapping measurement windows.
- Add pinned author notebook/license provenance, independent finite-population/rank tests, API/SDK/editor and auth/flag/rollback/browser coverage.
- Exchangeability and model freeze remain unverified; no field calibration, energy P90, censored RUL interval, automatic finance adoption or full-roadmap completion. See `docs/features/INTERVAL-CALIBRATION.fa.md`.

## Foundation evidence remediation — 2026-11-03

- Keep soil design strength explicitly null/unassessed across ground-foundation calculations, legacy snapshots, hashes, recommendations, provenance and bilingual reports/exports; preserve numeric screening diagnostics and raw legacy geology.
- Add provenance-aware legacy rock review warnings and explicit frost/Broms applicability with unavailable qualified design embedment; no physical-model validation or formula changes.
- Bound typed unsupported-soil negative caching to 128 entries and 30 seconds with expiry, abort and recovery regressions. See ADR-052; overall remediation and engineering evidence remain incomplete.

## Explicit POA API v2 — 2026-11-03

- Add opt-in strict versioned POA requests requiring declared surface convention and north-clockwise solar azimuth, with canonical numeric units and rejection of legacy aliases.
- Preserve v1 behavior, deprecation, stored project angles and the shared numerical implementation. Actual HTTP cardinal/hemisphere/serialized-replay/invalid-input tests are part of `test:remaining`; see ADR-053. Not physical-model or field validation.
