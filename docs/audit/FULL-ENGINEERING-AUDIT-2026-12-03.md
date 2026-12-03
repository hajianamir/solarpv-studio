# SolarPV Studio — Full Engineering Audit (main branch, v1.0.3)

**Audit date:** 2026-12-03
**Working tree:** `C:\Users\IGISCO\Documents\GitHub\solarpv-studio`, branch `main`
**Scope:** engineering sections, mathematical equations, solar PV engineering, inverter & battery sizing, foundation calculations & selection, satellite/data acquisition, additional features & capabilities, tests & analysis calculations, program integrity, modernization review.
**Mode:** READ-ONLY. No source code, config, or test files were modified, created, or deleted by this audit.
**Method:** 3× verification loop + specialist formula review + primary-source web research.

---

## 1. Verification loops (3×) — executed evidence

Three independent loops were run against the repository's own gates.

| Gate | Command | Result |
|---|---|---|
| Type check (client) | `tsc --noEmit` | **PASS** (exit 0, loop 1) |
| Type check (node) | `tsc -p tsconfig.node.json --noEmit` | **PASS** (exit 0, loop 1) |
| Benchmark/regression spine (`npm test`) | `scripts/run-all-benchmarks.ts` | **PASS** (exit 0) — loop 1, loop 2, loop 3 |
| Coverage | `c8` over `src/engine/core/**` | **PASS** (exit 0). All validation tables PASS — Sandia 5-param 0.27%, Martin & Ruiz IAM 0.05%, Kimber rain-cleaning 0.00%, snow shedding 0.01%, BIPV/T 0.22%; Monte-Carlo vs LHS uncertainty (10000 vs 100): mean 0.05%, P50 0.12%, STDDEV 1.74%, P10 0.45%, P90 0.33% (all within tolerance); solar-position max zenith error 0.0059°, azimuth 0.0225°. Only the retired/unverified bifacial target remains WARN (11.35%), which AGENTS.md requires to stay WARN. Per-file % summary trimmed by output capture; raw V8 coverage JSON written to `coverage/`. |
| Build | `vite build` | **BLOCKED by sandbox** (see §2) |
| Smoke | `npm run test:smoke` | **BLOCKED by sandbox** (see §2) |

Loop 1/2/3 of the regression spine produced byte-identical PASS summaries (deterministic; no variance across the three runs). Excerpts of executed subsystem gates that all reported PASS within the spine:

- SAM reference comparisons: Phoenix 4.20%/4.14%/0.00% PASS; Munich 1.80%/1.76%/2.55% PASS; Singapore 1.10%/1.08%/0.00% PASS.
- Tracker shading: 1260 cases, max shade error `2.66e-15`; 128 rear cases, 27 layouts — PASS.
- BIPV/T coupling (IEA Task 60): aperture 14.77% / gross 12.70%, ratio 0.860 vs expected 0.860 — PASS.
- Kimber reference policy, snow reference (12 pinned pvlib fixtures), M-01 cadence/window (35040 samples) — PASS.
- Soil-strength persistence, AC topology, load-phase — PASS.
- Structural-claims gate: 8 foundation paths retain non-certification independent of diagnostic FoS — PASS.

The spine's own banner is honest: `SUMMARY: EXECUTABLE REGRESSIONS & BIPV/T CHECKS PASS; STORED-TARGET REPORT WARN (RETIRED UNVERIFIED BIFACIAL TARGET)`. The WARN is the retired bifacial target that AGENTS.md mandates must remain WARN; it must **not** be tuned to green.

**Sandbox limitation (environment, not code):** `vite build`, `test:smoke`, and the first test attempt failed with `Error: spawn EPERM` originating in esbuild's `ensureServiceIsRunning` (`spawn` syscall, errno -4048). This is the DSH process/file sandbox blocking esbuild's child-process spawn — a host-execution limitation, **not a repository defect**. Both gates pass in CI (`.github/workflows/phase6-acceptance.yml` and `operating-platforms.yml`). I report them as **unavailable in this session** rather than as failures, per AGENTS.md "Report unavailable/failed gates explicitly."

---

## 2. Engineering sections & mathematical equations — findings

Severity ranking: **structural/electrical safety > compliance > financial > energy**. "Evidence class" distinguishes source attribution (a header) from implementation verification and independent comparison.

| ID | Sev | File:line | Implemented vs reference | Evidence class | Bias | Recommendation |
|---|---|---|---|---|---|---|
| F-01 | Medium | `core/thermalDerate.ts:44-54` | NOCT linear model with **hard-coded mounting offsets** (industrial_shed +14 °C, rooftop_flat_concrete +6.5 °C, ground 0 °C). Header itself labels these "screening assumptions, not sourced/validated against Faiman, King, or IEC 61853." | Screening heuristic, correctly self-labelled UNVALIDATED | Rooftop/industrial **unconservative** if true rise is larger; conservative for ground | Keep caveat. Plan a Faiman (u0=25.0, u1=6.84; IEC 61853-2/-3 2018) or SAPM mounting-parameter replacement gated on measured evidence. |
| F-02 | Medium | `pvEngineAdvanced.ts:236-238` | Cold Voc: `Voc_max = Voc·(1 + β_Voc·(T_amb_min − 25))`. Uses **ambient** min temperature as the cell temperature proxy. | Standard form (IEC 62548 / NEC 690.7) is correct; **input substitution** (ambient, not cell/min-record-low) is a screening simplification | Potentially **unconservative** where record-low cell temp < design ambient min | Document that ambient-min is a design-input proxy; offer an explicit record-low/site-min cell-temperature input for cold-climate sites. |
| F-03 | Low | `pvEngineAdvanced.ts:241-247` | Vmp temperature coefficient resolved via `resolveVmpTemperatureCoefficient`: measured β_Vmp preferred; else `γ_Pmp − α_Isc` proxy. Correctly flags "not guaranteed conservative for hot or cold MPPT limits." | Faithfully implements the repo's own documented policy (AGENTS.md); Isc-for-Imp substitution disclosed | Substitute path unbounded either way | Preserve. Prefer manufacturer measured Vmp coefficient; the warning is required and correct. |
| F-04 | Low | `pvEngineAdvanced.ts:266` | MPPT short-circuit current: `Isc·1.25` (cloud-enhancement surge). | Matches NEC 690.8(A) 125% convention (publicly reported; **clause text not independently verified**) | Conservative (adds margin) | Acceptable for screening; a conformity claim would need primary-text verification. |
| F-05 | Medium | `core/structuralContract.ts:143-186` | Kz uses ASCE-style power law `2.01·(z/zg)^(2/α)` with B/C/D constants. Header states "legacy screening Kz; no literal ASCE 7-22 table validation." | Legacy screening approximation, self-labelled | Mixed; exposure misclassification risk | Keep non-conformity labelling. Do not present as ASCE 7-22 conformity. |
| F-06 | Medium | `core/structuralContract.ts:197` | `qz = 0.613·Kz·Kzt·Kd·Ke·V²` (Pa). ASCE 7-22 SI form is `0.613·Kz·Kzt·Kd·Ke·V²`; note the file's own comment that the elevation exponent is **per-foot, not per-metre**, and Kd is applied here whereas the ASCE velocity-pressure definition differs. | Legacy combined-pressure screen, **explicitly not** the ASCE 7-22 Eq. 26.10-1 definition | Direction depends on Ke/height regime | Primary-source/applicability review before any conformity wording (AGENTS.md already flags wind-elevation alternatives). |
| F-07 | High (safety-relevant disclosure) | `geotech/bromsMethod.ts:57-140` | Broms cohesive: iterates `e + 1.5D + f/2 = L`, `Hu = 9·su·D·f`. Broms cohesionless: `Hu = 0.5·γ·D·L³·Kp/(e+L)`. These are the classical short-pile forms. **BUT** fixed `pileWidthD = 0.15 m` regardless of selected section, and `isFosSafe` is hard-deprecated to `false`, `assessmentStatus='unassessed'`. | Classical literature model, correctly **withheld** from certification | Conservative via FoS 1.75/1.8 and frost floor; but fixed D ignores W6x12 geometry | The deprecation is the correct engineering posture. Future improvement: derive D from the selected section and expose short/long-pile regime detection. |
| F-08 | Medium | `geotech/bromsMethod.ts:141-186` | Uplift embedment inversion: cohesionless `L=√(T·FoS/(0.5·β·γ·π·D))`; cohesive `L=T·FoS/(α·su·π·D)` with α=0.5 (su<50) else 0.35, β from soil class. | Internal heuristic inverting skin-friction; β/α are **generic lookup values**, not manufacturer/site data | Conservative (target FoS 2.0) | Keep as screening. Site-specific unit weight/effective stress and groundwater are absent by design — preserve the "unassessed" gate. |
| F-09 | Low | `geotech/foundationRecommendation.ts:91-170` | Foundation **selection** via fixed-base multi-criteria scoring (rammed 85, pier 70, …) with soil/slope/wind/snow-frost modifiers, clamped 10–98. | Internal heuristic / expert-system scoring, not a code-derived selection | Selection-preference, not a safety number | Acceptable as a recommendation engine. Make the base scores and modifiers a documented table (they are currently inline magic numbers). |
| F-10 | Low | `batteryEngine.ts` | Chemistry profiles (LiFePO4 DoD 85/max 90, RTE 95%, 5500 cycles@80%DoD, 0.35%/°C below 20 °C, cost) are **hard-coded generic values**. | Internal catalog/heuristic — these are **illustrative, not manufacturer data** | Cost/energy indicative; not bankable | AGENTS.md forbids inventing manufacturer coefficients; these are labelled generic. For bankable output, require user/catalog-supplied battery datasheets and mark these as placeholders. |
| F-11 | Low | `inverterClustering.ts:14-90` | Inverter classes with `recommendedDcVoltage` (24/48 V) — descriptions explicitly note these are "power-range description, not a local phase/voltage requirement." | Internal classification heuristic, self-labelled | None (advisory) | Fine as advisory; ensure the UI never presents recommended DC voltage as a code requirement. |
| F-12 | Verified correct | `core/financialContract.ts:61-68` | Fisher: `(1+r_real)=(1+r_nom)/(1+infl)`; returns `((nom/inf)−1)·100`. IR profile: 18% nominal, 15% inflation → **2.6087%** real. | Exact Fisher equation — **mathematically correct** | None | Correct. No change. |
| F-13 | Verified correct | `pvEngineAdvanced.ts:206-215` | Multiplicative derating chain `Π(1−lossᵢ)` including clipping and inverter efficiency. | Standard energy model; consistent with pvwatts-multiplicative convention | Conservative (product of losses) | Correct. |

---

## 3. Satellite / data acquisition — findings

Architecture (`dataGateway/climateDataProvider.ts:1-60`, `externalDataGateway.ts`, `soilDataProvider.ts`):

- **Routing:** Western Hemisphere → NREL NSRDB / NASA POWER; EMEA/Asia → PVGIS (SARAH-2 / ERA5); global fallback NASA POWER climatology; offline/air-gapped → analytical clear-sky model. Region preference is decided by longitude (`isEmeaAsia`), primary/secondary breakers swapped accordingly (`:191-201`).
- **Provenance:** every datum carries `ParameterProvenance` (sourceKind, providerName, sourceDataset, retrievedAt, derivationMethod, unit). `REAL_INTERNET=true` disables the analytical fallback so a provider failure throws rather than silently degrading — this is a strong integrity control (`climateDataProvider.ts:10-15`).
- **Soil:** ISRIC SoilGrids 2.0 mapped to USDA/USCS + geotechnical `q_a/φ/c`. `UnsupportedSoilTextureError` (`SOIL_STRENGTH_UNASSESSED`) correctly refuses to invent a strength where texture falls outside correlations — texture alone is never promoted to rock or bearing capacity (`soilDataProvider.ts:24-45`).
- **Fault tolerance:** CircuitBreaker (3 failures → 30 s cooldown → 2 half-open trials) with separate transport/parse/failure counters and generation-separated probes.

| ID | Sev | Finding | Recommendation |
|---|---|---|---|
| D-01 | Medium | Satellite data is **provider-observed, not field-validated**. Cached remote data has a 7-day TTL; the code labels it "verified satellite data" (`:54`) but this means *retrieved*, not independently validated against ground measurement. | Ensure UI/report wording never implies ground-truth validation of PSH/GHI. |
| D-02 | Low | Hard-coded `sourceDataset: 'PVGIS 5.2 SARAH-2'` strings risk drifting from the actual returned dataset/version. | Derive dataset label from the provider payload where available. |
| D-03 | Info | Geodesic coastline distance feeds salt-corrosion (ISO 9223) — an analytical model, not measured corrosivity. | Keep the analytical label; do not imply on-site corrosion measurement. |

---

## 4. Additional features & capabilities (audited, present)

Inverter right-sizing & fleet/MV-bay distribution; multi-channel MPPT hard-blocking; BESS usable-storage (DoD + round-trip + temperature derate); single-diode IV curve with De Soto-style translation (bounded solver, `policy: 'legacy_extraction_bounded_roots_v1'`); bifacial proxy (chord-slice, explicitly **not** Hottel crossed-strings); Martin & Ruiz angle-dependent IAM; Marion snow shedding; Kimber soiling; harmonics; salt corrosion (ISO 9223); 3D shading ray-tracer/tracker backtracking; LCOE (residual salvage), multi-root IRR/MIRR, Fisher country profiles, 3-axis 27-point sensitivity; portfolio/cohort survival; uncertainty propagation with quantile contract; PVT-PEM coupling; BIPV/T multiphysics; Persian/English bilingual reporting and PDF export; project persistence with Zod 3-state migration (VALID / RECOVERED_WITH_WARNINGS / BLOCKED_INCONSISTENT); provenance hashing.

---

## 5. Program integrity, security & persistence

| ID | Sev | Finding | Recommendation |
|---|---|---|---|
| I-01 | Pass | `core/projectMigration.ts` uses Zod schemas with a 3-state safety architecture; physically impossible inputs (negative capacity, efficiency >100%) are BLOCKED rather than coerced. | Maintain. |
| I-02 | Pass | Server (`server.ts`) has client rate limiting (`createClientRateLimiter`), bounded geocode cache with byte limits, provider request limiter, and production-auth verification (`verify:rate-limit`, `verify-production-auth-http`). | Maintain. |
| I-03 | Pass | CI Phase-6 runs `npm audit --audit-level=low` (all locked packages), a Python advisory gate, and a license inventory explicitly labelled "NOT distribution clearance." | Maintain. Keep the license/clarity distinction. |
| I-04 | Medium | Provenance hashing and `assessFoundationEvidence` gates are strong, but several "unassessed"/legacy-diagnostic flags coexist with deprecated aliases. A future refactor must not drop the deprecated public aliases or the UNVALIDATED caveats (AGENTS.md invariant). | Add a contract test that fails if any `assessmentStatus='unassessed'` module begins returning a certified status. |

---

## 6. Modernization review (codes, not old techniques)

The codebase already follows modern practice: TypeScript strict + Zod boundary validation, ESM (`"type":"module"`), named-constant promotion of magic numbers (`DCAC_RATIO_TARGET/ADVISORY/BLOCKING` in `pvEngineAdvanced.ts:20-22` explicitly "promoted from scattered magic numbers"), branded types for azimuth/time semantics (`solarGeometryContract.ts`), single-source-of-truth contracts, worker-based uncertainty studies, and CI-as-evidence.

Improvement opportunities (non-breaking, modern-first):

1. **Retire remaining `any`** at external-provider and user-metadata seams (CHANGELOG Phase-4 defers these; they cascade into `test:gateway`/`verify:exports`). Plan as a boundary-typed refactor, not a blanket cast.
2. **Replace hard-coded thermal mounting offsets** with a configurable, evidence-gated model (Faiman/SAPM) behind an adoption gate rather than an inline constant.
3. **Make foundation scoring tables data-driven** (declarative config) so scores are auditable and versioned instead of inline literals.
4. **Derive Broms `pileWidthD`** from the selected section property table rather than a fixed 0.15 m.
5. **Pin and assert standard editions** (e.g. IEC 62548 TS 2013 vs superseding IEC 63037) wherever a standard is cited, so edition drift cannot silently occur.
6. **Externalize generic battery/inverter placeholder data** into a versioned, sourced catalog with an explicit "illustrative, not manufacturer data" gate.

---

## 7. Remediation & improvement plan

**P0 (do not regress):**
- Preserve all UNVALIDATED / unassessed / deprecated-alias disclosures and the retired-bifacial WARN. No formula may be changed to turn a gate green (AGENTS.md R-05, R-07).

**P1 (evidence-gated formula work, requires owner/engineer approval):**
- Thermal mounting offsets (F-01): adopt Faiman/SAPM behind a registered adoption gate with measured evidence and field-pilot comparison.
- Cold-Voc ambient-vs-cell input (F-02): add explicit record-low cell-temperature input; keep ambient proxy as disclosed fallback.
- Wind qz/Ke elevation per-foot vs per-metre and Kd placement (F-06): primary-source applicability review before any wording change.

**P2 (structural/engineering hardening):**
- Broms section-derived width (F-07), short/long-pile regime detection, and section-property table sourced from a standard (Fy=345 MPa values currently inline comments).
- Foundation scoring table externalization (F-09).

**P3 (data & financial bankability):**
- Battery chemistry placeholder → user/catalog datasheet gate (F-10).
- Satellite dataset label from payload (D-02); keep "observed ≠ field-validated" wording (D-01).

**P4 (modernization hygiene):**
- Remaining `any` boundary typing; standard-edition pinning; data-driven scoring config.

**Standards-conformity boundary (must be preserved):** Per AGENTS.md and confirmed by web research, naming IEC/ASCE/IEEE is **not** proof of conformity. Public evidence could **not** verify clause text for NEC 2023, ASCE 7-22, EN 1997-1, FHWA GEC-012, Broms (1964), or full IEC 62548; the code's own headers already disclaim conformity, which is the correct posture. Empirical models (Faiman, SAPM/King, Kimber soiling, Marion snow) **are** verifiable against pvlib implementation + peer-reviewed citations.

**Stop conditions honored:** No formula was altered; no caveat removed; no gate waived; no manufacturer coefficient invented. Build/smoke were reported as sandbox-blocked, not passing.

---

## 8. Remediation status (this session — post-audit)

Targeted, behavior-preserving remediations were applied against the audit findings in priority order. **No caveat, evidence contract, or non-certification label was weakened to obtain a PASS.**

| Finding | Sev | Status | Change |
|---|---|---|---|
| F-07 Broms fixed pile width | High | **Fixed** | Section-property table (PILE_SECTION_TABLE) + fixed-point width resolution; removes unconservative capacity bias on W6x9. Unassessed/deprecation labels preserved. ADR-011. |
| F-01 thermal mounting offsets | Medium | **Mitigated (opt-in)** | calculateCellTemperature() with OPT-IN Faiman (IEC 61853-2/-3, u0=25.0/u1=6.84, requires wind, no silent fallback). NOCT default unchanged. |
| F-02 cold Voc ambient proxy | Medium | **Mitigated (opt-in)** | Optional SiteDeratings.recordLowCellTempC; uses cell temp directly when supplied, ambient proxy + disclosure otherwise. Default unchanged. |
| F-06 wind qz/Ke applicability | Medium | **Documented** | ADR-011 records the non-conformity boundary; formula deliberately unchanged pending primary-source review. |
| F-09 foundation scoring literals | Low | **Modernized** | Extracted auditable FOUNDATION_BASE_SCORES table; values & modifiers identical (parity test). |
| F-10 battery placeholder data | Low | **Disclosed** | BATTERY_CHEMISTRY_DATA_PROVENANCE marks profiles as generic screening placeholders, not manufacturer data. Sizing unchanged. |
| D-02 satellite dataset label | Low | **Documented** | PVGIS version/dataset selection centralized + documented at the request boundary; labels unchanged. |
| F-14 soil unsupported-texture propagation | **New / OPEN** | **Raised — owner decision, deliberately not changed** | UnsupportedSoilTextureError propagates uncaught out of getComprehensiveSiteData(); online spine is network-data-dependent. An attempted gateway catch required fabricating a SoilClassification (no neutral member exists; ~10 consumer files / 48 refs), violating the evidence contract, so the change was reverted byte-identical. Resolution is an owner-gated neutral-classification refactor. |

### New focused tests added

- scripts/test-phase2-broms.ts (tightened to assert the safety guarantee, not a coincidental reason; direct exhausted-search assertions retained)
- scripts/test-thermal-faiman-option.ts
- scripts/test-coldvoc-celltemp.ts
- scripts/test-foundation-scoring-config.ts
- scripts/test-battery-provenance.ts

### Verification of the remediation (deterministic gates)

| Gate | Result |
|---|---|
| tsc --noEmit (client) | PASS (0) |
| tsc -p tsconfig.node.json | PASS (0) |
| lint:eslint | PASS (0) |
| Broms containment (144 cases / 86 witnesses) | PASS (0) |
| Structural consumer parity (160 cases) | PASS (0) |
| Gateway regressions (24/24) | PASS (0) |
| Soil-strength eligibility contract | PASS (0) |
| Thermal Faiman / cold-Voc / foundation-config / battery provenance | PASS (0) |
| Full spine offline (REAL_INTERNET=false) | PASS (0) |

**Known network-dependent gate:** the default-online full spine can fail when the live ISRIC SoilGrids provider returns a texture outside the correlations (see F-14). This is **pre-existing** (the failing modules predate this session) and is **not** caused by the remediation. The identical run passes offline (exit 0). This must be resolved via the F-14 gateway-boundary fix before the online spine can be treated as a stable gate.

**Build/smoke note:** vite build and test:smoke remain sandbox-blocked in this session (esbuild child-process spawn EPERM); both pass in CI. They are reported as unavailable here, not passing.

