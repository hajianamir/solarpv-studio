# ADR-038 — Rebuilt expression evidence, strict error contracts and diode seams

Status: implemented working-tree candidate on arena/dac8b35f-solarpv-studio; local checks passed; independent audit acceptance pending. M02 remains open.

## Context

Merged baseline7fac7ec contains287registrations and lacks the later uncommitted expression work. Fresh actual gates reproduced9missing against53d3821 and51against935b01a,0stale. Rebuild from independent Python references and fresh execution, not former local claims. Preserve Kimber2.0.0 exact-binary threshold/recompute provenance and historical artifacts.

## Decisions

1. Register independently generated ASHRAE, raw-voltage/display, SPA geometry and full81point diode witnesses only after direct-binding/exact-node baseline and output-changing mutation checks. Mathematical/API contract assertions, model comparisons, product applicability and field validation remain distinct.
2. Extend schemaVersion1 additively with `expectedError:{name,message}` plus `independentErrorJustification`. Exactly one of expected/expectedError; exact object keys, supported concrete Error/RangeError/TypeError prototype, nonempty exact message, zero tolerances, no value encoding. Independent calculation/source provenance remains mandatory. Return and throw outcomes are separate, so a returned marker cannot forge a throw. Baseline and mutant must execute the selected node; same error is not sensitivity. Import/missing export/binding/probe failures, unvisited nodes and non-Error throws remain failures. Existing success behavior remains unchanged. This is a declared harness capability change, not a claim of an unchanged harness.
3. Extract the original diode residual and root into pure directly exported numerical seams in the same module: evaluateLegacyDiodeResidual, evaluateLegacyDiodeAxis and solveLegacyDiodeAxis. Replace callbacks with explicit parameters/axis/fixed coordinate, preserving arithmetic/order, endpoint checks, NaN/infinity distinctions, tolerance,128step limit, error messages, extraction/translation and returned legacy policy/shape. These exports are internal numerical seams, not a new fitted-reference/adoption API.
4. Loop-counter increment cannot be distinguished on successful baseline returns: decrement follows identical iterates until that return. Use a strictly justified expected-exhaustion contract instead. Decimal precision300 proves the synthetic circuit1e-100-expm1(v)-v/1e100 on[0,650]V cannot meet1e-130A residual tolerance within128bisections. Expected RangeError/name/message is a declared API contract, not physical evidence.
5. Resolve initialization separately with synthetic binary64 F(v)=1-v, bracket[0,2**128]V, exact root on midpoint128: initializer0to1 allows only127and exhausts. Resolve lower-endpoint evaluation with bracket[1,2],tolerance.1: perturbing flo0to1 skips exact endpoint1and yields1.0625. Both references use zero tolerance. Deliberate huge-scale/underflow parameters are algorithm witnesses, not physical module claims.

## Acceptance and migration

126exact pre/post full-output/error cases pass against captured pre-extraction source. Independent generator and byte replay, all332registered fixtures, full81point traces/unrounded-Voc residual reevaluation and applicable local checks pass.28initial registrations reconstruct direct evidence; extraction retires5intermediate parent registrations (files retained) and adds22(18helper+4parent), giving287+28-5+22=332. Ledger tracks14nested mappings,4introduced helpers and callback-literal folding. No source extraction, exclusion, base selection, binding or perturbation rule changed. Only9Kimber gaps remain against both historical bases,0stale. Passing component evidence is not whole-engine/field/conformity validation or independent auditor acceptance.

## Stop / rollback

Stop on source/output/error drift, stale/lost occurrence, independent disagreement or unchanged/unvisited/wrong error accepted as sensitivity. Restore only captured pre-extraction diode source and its intermediate registrations if extraction fails; preserve earlier work and historical evidence. Expected-error support must not be reverted while error fixtures are registered. For full rollback of this rebuild, remove its new registrations/test wiring and restore only its modified source/harness files, never resetting unrelated data or Kimber policy. No merge while required gates are red. Native Safari, CI platform investigation, bigint fixture strategy and allocation sensitivity remain separate unresolved scopes.
