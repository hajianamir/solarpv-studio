# ADR-043 — Equipment-driven AC supply topology

Date: 2026-11-03. Scope: load profiling and consuming inverter sizing/UI. Software policy, not an independently confirmed utility service or conformity assessment.

## Decision and acceptance

- AC-P1: In the absence of a finite positive-power, positive-quantity AC item explicitly marked `three`, allocate all AC running power to L1. Legacy/missing phase means single. Saved L2/L3 assignments cannot create supply legs. DC tags cannot create AC legs.
- AC-P2: With such an item installed, use existing three-leg allocation (equal thirds for three-phase equipment, explicit or greedy balancing for single-phase equipment). A zero-hours schedule does not remove an installed equipment connection requirement. Zero-power/quantity rows do not represent an installed AC load.
- AC-P3: Single-phase leg current remains P/(V_LN PF); three-phase contribution remains P/(sqrt(3) V_LL PF). Units: W, V, A. These are existing balanced sinusoidal/PF approximations, not motor/transient/harmonic analysis. Single-leg inter-phase unbalance is not applicable (numeric compatibility value 0). Single-phase confirmed current basis does not require an unused line-to-line voltage.
- AC-P4: Actual Persian/English UI shows only L1 in single-phase mode and disables saved inter-leg assignments, explicitly explaining they are not applied. Saved project fields remain unchanged for restoration when three-phase equipment returns. Energy, operating hours and surge contracts do not change.
- AC-P5: App's existing `hasThreePhaseAcLoad`/`maxPhaseLoadWatts` consumers receive corrected topology/power. Inverter sizing retains its selected-hardware per-leg capacity constraint: a selected three-phase inverter is NOT magically converted to a single-phase inverter. Generator consumes governing AC totals, not division by three; DC loads remain separate. Report engineering snapshots receive the corrected full load analysis. No schema migration required.

## Downstream audit and boundaries

`src/App.tsx` passes load topology, AC governing continuous/surge totals and maximum leg to `evaluateInverterClustering`. Fixing allocation means a single-leg load is not artificially reduced to one third. A physically selected three-phase inverter may still require three times maximum-leg capacity; preserving that constraint is intentional. Three-phase-load/single-phase-inverter incompatibility remains blocking in the engine. App-level AC cable output is already unassessed and tagged from selected inverter hardware, not a load-service assertion. Independently supplied protection feeder phase/voltage/current must not be silently rewritten from a load list. Real inverter/service/feeder suitability remains an engineering input requirement. No change to generator energy accounting, annual dispatch/adoption, solar geometry or thermal contracts.

## Evidence

`npm run test:load:phase`: pure engine, schema restoration and real React/Chromium fixture in both languages, including mode transitions and downstream inverter receipt. Browser fixture is not full-application E2E or native Safari. Three exact-node truth-table fixtures/generator cover new inventory comparisons with baseline binding/visit and mutation sensitivity; explicit software policy only, not a physical reference oracle. All previous evidence remains registered; no guard exemptions. `docs/audit/load-phase-evidence/` contains command outputs; verification disposition is recorded in `docs/audit/load-phase-selection.md`.

## Compatibility, rollback, stop conditions

No serialized field removals or renames. Existing manual L2/L3 choices are retained but ignored in one-leg topology. UI labels explain this effective-vs-saved distinction. Old projects without phase tags now correctly display a single-leg aggregate, potentially increasing shown maximum-leg demand. Rollback via selective inverse patch of this change and its fixtures/test registrations, followed by the same checks; project data remain readable. Do not claim installed service confirmation, independent acceptance, field validation or release approval. Failed required checks block completion/release claims; native platform checks remain separate from this component Chromium verification.
