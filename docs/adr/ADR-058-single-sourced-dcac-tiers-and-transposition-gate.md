# ADR-058 — Single-sourced DC/AC advisory tiers and deprecated-transposition adoption gate

## Status
Adopted (Phase-2 engineering remediation). No release or conformity approval.

## Context
The main-branch audit at `ec524de` flagged two Category-B correctness/credibility defects.

**B-1 (F-03) — Inconsistent DC/AC advisory tiers.** `designPvArray` in `src/engine/pvEngineAdvanced.ts` used four different DC/AC (ILR) thresholds scattered as magic numbers with no single owner: a `1.25` fleet-sizing default, a warning that **fired at ratio > 1.4 but whose message text claimed a 1.35 cap**, a blocking error at > 1.5, and a feasibility gate at ≤ 1.5. The message/threshold mismatch undermined the report's credibility: an engineer reading "above the 1.35 optimum cap" could not tell it actually triggered at 1.4.

**B-2 (F-08) — Deprecated constant-transposition divergence risk.** `calculateUnifiedAnnualYield` (src/engine/core/annualYieldEngine.ts) applies a hardcoded scalar GHI→POA transposition (`1.168` fixed tilt / `1.25` tracker). This is NOT the canonical `legacy_latitude_tilt_screen_v1` POA policy (see scalarTransposition.ts) and is not a physical, weather-driven transposition. It is retained only as a deprecated exported compatibility API. Nothing prevented a future edit from re-wiring it into a production annual-energy or financial input path — reintroducing a non-physical constant transposition without the registered adoption-gate review AGENTS.md R-04 requires.

## Decision
1. **B-1:** Introduce exported named constants `DCAC_RATIO_TARGET = 1.25`, `DCAC_RATIO_ADVISORY = 1.35`, `DCAC_RATIO_BLOCKING = 1.5` in `pvEngineAdvanced.ts`. Wire the fleet-sizing default, the advisory warning trigger + message text, the blocking error, and the `isDesignFeasible` gate to these constants. The warning now triggers at the advisory tier (>1.35) and its message cites the advisory tier, so the message and the trigger agree by construction. The blocking feasibility logic (≤ 1.5) is **unchanged**.
2. **B-2:** Add `scripts/test-deprecated-transposition-gate.ts`, a static source-boundary gate proving: the deprecated helper is retained with unchanged `1.168/1.25` arithmetic and its `@deprecated` marker; the identifier appears **exactly once** in `src/` (its own export declaration, no call sites anywhere); and neither `financialEngine` nor the canonical annual-yield/waterfall routes depend on the constant-transposition helper or the scalar screen. A future re-wiring fails this gate and forces an explicit ADR.
3. Register both new tests in `test:phase2`; extend `test-phase2-mppt-current.ts` with a DC/AC tier regression (constants ordered, over-blocking design infeasible, warning cites the advisory tier, blocking error cites the blocking tier).

## What this does NOT change
- **No physics/formula change.** The DC/AC advisory tiering is a reporting/advisory concern; the clipping-loss calculation, string-sizing arithmetic, and feasibility gate bound (1.5) are unchanged. The deprecated transposition arithmetic (`1.168/1.25`) is unchanged — only gated.
- **No conformity claim.** The DC/AC advisory tiers are local engineering policy, not an ASCE/IEC/NEC limit. The scalar transposition screen remains an unvalidated, disclosed heuristic.

## Evidence class
- Implementation-checked and type-checked (`npm run lint:types` PASS); ESLint clean on changed source.
- Adoption-gate assertions verified statically here (repo-wide `git grep`: `calculateUnifiedAnnualYield` appears only in its defining module; `scalarTransposition` absent from `financialEngine`).
- `npx tsx` execution of repo tests is **blocked by the host sandbox** (`esbuild` `spawn EPERM`); the regressions run in CI but were **NOT_RUN in this environment**. Recorded, not waived.

## Consequences
- The DC/AC advisory warning is marginally more conservative (fires at >1.35 rather than >1.4); message text now matches its trigger. The blocking tier and feasibility bound are unchanged.
- The deprecated constant-transposition path is structurally prevented from silently re-entering production energy/finance inputs.
- Future work may promote these tier constants into a shared sizing-policy module if a third consumer appears.

## Rollback
Selective inverse patch: restore the inline magic numbers (`1.25`/`1.4`/`1.5`, original fa message) in `designPvArray`, and delete the two new test scripts plus their `test:phase2` wiring. No persisted schema or project-snapshot field is affected.
