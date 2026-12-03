# ADR-057 — First-class Broms exhausted-search blocking state

## Status
Adopted (Phase-1 engineering remediation). No release or conformity approval.

## Context
The Broms (1964) lateral-capacity sizing in `src/engine/geotech/bromsMethod.ts` solves for the required pile embedment by an iterative search bounded by a 4.0 m ceiling. When the applied lateral shear exceeds the soil lateral resistance even at that maximum embedment, the search terminates at the ceiling without reaching the target factor of safety and sets an internal flag `isSearchLimitExhausted = true`.

Before this decision, that flag was **buried**: it existed on `BromsPileSizingResult`, and it did force the legacy screen to fail and the aggregate safety verdict to `false`, but it was **not** a field on the aggregate `StructuralAnalysisResult`. Consumers (UI, report generator) therefore had to infer the blocking condition indirectly, and the recommended embedment still reported the capped value (`recommendedDepthM = 4.0`) as an ordinary numeric recommendation. A user reading only that number could mistake a **capped search floor** for a **solved pile design** — a structural-safety hazard, because the true capacity is insufficient at any depth the screen can consider.

This is a Phase-1 remediation of finding A-1 in the main-branch audit at revision `ec524de`.

## Decision
1. Promote the existing `isSearchLimitExhausted` flag to a **first-class field on `StructuralAnalysisResult`** (`isSearchLimitExhausted: boolean`), populated from `bromsResult.isSearchLimitExhausted === true`.
2. Add a blocking, `role="alert"` banner to `StructuralFoundationTab.tsx` (bilingual fa/en, `data-testid="struct-broms-search-exhausted"`) that states the applied lateral shear, the governing FoS, that the shown depth is a **search floor and not a solved depth**, and the remedial actions (larger section, ground anchors/tiebacks, reduced wind demand, geotechnical referral).
3. Extend `scripts/test-phase2-broms.ts` with a deterministic regression proving that an exhausted search (a) sets the flag, (b) returns the 4.0 m cap as the search floor, (c) fails the legacy screen, and (d) propagates as the aggregate blocking field while forcing `isStructurallySafe = false` and `certificationStatus = 'not_certified'`.

## What this does NOT change
- **No physics/formula change.** The Broms equations, the 4.0 m search ceiling, the cohesionless `Hu_ult = 0.5·γ·D·L³·Kp/(e+L)` and cohesive `Hu = 9·su·D·f` forms, the frost `+1.0 m` rule, and the soil-class coefficient tables are all **unchanged**. This is a structural/observability modernization, not a numerical-engine change.
- **No conformity claim.** The Broms screen remains `assessmentStatus: 'unassessed'`; pile head restraint, short/long failure regime, groundwater/effective unit weight, and verified section properties remain unestablished. The `isFosSafe` deprecation and the always-`false` legacy safety verdict are preserved. A blocked banner is a warning of insufficient screening capacity, **not** an approval of a larger pile.

## Evidence class
- Implementation-checked and type-checked (`npm run lint:types:client`, `npm run lint:types:node` — both PASS).
- ESLint clean on changed source files.
- Exhausted-search test inputs verified deterministic by an independent pure-JS replication of the cohesionless search (direct 10 000 kN case and the 400 km/h aggregate overload case both exhaust and return the 4.0 m floor).
- `npx tsx` execution of repo tests is **blocked by the host sandbox** (`esbuild` child-process `spawn EPERM`); the regression therefore runs in CI but was **NOT_RUN in this environment**. Recorded explicitly; not waived.

## Consequences
- Downstream consumers can no longer miss an exhausted-search state: it is a typed field plus a blocking UI banner.
- The 4.0 m numeric embedment is now explicitly framed as a search floor in the UI and report path.
- Future work (Phases 2–4) may add a report-generator disclosure and a dedicated numeric fixture file; the aggregate-field + UI-banner mechanism introduced here is the single source of this blocking signal.

## Rollback
Selective inverse patch removing (1) the `isSearchLimitExhausted` field from `StructuralAnalysisResult` and its return-site, (2) the blocking banner block in `StructuralFoundationTab.tsx`, and (3) the exhausted-search block in `scripts/test-phase2-broms.ts`. No persisted schema or project-snapshot field is affected, so rollback has no data implication.
