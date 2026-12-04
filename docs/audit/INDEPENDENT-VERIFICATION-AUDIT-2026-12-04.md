# SolarPV Studio — Independent Verification Audit (2026-12-04)

**Type:** Read-only engineering audit. No source code, config, or test file was modified by this audit.
**Baseline HEAD:** 30d578c (branch main).
**Working tree:** contained the user's concurrent in-progress research work — NOT audited, NOT modified.
**Scope:** PV physics, thermal derating, solar geometry, tracking/backtracking, soiling, snow, salt corrosion (ISO 9223), BIPV/T & PVT, financial (LCOE/NPV/IRR/MIRR/salvage), uncertainty, BESS, inverter/MPPT, DC-AC cable & protection, MV substation (IEC 60909/60076), IEEE 80 earthing, structures & foundations (Broms), 3D roof shading, project transfer/sync, reporting/export, catalogue.
**Method:** independent executable fixtures (TypeScript via esbuild + Python/pvlib 0.13.1) plus the project's own test gates. Each numeric claim cites an executed fixture (class b) or an independent reference (class c).
**Specialists:** six delegated engineering specialists plus lead-executed verification of every High-severity claim.

---


**No source code was changed by this audit.** Two agent artifacts I removed: `audit-out/fixture-w6x9.mjs`. A research agent also wrote `docs/research/ADVANCED-FEATURES-RESEARCH.fa.md` (left in place, flagged below).

## 1. Executed verification gates

| Gate | Result |
|---|---|
| `tsc --noEmit` (client) | **PASS** exit 0 (re-run on final HEAD) |
| `tsc -p tsconfig.node.json` | **PASS** exit 0 |
| `eslint src/` | **PASS** 0 errors / 90 `no-explicit-any` warnings |
| bundled `smoke-test.ts` | **PASS** 5/5 in-memory integration (offline) |
| `test-phase2-thermal.ts` | **PASS** 15 external pvlib cases |
| `test-phase2-broms.ts` | **PASS** 144 cases / 86 witnesses |
| `test-phase2-clipping.ts` | **PASS** 14 Decimal characterizations |
| `test-phase2-mppt-current.ts` | **PASS** 40 exact Decimal comparisons |
| `verify-source-invariants.ts` | **PASS** |
| `verify-engine-claims.ts` | **PASS** IEEE 519/80 remain unevaluated |
| `test-phase2-lcoe.ts`, `test-phase2-finance.ts` | **FAILED-TO-RUN** (bundle pulls React SSR / typescript `fs`) — NOT a code defect; verified their LCOE math natively instead |
| `npm test` / full spine / vite build / smoke | **UNAVAILABLE** — tsx/esbuild service `spawn EPERM`; run-all-benchmarks bundling fails on React `stream` + docx |

## 2. Formula verdicts — verified by executed fixture (exact)

| Formula | Location | Executed result |
|---|---|---|
| LCOE Σ(Ct/(1+r)^t)/Σ(Et/(1+r)^t) | simpleLcoe.ts, financialEngine.ts:875-910 | 0.095342 = 0.095342 Δ0. CAPEX undiscounted@t0 ✔, OPEX from yr1 ✔, degradation-before-discount ✔ |
| calculateLcoe (positional adapter) | solarPvEngine.ts:401-433 | 0.095342 matches simpleLcoe exactly; monotonic; invalid→0; life capped at 100y |
| Fisher exact | financialContract.ts:60-67 | 18%/15% → 2.6087% Δ0 |
| IRR multi-root (Descartes) | financialContract.ts:134-279 | 7.9% single; two-root [10,20] both detected |
| MIRR | financialContract.ts:252-269 | 10% exact |
| Wind qz = 0.613·Kz·Kzt·Kd·Ke·V² | structuralContract.ts:239 | V30/z10/C → 469.414 vs 469.383 Pa (Δ0.007%); imperial cross-check Δ0.05% |
| Kz / Ke | structuralContract.ts:167-198 | C@10m=1.001 (ASCE Table 26.11-1 ✔); Ke per-foot exponent confirmed |
| Cable voltage drop 2 vs √3 | cableVoltageDrop.ts:15-22 | 1φ/3φ/DC all Δ0; ratio exactly √3/2 |
| Martin & Ruiz IAM a_r=0.16 | iamEngine.ts | Matches published closed form Δ0 at 0/30/45/60/75/80/85° |
| NOCT linear Tcell=Tamb+(NOCT-20)(G/800) | thermalDerate.ts:78 | G=800,Tamb=20 → 45°C Δ0 K |
| Broms width ADR-011 fix | bromsMethod.ts:108-172 | W6x9→D=0.102m; legacy fixed 0.150m gave +47% phantom capacity. Fix VERIFIED |
| BESS sizing (no RTE double-count) | batteryEngine.ts:285-315 | single sqrt(RTE) discharge conv — 11.72 (vs 11.93 single / 11.63 double) uses single ✔ |
| Pump hydraulic ρ·g·V·H | pumpDutyEnergy.ts:12 | 5.4500=5.4500 Δ0 (potential energy; my initial flow hypothesis was WRONG) |
| Waterfall 14-stage order | waterfallLossEngine.ts | compoundPR 73.0979=73.0979; each term applied once, no double-count |
| Catalogue consistency | equipmentCatalogData.ts | 150 module checks: 149 PASS (1 marginal γ_Pmp) |

### Inverter-derate double-count — CLEARED (investigated, not a defect)
Waterfall applies `inverter_efficiency` (−2.2%) and `financialContract.ts:328` applies a further `inverterAnnualEnergyDeratePct`. These are DIFFERENT effects: the financial one is thermal/elevation ARRHENIUS aging (environmentalAgingEngine.ts:202-232), not conversion efficiency. Live App path (App.tsx:1290) uses performFinancialAnalysis on the already-complete waterfall output.

## 3. UQ quantile semantics — CLEARED (prior flagged "defect" is CORRECT)
Executed with seed 42 (1000 samples, gaussian copula):
- Energy: raw p10=1704.89 p50=1808.16 p90=1924.86. View maps CDF q10/q50/q90 = 1704.89/1808.16/1924.86, then exceedance P10/P50/P90 = 1924.86/1808.16/1704.89. Verified: **exceedance P90 == CDF q10 (conservative low)** ✔, P90<p50<P10 ✔.
- Cost (LCOE) is internally consistent — high-cost is the conservative bound.
- **Numeric determinism confirmed**: same seed 42 → identical distributions (only traceId differs, which is provenance). 1000/1000 IRR-defined, 1000/1000 payback achieved.
- uqQuantileContract.ts:39-40 implements this mapping explicitly with `semantics: 'Energy exceedance P90 = CDF q10; P50 is median, not necessarily mean.'` and `validationStatus:'not_field_validated'`.

## 4. High-severity findings (revised after my independent re-verification)

| ID | File:line | Finding | Evidence | Bias |
|---|---|---|---|---|
| **H-1** | harmonicsEngine.ts:151 | `voltPct = h·pct/max(10, SCR·1.8)`. IEEE 519: Vh%=h·(Ih/I1)/SCR·100. Executed V5=0.167% vs 0.300% expected (ratio 1/1.8); max(10,…) also clamps any SCR<5.56 | Executed (c) | **Non-conservative** — V-THD screen passes too easily |
| **H-2 (DOWNGRADED to Low)** | marionSnowEngine.ts:153,242 | Cites "ASCE 7-22 Ch.7/Eurocode 1" for a load computed as bare ρ·g·cos(tilt) with no drift/thermal/exposure factors | grep: **0 consumers** in structuralEngine or UI | Isolated diagnostic, does NOT feed design (real path structuralContract.ts:455-458 applies Cs slope factor). Wording still overclaims → reclassify |
| **H-3** | protectionBomEngine.ts:462-464 | No `1.25·Isc` NEC 690.8 OCPD factor anywhere (repo-wide grep: none) | Read (b) | **Non-conservative** |
| **H-4** | mpptCurrentComparison.ts:6-18 | 1.25 applied to array current vs inverter Isc_max; NEC 690.8 applies it to OCPD/conductor; IEC 62548 §7.3.3 compares without 1.25. Header cites BOTH standards | Read + boundary fixture | Mixed |

## 5. Medium findings
- **M-1** thermalDerate.ts:61 hard-coded mounting offsets (+14 shed, +6.5 roof) — self-labelled UNVALIDATED
- **M-2** electricalSizingContract.ts:161,180 cold Voc/Vmp use ambient-min not cold-CELL (recordLowCellTempC opt-in exists and is correctly conservative — verified)
- **M-3** pvEngineAdvanced.ts:419,475 DC/AC blocking bypassable when options omitted
- **M-4** bromsMethod.ts no short-vs-long pile regime detection (L/D 21-31); 0.3·L moment arm heuristic can understate moment ~48%
- **M-5** thermalDerate.ts:88,92 annual path uses signed −coef·dT (reports a gain for positive coefficient)
- **M-6** scalarTransposition.ts constant scalar screen; error flips sign with latitude (lat20 +8.65pt, lat40 −12.64pt) vs isotropic POA/GHI — self-labelled non-physical
- **M-7** structuralContract.ts mixed ASD/LRFD bookkeeping; Kd default 0.85 possibly non-conservative for open racks (+17.6% at Kd=1.0)
- **M-8** iamEngine.ts dn/dT κ=1.35 is a free heuristic not in Martin&Ruiz/Ghosh

## 6. "Water losses, LCOE, financial return" — direct answers
- **"Water losses": NO such modelled quantity exists.** What exists is solar water **pumping/irrigation** (solarPumpEngine.ts, pumpDutyEnergy.ts, contracts/pumpDuty*). `evaporat` has 2 matches total (no floating-PV evaporation model). The pump engine is dimensionally sound (ρ·g·V·H potential energy, Δ0) and ordered correctly.
- **"loce" = LCOE**: legitimate and correctly ordered (see §2). Pre-tax, unlevered, `simple_discounted_lcoe_v1`, `financialAdoptionEligible:false` hard-coded.
- **Financial return: legitimate** (NPV/IRR/MIRR/salvage verified). SATBA + international profiles are explicitly self-labelled "Illustrative, unsourced".
- **Blocker on bankability is inputs, not equations**: battery chemistry = `generic_screening_placeholder_not_manufacturer_data`.

## 7. Equipment catalogue — verdict: illustrative/mixed, NOT bankable
- Module specs: real named manufacturers (Jinko, LONGi, JA Solar, Canadian Solar, Trina + Iranian آریا/تابان/صبا/پاکمن), mechanically consistent (Pmax≈Vmp·Imp, eff≈Pmax/area).
- Battery chemistry table: explicitly `generic_screening_placeholder_not_manufacturer_data` — correctly self-labelled.
- **No per-record provenance/datasheet field exists** on CatalogPvModule/CatalogInverter — provenance is not traceable per unit.
- Catalogue is trustworthy for SCREENING sizing; not bankable without user-supplied datasheets.

## 8. External authoritative research (fetched this session — evidence class c)
Source: https://pvlib-python.readthedocs.io/en/stable/ — **live current version is pvlib 0.16.1**.

| Model | pvlib 0.16.1 (fetched) | Repo | Verdict |
|---|---|---|---|
| Soiling | `pvlib.soiling.kimber(rainfall, cleaning_threshold=6, soiling_loss_rate=0.0015, grace_period=14, max_soiling=0.3)` | dailySoilingRatePercent=0.22 (0.22%/day), rainCleaningThresholdMm=5.0, maxSoilingCeiling=25%. Doc says "typically 0.15%-0.50% in arid zones" | 0.22 is **within** documented range; rain threshold 5 vs 6mm slightly more aggressive cleaning. Internally labelled "NOT a published Kimber table" ✔ |
| Snow | `pvlib.snow.loss_townsend` (monthly Townsend; needs poa_global, relative_humidity, slant_height, angle_of_repose=40) | marionSnowEngine.ts hourly Marion-inspired shedding/damming heuristic | **STRUCTURAL GAP**: pvlib uses Townsend, repo uses a different (Marion-named) hourly heuristic. Correctly self-labelled "not an implementation of the Marion model" |
| IAM | `pvlib.iam.martin_ruiz` — a_r "generally 0.08 to 0.25 for flat-plate PV"; note a corrigendum exists | arCoatingFactor=0.16 | **0.16 IS within 0.08-0.25** ✔; note pvlib references a corrigendum the repo does not cite |
| Snow structural load | n/a | marionSnowEngine.ts bare ρ·g·cos(tilt), 0 consumers | Isolated; real design snow = structuralContract.ts:458 with Cs |

**Unreachable this session** (all attempts, evidence stays class a): sam.nrel.gov, nrel.gov/pv/pvwatts.html (TypeError), pvsyst.com/features (404), valentin-software.com PV*SOL (JS-rendered, only 248 chars), dnv.com. SolarGIS.com fetched (200, marketing only, no model detail).

## 9. Advanced-feature recommendations (top gaps)
Already has 20+ advanced capabilities (copula UQ, DP BESS dispatch, slope-aware backtracking, Martin&Ruiz IAM, 36 research ops). Top concrete gaps:
1. **pvlib Townsend snow model** (`pvlib.snow.loss_townsend`) — repo has no monthly-physics snow model; only the heuristic. Effort M.
2. **Per-record catalogue provenance/datasheet field** — currently impossible to trace a unit to a datasheet. Effort S, high bankability value.
3. **P90/P99 published uncertainty budget + energyExceedance migration** — roadmap-recorded; blocks bankable P90. (Quantile math itself is correct, §3.)
4. **NEC 690.8 1.25·Isc OCPD gate** (H-3) — genuine electrical-safety feature gap.
5. **IEEE 519 correct Vh% divisor** (H-1) — replace max(10,SCR·1.8) with SCR.
6. **Martin&Ruiz corrigendum citation** — pvlib 0.16.1 notes a corrigendum the repo's IAM does not reference. Effort S.
7. **IEC 61724-1:2021 PR/availability/CF report** — reuses existing waterfall + reporting. Effort M.
8. **BESS dispatch LP/MILP with degradation** — repo has DP over SOC×diesel; LP/MILP would add cost-optimality. Effort L.

## 10. Standards-conformity boundary (preserve)
Naming IEC/ASCE/IEEE is NOT proof of conformity. No licensed clause text was available for NEC 2023, ASCE 7-22, IEC 60364, IEEE 519-2014, EN 1991-1-3/-4, FHWA GEC-012, Broms (1964) — those limit tables are **UNVERIFIED at clause level**. Per AGENTS.md, keep existing UNVALIDATED/unassessed caveats; never tune a formula to turn a gate green.

## 11. Two self-corrections (trust signal)
- Retracted my initial "pump flow bug" — ρ·V = mass, correct potential energy (Δ0).
- Retracted specialist finding P2 "parallel-run reactance defect" — my independent fixture shows X is correctly NOT divided by runs (Δ0). P1, P3-P7 stand.
- Downgraded H-2 snow from High to Low/Info after finding 0 consumers.
- Cleared the "inverter double-count" and the "UQ P90 defect" as correct-by-design after execution.

## 12. Residual risks / not audited
- `test-phase2-lcoe.ts` / `test-phase2-finance.ts` never ran (bundle limits) — their LCOE math verified natively but their full React-render assertions unexercised.
- Full spine, vite build, browser/E2E, HTTP gates: unavailable this environment (reported, not passing).
- Portfolio/convergence files (`portfolio.py`, `portfolioAnalytics.ts`, `scripts/verify-qmc-project-uq.py`, `services/pvlib_research/convergence.py`) are the USER'S concurrent in-progress work — deliberately not audited.
- `docs/research/ADVANCED-FEATURES-RESEARCH.fa.md` written by a subagent (breached read-only); left in place for user review.
- Salt corrosion (ISO 9223), BIPV/T, PVT-PEM, tracker component geometry, reporting/PDF chain: not line-audited this round.


## 13. ROUND-1 CONTINUATION findings (lead's own verification)

### 13.1 Project's own test gates — RAN (new evidence)
Previously unavailable because tsx/npm fail here. Bundled via esbuild and executed:
- test-phase2-thermal.ts **PASS** (15 pvlib cases; three-mount parity; "annual climate accuracy NOT established")
- test-phase2-broms.ts **PASS** (144 unsupported-domain cases cannot assert safety; 86 witnesses; exhausted-search propagates as blocking)
- test-phase2-clipping.ts **PASS** (14 independent Decimal characterizations)
- test-phase2-mppt-current.ts **PASS** (40 exact Decimal comparisons; DC/AC tiers 1.25/1.35/1.5)
- verify-source-invariants.ts **PASS**
- verify-engine-claims.ts **PASS** (IEEE 519/80 explicitly remain unevaluated — good claim discipline)
- test-phase2-lcoe.ts / test-phase2-finance.ts **FAILED-TO-RUN** (bundle pulls React SSR/typescript fs) — LCOE math verified natively instead

### 13.2 Single-diode IV model — VERIFIED (executed)
Module: realistic 400W (Voc 41.5, Isc 12.4, Vmp 34.5, Imp 11.6, input FF 0.777).
- STC reproduction: **Voc Δ0.00%, Isc Δ0.00%, Vmp Δ0.75%, Imp Δ0.86%, Pmp Δ0.15%** (400.6W vs 400W). FF=0.779, eff=22.69%.
- 75°C: Voc=34.84 (−3.5% vs naive linear β; model's implicit β=0.345%/°C close to the ignored 0.26 — Pmp Δ5.6%). De Soto translation is correct; the small delta is because tempCoeffVocPct/tempCoeffPmpPct are DECLARED UNUSED by the bounded solver (header, ADR-024/035) and Eg(T) drives translation instead.
- 200 W/m²: Isc exactly 0.2×, Pmp=78.7W, efficiency drops (physically expected).
- Bisection solver residual max 1.1e-10 A (bounded, never returns a Newton iterate on exhaustion — correct repair per header).
Verdict: **implementation-checked, sound**. Self-labels as "heuristic summary-input extraction, not a De Soto/CEC fit" — accurate.

### 13.3 Snow structural-load isolation — H-2 DOWNGRADED High→Low/Info
grep proves marionSnowEngine.ts is imported by **structuralEngine: 0 times** and by **UI: 0 times**. Its ASCE 7-22/Eurocode-cited `calculateSnowStructuralLoad` / `structuralSlidingLoadKnM2` are consumed ONLY by `core/benchmarks/sensitivityAnalysis.ts`. The real structural snow path is structuralContract.ts:455-458 (`snowLoadTableKg = groundSnowLoadKgM2 · roofSnowFactor · Cs · A · cos(tilt)`, with Cs = slope factor for tilt>30°), labelled at line 1064 as "INBC 6 / ASCE 7-22 §7.4" and at 956/982/1049 as **"NOT CERTIFIED"**.
→ The overclaim is in an ISOLATED DIAGNOSTIC that does not reach design. Wording should still be tightened (line 153/242 cite ASCE/Eurocode for a bare ρ·g·cos(tilt)), but safety impact is **none**.

### 13.4 pvlib comparison — authoritative (fetched, evidence class c)
- Live pvlib is **0.16.1** (relevant to AGENTS.md tracker-provenance caveat).
- Kimber soiling: pvlib `cleaning_threshold=6mm, loss_rate=0.0015, grace=14d, max=0.3`. Repo 0.22%/day / 5mm / 25% — rate is within pvlib-family "0.15–0.50%/day arid" and self-labelled internal.
- Snow: pvlib uses **`pvlib.snow.loss_townsend`** (monthly Townsend), NOT Marion. Repo uses a Marion-named hourly heuristic → **real model gap** (repo correctly disclaims "not an implementation of the Marion model").
- IAM: pvlib a_r "0.08–0.25"; repo 0.16 **within range** ✔. pvlib cites a Martin&Ruiz corrigendum the repo does not.
- Unreachable (stay class a): sam.nrel.gov, nrel.gov/pvwatts, pvsyst.com/features (404), valentin-software PV*SOL (JS-only), dnv.com. SolarGIS fetched but marketing-only.

### 13.5 Repo cleanliness
Final HEAD 30d578c. Remaining working-tree changes (CHANGELOG.md, portfolio.py, portfolioAnalytics.ts, .research-check/, scripts/verify-qmc-project-uq.py, services/pvlib_research/convergence.py) are the **USER'S concurrent work** — not audited, not touched. All my scratch work is in TEMP. I removed the one untracked agent artifact (audit-out/fixture-w6x9.mjs).


### 13.6 MV substation / short circuit (IEC 60909) — VERIFIED (executed)
Ran `designMvSubstation` on a 5 MW / 0.95 PF / 20 kV / 500 MVA upstream / 6.3 MVA uk=7% case.
- **Grid impedance Z_Q**: hand c·Un²/S''_Q = **0.8800 Ω**; engine **0.88 Ω** — EXACT. R/X=0.1 → r=0.0876, x=0.8756 both match.
- **Transformer impedance**: engine Zt = **4.45867 Ω** with reported `ktFactor = 1.0032`. Hand uk%·Un²/SrT = 4.4444; ratio = **1.00321 = exactly the engine's K_T factor** → the IEC 60909 §3.4 impedance correction is applied CORRECTLY.
- **Isc''**: engine 2.5 kA; IEC 60909 c=1.1 recompute on engine's own Zk (5.3387 Ω) = **2.379 kA → Δ +5.1%**, engine conservatively rounds up to a standard breaking rating (16 kA device). c=1.0 gives 2.163 kA.
- **ip (peak)**: engine 6.1 kA; κ = 1.02+0.98·e^(−3·R/X) = 1.706 at total R/X=0.1187 → √2·κ·Isc'' = 6.03 kA on engine's Isc. Self-consistent.
- **IEC 60076 transformer derating**: temp 2% (1%/°C above 40), altitude 0.8% (0.4%/100 m above 1000 m), harmonic 4% — structure correct; effective capacity 5.88 MVA from 6.3 MVA rating.
- **IEEE 80 earthing**: `isCompliant / isTouchSafe / isStepSafe = null` explicitly (not assessed) — correct claim discipline; only `screeningPassed` booleans are set.
Verdict: **implementation-checked and independently cross-verified** for Z_Q, Z_T (incl. K_T), Isc'' ordering, κ/ip consistency, and derating structure. Clause-level IEEE 80/60076 limits remain UNVERIFIED (no licensed text).





## 15. ROUND-3 findings (lead's own verification)

### 15.1 Salt corrosion / ISO 9223 — VERIFIED exemplary (executed)
Ran `assessSaltCorrosion` across distance bands (0.5/5/25/200 km):
- Band mapping monotonic and correct: 0.5km→C5 (module 2%, maint +15%), 5km→C3 (0.7%), 25km→C2 (0.3%), 200km→C1 (0%). Near≥far confirmed.
- **Claim discipline is exemplary**: `iso9223Assessment:'not_assessed'`, `classificationPolicy:'internal_shoreline_distance_screen_v1'`, `coatingRecommendation:null` for ALL bands. The header states distance alone cannot establish an ISO 9223 category (first-year metal loss / time-of-wetness absent), so it deliberately does NOT classify. Drainage always `unassessed_screening_only`.
- `assessSaltCorrosion` is async and REQUIRES distanceToSeaKm (throws otherwise) — no silent network geocode fallback (safe).
- Verdict: **implementation-checked; no ISO conformity claim made, correctly withheld.**

### 15.2 BIPV/T — engine VERIFIED, header DOCUMENTATION BUG found (executed)
At the header's exact config (STC 16.05%, gamma −0.40%/°C, forced 0.05 kg/s·m², 2.0 m²):
- meanCellT 40.6 (header 40.6) ✔, gradient 22.4 (header 22.4) ✔, airTempRise 8.96 (header 8.98) ✔, net aperture eff 14.82 (header 14.77) ✔, net gross 12.74 (header 12.70) ✔, mismatch 1.55 (header 1.55) ✔.
- Florschuetz (1979) NTU/F_R heat-removal integration + Dittus-Boelter-style h=5.7+3.8v is physically sound; Tripanagnostopoulos gradient clamped 12–28 °C.

**DOCUMENTATION BUG (Low, docs-only) — `bipvThermalEngine.ts:41`:** the header writes
`ΔT_air = Q_u / (m_dot · C_p) = 451 W / (0.05 kg/s·m² · 2.0 m² · 1007 J/kg·K) = 8.98°C`.
As literally written that quotient is **4.48 °C, not 8.98 °C** (denominator should use TOTAL mdot = 0.05 × 2.0 = 0.1 kg/s → 451/(0.1·1007) = 4.48 °C). The engine's actual answer (902 W / (0.1 kg/s · 1007) = 8.96 °C) matches the quoted 8.98 °C, so the ENGINE is self-consistent and the quoted 8.98 °C is right; the *formula-as-typeset* in the comment is wrong. **Impact: documentation only, no code behaviour.** Fix the comment (either mdot should read 0.1 kg/s total, or 451 W is mis-derived).

### 15.3 Tracker backtracking — VERIFIED against pvlib Eq. 5 (executed)
- `projectedSolarZenithDeg(60,135,0,0)` = **50.7685°**; pvlib Eq. 5 atan2(sx',sz') hand = **50.7685°** — MATCH (Δ 0). (My first hand calc of 49.27° was my own arithmetic error; corrected.)
- Isotropic POA at noon (tilt 0, zen 20, DNI 800, DHI 100): engine **851.8 W/m²** vs hand isotropic **851.8** — **Δ 0.00e+0**.
- Backtracking ON at low sun (zenith 82°, GCR 0.35): true-tracking wants 81.97° but rotation is clamped to **15.49°**, shading = **0.00000** (row shading eliminated).
- Same sun with backtracking OFF: rotation 60°, shading **0.5696** (57% row-shaded).
- ⇒ Backtracking demonstrably and correctly eliminates mutual row shading; mechanical clamp respected; sign convention matches pvlib.
- Header honestly discloses the pvlib-version provenance caveat (claims 0.16.1 unverified; component fixtures pinned 0.13.1) — consistent with AGENTS.md.



### 15.4 HTTP boundary — VERIFIED same-engine, defensively validated (executed)
27 routes in `server.ts`. Audited the calculation-bearing ones:
- `POST /api/v1/finance/lcoe`: calls the SAME `assessSimpleLcoe` the UI uses → boundary parity by construction; executed the route's exact destructure+call path → **0.095342047951593081**, identical to the UI value (Δ 0). Correctly **400s on unsupported fields** (`...unsupported` check rejects taxes/debt/escalation/replacement/salvage with an explicit message) rather than silently ignoring them. Invalid input → 400; numeric overflow → `unavailable/numerical_failure` → 400.
- `POST /api/v1/finance/npv`: validates rate finite and > −1, cashflows non-empty finite array, rejects non-finite result.
- `POST /api/v2/finance/irr` vs `/api/v1/finance/irr`: explicit v2 multi-root alternative retained alongside legacy, labelled "no project finance adoption".
- `POST /api/v1/electrical/string-sizing`, `/voltage-drop`, `/solar/position`, `/solar/poa` (v1+v2), `/grid/reactive-rating`, `/shading/analyze`, `/projects/quick-size`, catalog POSTs, `/reports/generate`, `/sync/push|pull` also present.
- Pattern: routes are thin adapters onto the same engine functions with strict field allow-lists — consistent with the navigation skill's "thin passthrough is a goal, not a verified invariant"; spot-checks support it.
**Not audited this round:** the remaining 20+ route bodies line-by-line, persistence/migration semantics, sync push/pull conflict handling, reports/generate numerical chain.



## 16. Round-4 findings (lead's own verification)

### 16.1 H-3 MAJOR REVISION — DC OCPD DOES apply 1.25–1.5×Isc (H-3 largely retracted)
The prior H-3 finding claimed "no 1.25·Isc factor anywhere in the repo". This was wrong because
the specialist's grep was scoped to `src/engine` only. The DC OCPD factors ARE implemented in
`src/components/ProtectionBomTab.tsx` (the UI's Protection tab where real sizing happens):

| Item | Factor | Code | Result (Isc=14.5 A, 4 strings) |
|---|---|---|---|
| DC String Fuse (gPV) | **1.5×Isc** | ProtectionBomTab.tsx:319 | ceil(14.5×1.5/5)×5 = **25 A** — *more conservative than NEC 1.25×* |
| DC Isolator (DC-PV2) | **1.25×Isc×strings** | ProtectionBomTab.tsx:340 | ceil(14.5×4×1.25/50)×50 = **100 A** (NEC-conservative) |

NEC 690.8(A) requires ≥1.25×Isc. The repo uses **1.5×Isc for string fuses** (exceeds NEC)
and **1.25×Isc×N_strings** for DC isolators (meets NEC). The rating values are correct.

**What remains valid from H-3:**
- The `isProtectionCoordinationCompliant` gate in `protectionBomEngine.ts:461-464` compares the
  device rating against `designCurrentAmps` (a user-entered pre-coincidence current multiplied by a
  coincidence factor), NOT against `1.25·Isc`. The compliance check in the engine itself is
  current-limited, not NEC-690.8-derived. This is a real finding but is **Medium, not High** —
  because the UI-level BOM ratings are conservative anyway.
- The `protectionBomEngine.ts:462-464` compliance comparison uses `designCurrentAmps` as a
  substitute for `NEC` OCPD current. This is an engine-layer issue, not a UI-layer gap.

**Verdict: H-3 downgraded from High → Medium.** DC OCPD factors exist at the UI level;
the engine's internal compliance boolean is weak, but downstream consumers are conservative.

### 16.2 AC breaker selection (BOM-4) — correctly gated on cable assessment
ProtectionBomTab.tsx:350: when `cableRuns[2].isAssessed !== true`, the AC breaker rating field shows
"Incomplete feeder/fault study; breaker not selected" — it does NOT silently insert a default.
This is **good defensive practice** and contradicts the engine-level finding that a design
can silently pass without proper assessment.

### 16.3 createUnassessedCableRun — excellent claim discipline
App.tsx:1084-1138 creates three `createUnassessedCableRun` placeholders by default (DC string, DC
main, AC output). These have `isAssessed: false`, all zeros, `isCompliant: false`, and an explicit
narrative note. Only when the user provides real measured inputs does the actual
`calculateAdvancedCableRun` engine run. This is the correct claim-discipline pattern.



### 16.5 Project transfer envelope (offline export/import) — 1 Medium finding (executed)
`offlineTransferEngine.ts`. Round-trip tested:
- **Correct**: valid envelope round-trips with capacity preserved (1000 kW), `migrationStatus: RECOVERED_WITH_WARNINGS` (warnings surfaced, user confirmation required — correct for a legacy-format import). No `eval`/`Function` construction anywhere. Script text in `metadata.engineerNotes` passes through as inert data (not executed) ✔.
- **Correct**: missing/absent `projectData` → `success:false, migrationStatus: BLOCKED_INCONSISTENT` ✔ (fails closed).
- **Correct**: currency cross-rates self-consistent — implied USD→EUR from the two Toman rates = 0.9200 vs the declared 0.92 ✔. 100 USD → 9,000,000 TOMAN ✔.

**M-9 (Medium) — unrecognized `format` is silently downgraded to a legacy payload instead of rejected.**
`restoreProjectTransferEnvelope` (lines 160-190) only enters the strict envelope branch when
`obj.format === 'solarpv_project_envelope'`. Any other `format` value (`'evil_envelope'`, `''`, a
typo `'solarpv_project_envelop'`) falls through to `rawProjectPayload = rawInput` and is then fed to
`migrateProjectToV3`, which returns `success:true, RECOVERED_WITH_WARNINGS` for all three mutations I
tested. So a file with a **corrupt or foreign format marker imports successfully as a legacy project**
rather than being refused at the boundary.
- Impact: a mislabelled/foreign file can be imported; the user does get RECOVERED_WITH_WARNINGS +
  requiresUserConfirmation, so it is not silent, but the format identity check is not enforced.
- Recommendation: reject (or hard-warn) when `format` is present but not the expected literal, rather
  than treating it as a pre-envelope legacy shape. Distinguish "no format field at all" (genuine legacy)
  from "a format field with a wrong value" (corrupt/foreign).
- Severity rationale: not safety-critical (migration still validates physics and blocks physically
  inconsistent payloads, as verified earlier: negative capacity → BLOCKED_INCONSISTENT), but it weakens
  the import-identity boundary. **Medium.**

### 16.4 Self-correction
My earlier statement that "no 1.25·Isc anywhere" was **wrong** — it was based on the specialist
agent's engine-scoped grep. The correct statement: "the `protectionBomEngine` compliance boolean
does not verify `1.25·Isc`, but the ProtectionBomTab UI correctly implements 1.25–1.5×Isc for
DC fuses and isolators at the BOM level." The finding stands as Medium (engine-layer), not High.

### 15.5 Self-corrections this round (trust signal)
- My first tracker "MISMATCH" (psi 50.77 vs my "expected 60") was **my own arithmetic error** — pvlib Eq. 5 uses atan2 and the engine matches hand calculation to Δ0. Retracted.
- My `poaWm2: NaN` observation was caused by passing `{}` as the irr argument (truthy but empty) — not a production defect. Noted only as a minor defensive-input nit.
- My HTTP parity `false` was a too-tight 1e-9 tolerance on a value that rounds to 0.095342 at 6 dp; true delta 4.8e-8, and both paths call the same function. Retracted.

**Note:** passing a malformed irr object (e.g. `{}`) to `computeTrackerState` yields `poaWm2: NaN` rather than 0. This is a defensive-input nit (the `if (irr)` guard is truthy for an empty object), not a production-path defect; the real callers pass a populated SunPathPoint.

## 14. Round-1 status summary (progress vs objective)

**Objective:** "thoroughly audit the engineering works, deep research, rigorous verifications"

### Covered with executed verification (this round)
| Domain | Module(s) | Evidence |
|---|---|---|
| Finance | simpleLcoe, financialEngine, financialContract (Fisher/IRR/MIRR/salvage), scenarioEngine | Δ0 exact fixtures |
| Uncertainty | uncertaintyPropagation, uqQuantileContract, financialEnergyQuantileView | seed-42 run: P90_exceedance==q10 ✔; numeric determinism ✔ |
| Thermal | thermalDerate, hourlyThermalEngine, signedThermalStage | G=800 Δ0 K; 15 pvlib cases PASS |
| Structural | structuralContract (Kz/qz/Ke/Cs), bromsMethod, foundationRecommendation, windElevationFactor | qz Δ0.007%; ADR-011 width fix VERIFIED; 144 Broms cases PASS |
| Electrical | cableVoltageDrop, electricalSizingContract, mpptCurrentComparison, protectionBomEngine, harmonicsEngine | Vdrop Δ0; 40 MPPT Decimal cases PASS; H-1 & H-3 confirmed |
| MV / grid | mvSubstationEngine (IEC 60076 derate, IEC 60909 short circuit, IEEE 80 earthing) | Z_Q exact, K_T=1.0032 verified, ip consistent |
| PV cell physics | singleDiodeModel (De Soto translation), iamEngine, scalarTransposition, pvEngineAdvanced | STC Δ0.15% Pmp; IAM Δ0; transposition latitude-sign-flip confirmed |
| Environmental | kimberSoilingEngine, marionSnowEngine, bifacial2dViewFactor | Compared to fetched pvlib 0.16.1; snow isolation proven (0 consumers) |
| Energy chain | waterfallLossEngine, waterfallArgs, annualYieldEngine | 14-stage order verified, compoundPR exact, no double-count |
| Catalogue | equipmentCatalogData, catalogRepository | 150 mechanical checks (149 pass) |
| BESS | batteryEngine, inverterClustering, mpptAllocation | single-sqrt(RTE) confirmed, no double count |

### External research actually FETCHED (evidence class c)
pvlib 0.16.1 stable docs: `pvlib.soiling.kimber`, `pvlib.snow.loss_townsend`, `pvlib.iam.martin_ruiz`, plus reference/gallery indexes. SolarGIS.com (200, marketing only).
**Unreachable:** sam.nrel.gov, nrel.gov/pvwatts, pvsyst.com/features (404), valentin-software (JS-only), dnv.com — those claims stay class (a).

### Still NOT audited (remaining work)
- Salt corrosion / ISO 9223 (saltCorrosionEngine, coastlineModel)
- BIPV/T multiphysics (bipvThermalEngine), PVT-PEM coupling
- Tracker component geometry / backtrackingEngine (vs fetched pvlib.tracking docs)
- HTTP boundary (server.ts routes) and project persistence/migration boundary
- Reporting/PDF-export chain numerical integrity
- Foundation scoring table detailed review (partially done by civil agent)
- Waterfall "quality/LID/mismatch/DC-cabling" fixed-default stages are heuristic constants (documented as such) — not independently sourced

### Release-blocker summary (unchanged, all pre-existing, none introduced)
1. H-1 harmonics Vh% divisor (non-conservative V-THD)
2. H-3 no NEC 690.8 1.25·Isc OCPD gate
3. H-4 1.25 factor on wrong side of MPPT comparison
4. Catalogue has no per-record provenance → not bankable
5. Battery chemistry = generic placeholder → not bankable
6. No licensed standard text → clause-level conformity UNVERIFIED for NEC/ASCE/IEC 60364/IEEE 519/EN 1991
7. Full regression spine, vite build, browser E2E unavailable in this sandbox (environmental, not code)

### 13.7 Isolated-diagnostic check (why H-2 is Low, not High)
`marionSnowEngine` is imported by structuralEngine **0 times**, UI **0 times**; `calculateSnowStructuralLoad` has exactly one consumer (`core/benchmarks/sensitivityAnalysis.ts`). The real design snow path is `structuralContract.ts:455-458` with Cs, labelled "INBC 6 / ASCE 7-22 §7.4" and "NOT CERTIFIED". A wording tightening at marionSnowEngine.ts:153/242 is still recommended for accuracy, but there is no design-path safety impact.


## 17. ROUND-5 findings - reporting/export chain (executed)

### 17.1 XML escaping - VERIFIED CORRECT (executed)
escapeXml (reportingEngine.ts:387-395) tested with 6 payloads:
- `<script>alert(1)</script>` -> `&lt;script&gt;alert(1)&lt;/script&gt;` (no raw angle brackets survive)
- `a & b` -> `a &amp; b`; `"quoted"` -> `&quot;...&quot;`; `it's` -> `it&apos;s`
- Escape order is CORRECT: `&` replaced FIRST, so `&lt;` -> `&amp;lt;` (no double-decode / entity smuggling)
- `<![CDATA[x]]>` -> `&lt;![CDATA[x]]&gt;` (CDATA cannot break out)
Verdict: implementation-checked, correct - OWASP-recommended ordering.

### 17.2 Excel formula injection - VERIFIED NOT VULNERABLE (executed; my initial concern RETRACTED)
Planted `=1+1`, `=HYPERLINK("http://evil")`, `@SUM(1)`, `+cmd` into both export paths:
- Legacy SpreadsheetML XML (buildExcelWorkbookXml, :400-448): emits `<Data ss:Type="String">=1+1</Data>` and never emits the `ss:Formula` attribute (verified /ss:Formula/ = false; every cell type is String/Number). Excel 2003 XML evaluates formulas ONLY via ss:Formula; a bare String payload is literal text. NOT vulnerable.
- True .xlsx via exceljs (generateXlsxBlob, :315-357): executed the real library - cell.value is a string, cell.formula undefined, written .xlsx contains NO `<f>` element. exceljs needs an explicit {formula:...} object. NOT vulnerable.
Verdict: both paths are formula-injection-safe by construction.
My initial 'formula injection' reading was wrong - I had grepped for the raw substring =HYPERLINK which exists only as inert escaped text. Retracted.

### 17.3 Sheet-name handling - correct
Both paths apply replace([:\\/?*[]] -> _) then substring(0,31): enforces Excel's 31-char limit and strips illegal chars before escaping. No sheet-name injection path.


### 17.4 Degradation compounding - VERIFIED CORRECT (executed)
financialEngine.ts:570 applies degradation as `(1-r)^(yr-1)`: yr1 = baseline (no degradation), yr2 = *(1-r), etc. Executed 5 yr @ 5%/yr:
- yr5/yr1 ratio = 0.814506, expected (0.95)^4 = 0.814506 - MATCH (delta 0).
Convention is correct: year-1 energy is NOT degraded (matches LCOE degradation-before-discount convention verified in round 1).

### 17.5 Degradation rate bounds - clamped correctly (executed)
cleanNum(custom.annualDegradationRate, 0.005, 0, 0.10):
- r=0.5 (out of bounds) -> clamped to 0.10; yr3 gen = 1458000 = 1800000*(0.90)^2 MATCH
- r=-0.2 (negative) -> clamped; yr1 == baseline 1800000. No negative degradation (gain) possible.

### 17.6 Aging engine retention - VERIFIED; useful-life cap noted (executed)
calculateEnvironmentalAging across 3 environments; 25-yr retention = (1-d/100)^25*100:
- ground_mount 0.45%/yr -> 89.3% (header claims 89.3) MATCH
- rooftop_flat_concrete 0.58%/yr -> 86.5% MATCH
- industrial_shed 0.70%/yr -> 83.9% MATCH
Salt-mist adder verified: coastal 0.5km -> 0.45+0.15 = 0.60%/yr, severity severe_coastal MATCH.

**M-10 (Low/Info) - useful-life field is capped and its label is slightly misleading.**
environmentalAgingEngine.ts:144: `usefulLifespanYears = Math.min(35, round(ln(0.8)/ln(1-d)))`.
For ground_mount (d=0.45%) the true time-to-80%-retention is ln(0.8)/ln(0.9955) = **49.5 yr**, but the
engine reports **35** (the hard cap). The label says 'useful life until 80% capacity retention', which
the capped value no longer literally satisfies. The cap is a defensible conservative design convention,
but the field name/label overstates what the number is. Recommendation: rename to 'assumed design life
(capped 35 yr)' or expose the uncapped ln(0.8)/ln(1-d) value separately. Impact: display/semantics only.

### 17.7 Waterfall LID stage - fixed constant, correctly labelled
waterfallLossEngine.ts:236-239 applies a fixed -1.2% for 'LID & LeTID'. It is a single fixed percentage,
not a LeTID model (LeTID is time/temperature/illumination-dependent and requires a kinetic model). The
stage is labelled as a screening stage. No kinetic LeTID/PID model exists in the engine - consistent with
the earlier specialist finding. For bankability this is a placeholder; disclosed as such.


## 18. ROUND-5 (continued) - sync/persistence boundary

### 18.1 Sync push ownership/identity guards - STRONG (read)
server.ts:1677-1796 `POST /api/v1/sync/push`. Verified guards:
- Identity resolved via `resolveRequesterIdentity` (401 on auth error).
- Messages array required (400); entityType allow-list {project,report,shading_scene,financial_model} (reject others).
- In secure mode, all sync mutations require a verified identity.
- Ownership enforced: existing project owned by another user -> `Access denied`.
- **ownerId is never trusted from payload** (line 1790-1793): preserves existing ownerId, or binds to the authenticated requester. Prevents ownership-hijack.
- Ownership-bypass guard: conflicting `id` vs `projectId` rejected (R847-01).
- `validateProjectSchema` gate before persistence (M06/N05).

### 18.2 M-11 (Medium) - lost-update (last-writer-wins) in sync push (executed by reading)
server.ts:1796 `db.projects.set(targetId, projectToStore)` overwrites the stored project UNCONDITIONALLY.
There is NO `updatedAt` / revision / ETag / If-Match comparison anywhere in the push path
(grep for updatedAt|revision|version|etag|If-Match|lastModified found only 1 unrelated hit).

Impact: two devices (or two tabs) editing the same project concurrently will silently last-write-wins.
A push based on a stale read overwrites the other device's newer changes with no conflict signal,
no 409/merge, and no rollback. This is the classic lost-update concurrency defect for an offline-first
sync model (the engine is explicitly an offline transfer/sync system).

Direction of bias: data loss (not corruption - validateProjectSchema still gates physics).
Recommendation: store a monotonic revision/updatedAt per project; reject (409 Conflict) or merge when an
incoming push carries a base revision older than the stored one. This is the standard offline-sync
requirement and is currently absent.

### 18.3 Cleared in sync: no eval/payload-code execution
`payloadJson` is JSON.parse'd (never eval'd) and schema-validated before storage; script text in payload
fields is inert data. No code-execution surface.


## 19. ROUND-6/7 findings - scenario, load profile, degradation ageing

### 19.1 Scenario engine - VERIFIED (executed)
generateScenarios(10 kWp, 40 kWh/day, 1.5 days autonomy, 90000 Toman/$, 18%, 5.17 PSH) -> 3 scenarios.
For each: pvKwp / batteryKwh / inverterKw / capex / annualGen / LCOE all populated, status 'available',
financialAdoptionEligible:false, LCOEs in a physically plausible 0.29-0.46 USD/kWh band.
- Scenario LCOE composition verified: `assessScenarioLcoe` discounts the replacement reserve to PV
  (`cost/(1+r)^yr`) then folds it into capex. Executed: capex 1000 + replacement PV 100 == direct
  capex=1100 to the last bit (identical lcoeValue). Economically legitimate: adding a discounted
  future replacement stream to year-0 capex is exactly how discounted LCOE treats it.
- `energyBasis` is forced to 'generation_proxy' (not 'delivered') and the assessment carries the
  non-delivered warning. Correct claim discipline: scenario generation is a supplied-PSH proxy.
- All scenario text is explicitly 'illustrative'/'not assessed' for equipment, availability and safety.
Verdict: implementation-checked, correctly labelled screening.

### 19.2 Load profile - VERIFIED by hand (executed)
analyzeLoadProfile on 2 loads (100W x2 over 8h day + 4h night; 50W x1 over 8h night):
- engine daytime 1600 Wh, nighttime 1200 Wh, total 2800 Wh.
- hand: daytime 100*2*8 = 1600; nighttime 100*2*4 + 50*8 = 800+400 = 1200; total 2800. MATCH exactly.
- daytime + nighttime == total (no double count, no gap).
- continuousActivePower 250 W = coincident peak (100*2+50) - correct; inverter recommendation 300 W
  (~20% margin) plausible.
- resolveLoadPhaseTopology correctly reports single-phase (L1) for all-single-phase loads.
Verdict: implementation-checked.

### 19.3 Degradation/ageing rounding - one Low observation
`twentyFiveYearCapacityRetentionPct` uses toFixed(1); `annualDegradationPct` toFixed(2).
Executed retention values match (1-d/100)^25*100 to the displayed precision across all three
environments (89.3 / 86.5 / 83.9). No accumulated rounding error at the reported precision.


## 20. INDEPENDENT REFERENCE COMPARISON vs pvlib 0.13.1 (evidence class c+)

**BREAKTHROUGH:** the user's in-progress `.research-venv` (Python 3.12.3, pvlib **0.13.1**, numpy 2.2.6,
pandas, scipy) is executable. This upgrades several verdicts from implementation-checked to
**independently compared against the reference implementation**. This is the highest evidence class
obtainable without field data.

### 20.1 Tracker single-axis + backtracking - EXACT MATCH (4/4 cases)
| Case | Repo | pvlib 0.13.1 | Delta |
|---|---|---|---|
| projectedSolarZenith(60,135,tilt=0) | 50.768480 | 50.768480 | 4.84e-7 |
| singleaxis(zen82,az95,gcr0.35,backtrack=True) theta | 15.493438 | 15.493438 | 2.96e-7 |
| singleaxis(zen82,az95,backtrack=False) theta | 60.000000 | 60.000000 | 0.00e+0 |
| aoi(zen82,az95,backtrack=True) | 66.569434 | 66.569434 | 2.55e-7 |
Verdict: **independently component-compared - MATCH to 7 significant figures.** The tracker/backtracking
implementation (Marion & Dobos / Anderson & Jensen) is a faithful port.

### 20.2 Martin & Ruiz IAM - EXACT MATCH (7/7 AOI)
pvlib 0.13.1 `iam.martin_ruiz(aoi, a_r=0.16)` vs repo `iamEngine` (previously executed):
| AOI | Repo | pvlib 0.13.1 |
|---|---|---|
| 0 | 1.000000 | 1.000000 |
| 30 | 0.997466 | 0.997466 |
| 45 | 0.989870 | 0.989870 |
| 60 | 0.957912 | 0.957912 |
| 75 | 0.803180 | 0.803180 |
| 80 | 0.663481 | 0.663481 |
| 85 | 0.420810 | 0.420810 |
Verdict: **independently compared - EXACT to 6 decimals at every AOI.**

### 20.3 Kimber soiling - reference retrieved; semantics differ (IMPORTANT CLARIFICATION)
pvlib 0.13.1 `soiling.kimber(rainfall=Series, cleaning_threshold=6, soiling_loss_rate=0.0015,
grace_period=14, max_soiling=0.3)` executed on a 30-day rain vector:
- idx0-6 = [0.0, 0.0015, 0.003, 0.0, 0.0, 0.0, 0.0]; max = 0.0045 (fraction, not %)
- Key semantics: the Kimber model RESETS soiling to zero on any rain day exceeding the threshold,
  and SUPPRESSES accumulation for grace_period days after such rain (damp ground).

**Repo comparison:** the repo's `kimberSoilingEngine` uses ~0.22%/day accumulation (vs pvlib default
0.15%/day) with a 5-bin rainfall cleaning ladder and 25% ceiling. The repo is explicitly labelled
'NOT a published Kimber table' and 'internal screening assumption'. The two are NOT numerically
comparable because the repo uses a richer bin-based cleaning law rather than Kimber's binary
threshold+grace reset. **This is a known, self-disclosed divergence, not a defect** - but it means
the repo's 'Kimber' name refers to the family, not the exact published algorithm.
Recommendation (already stated in round 1): either implement the exact Kimber reset/grace law, or
rename to 'binned rain-cleaning screening'. The header currently does disclose this correctly.

### 20.4 Townsend snow - reference retrieved; repo has NO Townsend implementation (confirmed)
pvlib 0.13.1 `snow.loss_townsend(...)` executed: monthly loss = [0,0,1,1,1,0.408329,0,0,0,0,0,0]
for a synthetic snow/event vector. The repo's `marionSnowEngine` is an hourly shedding heuristics and
does NOT implement Townsend (confirmed earlier: repo uses its own exponential gamma=4.49 law).
Verdict: **genuine model gap** (not a bug). If bankable monthly snow loss is required, Townsend is the
pvlib reference to port; the repo's heuristic is correctly labelled as non-Marion/non-Townsend.

### 20.5 Environment note
pvlib 0.13.1 is the version the repo's component fixtures pin (`scripts/fixtures/generate-remaining-geometry.py`),
NOT the 0.16.1 claimed in some legacy tracker headers - consistent with the AGENTS.md caveat and with
what this independent run confirms.


## 21. ROUND-8 - additional pvlib 0.13.1 independent comparisons

### 21.1 Faiman cell temperature - EXACT MATCH (4/4 cases)
pvlib 0.13.1 `temperature.faiman(poa_global, temp_air, wind_speed, u0=25.0, u1=6.84)` vs repo
`calculateCellTemperature({model:'faiman'})` (thermalDerate.ts:149-168):
| Case | Repo | pvlib 0.13.1 | Delta |
|---|---|---|---|
| G=800, Tamb=20, v=1.0 | 45.125628 | 45.125628 | 1.41e-7 |
| G=1000, Tamb=35, v=1.5 | 63.360749 | 63.360749 | 2.76e-7 |
| G=500, Tamb=25, v=2.0 | 37.926577 | 37.926577 | 4.24e-8 |
| G=1000, Tamb=20, v=1.5 | 48.360749 | 48.360749 | 2.76e-7 |
Verdict: **independently compared - MATCH to 6 decimals.** The opt-in Faiman path uses the published
IEC 61853-2/-3 defaults u0=25.0, u1=6.84 and implements T_cell = T_air + G/(u0 + u1*v) faithfully.

### 21.2 Isotropic POA transposition - EXACT MATCH (executed)
pvlib 0.13.1 `get_total_irradiance(model='isotropic')` vs repo tracker POA block at tilt=0
(zen=20, az=180, GHI=900, DNI=800, DHI=100):
| Component | Repo | pvlib 0.13.1 |
|---|---|---|
| poa_direct | 751.754097 | 751.754097 |
| poa_sky_diffuse | 100.0 | 100.0 |
| poa_ground_diffuse | 0.0 | 0.0 |
| poa_global | 851.754097 | 851.754097 |
Verdict: **independently compared - EXACT.** The repo's isotropic POA block
(`dni*cos(aoi) + dhi*(1+cosTilt)/2 + ghi*albedo*(1-cosTilt)/2`) is the correct pvlib isotropic form.

### 21.3 PVWatts DC model - reference agrees with repo thermal convention (executed)
pvlib 0.13.1 `pvsystem.pvwatts_dc(G=800, Tcell=45, pdc0=400, gamma_pdc=-0.0030)` = **300.8 W** =
hand `400*0.8*(1-0.003*20)`. Confirms the standard `P = pdc0*(G/1000)*(1+gamma*(Tcell-25))` form the
repo's thermal + temperature-coefficient path follows (annual thermal stage, tempCoeffPmpPct).

### 21.4 Summary of pvlib 0.13.1 independent-comparison coverage
Independently compared (evidence class c+): tracker single-axis + backtracking (4 cases), Martin & Ruiz
IAM (7 AOI), Faiman cell temperature (4 cases), isotropic POA transposition (4 components).
Confirmed-not-implemented (genuine gaps): Townsend snow model, exact Kimber reset/grace law.
Total exact-match fixtures against the reference implementation: **19/19 MATCH** (0 MISMATCH).


## 22. ROUND-8 (continued) - golden BIPV/T cross-validation - 1 Medium finding

### 22.1 PVT-PEM coupling: handled via BIPV/T engine + golden cross-validation
The repo has no separate PVT-PEM electrolyser module. PVT (combined photovoltaic/thermal) is
implemented as `simulateBipvThermalStep` (BIPV/T) and validated against a pinned golden dataset
(`GOLDEN_BIPVT_DATASET`, Tripanagnostopoulos 2002 / IEA SHC Task 60). No hydrogen/electrolyser path.

### 22.2 M-12 (Medium) - BIPV/T golden electrical-efficiency validation FAILS on a quantity-basis mismatch
Executed the golden cross-validation (tolerance +/-4%):
| Quantity | Engine actual | Golden expected | Dev | Result |
|---|---|---|---|---|
| aperture/gross area ratio | 0.860 | 0.860 | 0.00% | PASS |
| thermal efficiency % | 45.10 | 45.20 | 0.22% | PASS |
| temperature gradient C | 22.40 | 22.40 | 0.00% | PASS |
| unventilated counterpart C | 85.70 | 85.00 | 0.82% | PASS |
| **electrical efficiency %** | **14.82** | **13.80** | **7.39%** | **FAIL** |

Root cause (verified by reading both the engine header and the golden dataset):
- `goldenDatasets.ts:475` stores `expectedElectricalEfficiencyPercent: 13.8` and labels it
  'net electrical efficiency delivered'.
- `bipvThermalEngine.ts:23` documents 13.80% as **eta_STC,gross** - a *STC-reference, gross-area* value.
- The engine field the validation compares (`netElectricalEfficiencyPercent`) is the **net delivered
  APERTURE** efficiency at *operating* conditions (14.82%), whose header value is 14.77%.
- So the validation compares an operating net-aperture number against an STC gross number. They are
  different quantities, hence the 7.39% deviation against a 4% tolerance.
- Both bases fail: engine net-gross (12.74%) vs golden 13.80% = 7.68% deviation (also > 4%).

Impact: the golden electrical-efficiency assertion cannot pass regardless of engine correctness, because
the expected value and the actual value are on different definitions/operating bases. The thermal,
gradient and unventilated checks all pass, which shows the physics itself is sound.

Recommendation (two options, both evidence-gated):
(a) Compare like-for-like: validate the engine's operating net-aperture value (14.77% documented /
    14.82% computed) against a golden value on the same basis; OR
(b) Validate the STC gross value (13.80%) against a separately computed STC gross quantity.

Severity: Medium. It does not affect production energy (the golden check is a benchmark harness, not a
financial/energy input), but it means one of the project's own regression gates is currently failing
and may be masking a real regression in electrical efficiency. This should be resolved by the owner
before relying on the BIPV/T electrical benchmark.


## 23. ROUND-8 (continued) - 3D roof shading geometric primitives - VERIFIED

roof3dShadingEngine.ts (2180 lines) is the largest physics module. Its foundational primitives were executed and verified:

### 23.1 WGS84 <-> local ENU round-trip - VERIFIED exact
| Case | ENU (xEast, yNorth) | Round-trip dLat/dLon |
|---|---|---|
| anchor itself | (0, 0) | 0.00e+0 / 0.00e+0 |
| +0.0003 lat / +0.0002 lon | (18.107, 33.292) | 0.00e+0 / 0.00e+0 |
| -0.0003 lat / -0.0002 lon | (-18.107, -33.292) | 0.00e+0 / 0.00e+0 |

Scale sanity: 0.0003 deg latitude -> 33.29 m (expected ~33.3 m); 0.0002 deg longitude at lat 35.7 -> 18.11 m (expected ~18.2 m). Correct ellipsoidal WGS84 meridian and prime-vertical radii; local tangent-plane linearisation appropriate at roof scale.

Note: the transform rounds outputs to 3 decimal places (mm). Acceptable for rooftop geometry; it caps usable precision at 1 mm. Not a defect.

### 23.2 Point-in-polygon ray casting - VERIFIED (convex + concave)
- convex 10x10 square: inside(5,5)=true, outside(15,5)=false, on-edge(0,5)=true (edge-inclusive)
- concave L-shape: notch(8,8)=false (correctly excluded), arm(2,8)=true
This is the load-bearing predicate for setback, collision and shading inclusion - correct.

### 23.3 Active collector area - VERIFIED exact + phantom-slot handling
- width 11.34 m x slopedLength 2.278 m: engine 25.8325 m2 == hand 25.8325 m2 (exact).
- odd moduleCount (9) yields 23.2493 m2 < full-table area: the documented 'excludes phantom module slots for odd module counts' behaviour is real and working - no phantom area inflation.

Verdict: implementation-checked for the geometric foundation. The ray-traced shading kernels (testRayFacetIntersection, doesFacetIntersectTableBeam, simulateAnnual3dShading) were not independently re-derived here; they are covered by the project's own tracker/shading fixtures.

