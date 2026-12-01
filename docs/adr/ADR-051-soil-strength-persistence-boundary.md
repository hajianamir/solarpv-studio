# ADR-051: Explicit unassessed soil-strength persistence boundary

Date: 2026-11-03 (session date)
Status: Implemented persistence increment; R1 remains incomplete

## Decision

Add a versioned soil-strength assessment contract independently of legacy numeric screening fields. The only supported state is unassessed, designEligible=false, designValues=null. There is no verified state or adoption route until authenticated site geotechnical evidence and an adoption contract exist. A numeric user override is supplied_unverified, not authenticated strength. Regional analytical values remain analytical_estimate. Legacy snapshots without this metadata migrate to legacy_snapshot without deleting or changing saved rock classifications or supplied strength numbers.

The project schema retains compatibility numeric defaults, explicitly not design values. New projects pass their fallback city through the same schema. Effective-city resolution returns explicit qualification even without overrides; it does not mutate the raw city. The pure climate type leaf remains import-free except its pre-existing inline type reference.

## Scope and stop conditions

This increment establishes metadata persistence and resolution only. Structural engine, hash, UI, recommendation and report consumers are not yet enforcing this contract. Existing screening results must not be represented as newly validated by this change. Full R1 is NOT closed. No formula, historical fixture, threshold, engineering validation or release approval changes here.

Do not add a verified state based on sourceKind, a provider name, a user-entered number or a successful software test. Consumer enforcement must preserve diagnostic values and historical raw snapshots while preventing unknown strength from supporting an affirmative structural design claim; it requires separate regression coverage.

## Verification and rollback

`scripts/test-soil-strength-eligibility.ts` covers schema rejection of false verification, null design values, legacy rock preservation, serialization round-trip, non-mutation, absent-strength compatibility recovery and override non-promotion. It is included in the normal benchmark runner. Local lint, build, test, smoke and coverage gates passed for this increment (runtime logs under `.cache/soil-strength/`, not durable engineering evidence).

Rollback is a scoped revert of this increment. Do not revert unrelated desktop/research work or rewrite historical evidence documents. Earlier ADR date inconsistencies are not repaired by silently changing historical artifacts; this record uses the actual session date and makes no claim that future-dated history occurred today.
