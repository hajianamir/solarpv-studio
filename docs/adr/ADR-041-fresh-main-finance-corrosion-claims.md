# ADR-041 — Undefined financial UQ and unassessed protective design

Status: implemented, verification recorded in `docs/audit/fresh-main-remediation.md`.
Base: main `908ad8f9dcabdfe3c42dc3b72479afa3c9ced5d1`.

## F-01: reject unresolved LCOE runs

The canonical financial engine rounds annual generation to integer kWh before its discounted-energy denominator. This policy is unchanged. A positive input can therefore have an undefined LCOE. The old UQ null-to-zero substitution incorrectly represented that as zero cost.

The current result contract requires a complete numeric distribution. Rather than changing every archive/export schema or silently conditioning on a reduced sample, reject the entire UQ run if any trial has undefined or nonfinite LCOE. No trial is dropped and no partial quantiles are returned. Direct callers receive `UQ_LCOE_UNDEFINED`; worker and runner propagate only that allowlisted code, not arbitrary exception text. The financial UI clears a prior snapshot before rerunning and displays bilingual explanation instead of numeric results or exports. Invalid worker inputs and unrelated failures retain generic sanitized errors.

This deliberately reduces availability at an unresolved boundary rather than inventing values. It does not validate all financial assumptions. Existing valid distributions/archives keep their numeric schema. Old stored zero distributions cannot be retroactively authenticated or repaired by this change.

## F-02: withhold protective recipes

Distance-only internal C1–C5 bands do not determine atmospheric exposure, material suitability or protective design. Merely adding a disclaimer beside mandatory language is insufficient. All five bands now issue no coating recipe (`coatingRecommendation: null`), including manual scenario overrides. Recipe values and standard-named prescriptions are removed from exported category metadata. The legacy recipe TypeScript interface is deprecated but retained as an import compatibility aid, not emitted guidance. Consumers must tolerate the explicit null; no substitute coating is supplied.

Adjacent English/Persian UI removes specification headings, minimum thicknesses, fastener grades, enclosure ratings, inspection schedules, environmental class labels and suitability claims. It states that site-specific exposure evidence and qualified engineering verification are needed. Existing screening derate/OPEX arithmetic and band thresholds are unchanged, not newly calibrated. Drainage assessment remains a separate heuristic and is not certified by this work.

## F-03: qualify the approximation, preserve arithmetic

The unrefined Acklam rational inverse-normal approximation does not meet the source comment's claimed absolute error of 1.15e-9. Correct the comment rather than altering numeric behavior without a need or validated replacement. A separately generated SciPy 1.17.1 fixture records 3,986 probabilities, central/tail points, branch seams and the reported witness. The test budget is 1e-8 absolute on these samples, not a proven continuous-domain bound. Copula-clamped samples are reported separately; independent LHS probabilities are not all assumed clamped. Legacy endpoint sentinels are unchanged and explicitly not mathematical endpoint quantiles.

## Stop and rollback

No standards conformity, field validation, bankability or independent acceptance follows. Do not reintroduce zero substitution or old protective recipes as an availability rollback. If a schema extension for partially undefined UQ is later required, specify count/status, quantile population, archive/UI/export semantics and validation first. Preserve failed attempts and historical audit identities. No merge/release decision is made here.
