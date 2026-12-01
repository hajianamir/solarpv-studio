# ADR-052 — Foundation evidence enforcement and bounded unsupported-soil caching

Date: 2026-11-03 (governing session date; runtime clocks are not calendar evidence).
Status: Implemented software safeguards; engineering evidence and overall remediation remain incomplete.
Supersedes ADR-051's consumer-enforcement-pending statement for the consumers enumerated below, not its evidence limitations.

## Decision and acceptance

R1-C1: `SoilStrengthAssessment` remains unassessed, designEligible=false, designValues=null. All five ground-foundation engine paths suppress affirmative structural and bearing verdicts irrespective of numeric legacy defaults or user overrides. `legacyScreenPassed` and `legacyBearingScreenPassed` preserve diagnostic inequalities. Three roof-only paths do not require soil strength; chemical-anchor assessment remains unavailable independently. No verified soil-strength adoption channel has been invented.

The authoritative engine, snapshot constructor, read-time snapshot qualification, App/structural-tab hash, report component, spreadsheet row owner, both recommendation wrappers and provenance projections carry/enforce this boundary. Read-time qualification does not mutate historical raw snapshots, including a historical affirmative flag. Hashes include a versioned strength-qualification token and provenance reason; old hashes require recalculation. Reports retain useful numeric diagnostic inputs but no ground-foundation SCREENING PASS based on unknown strength. Soil provenance rows expose designAssessment=unassessed and designValue=null independently of their numeric screening value.

Legacy rock is not deleted or replaced. Project migration issues distinct review warnings for declared user input, provider/model origin and unknown origin. Provenance assertions are not authenticated merely by being present. Tests verify actual migration retains classification and numbers and does not mutate the input object. This is review/containment, not automatic geologic reclassification. Unsupported comprehensive gateway requests still reject atomically under ADR-049; a partially successful nullable screening-data gateway is not implemented by substituting numbers.

R2-C1: Add explicit frost/heave and Broms applicability metadata with null qualified minimum/design embedment. Roof-only frost is not applicable; ground frost is unassessed, including surface ballast (zero driving does not prove heave immunity). Lateral-pile assessment is unassessed for driven/screw/grouted piles and not applicable to the other foundation types. Existing fixed frost allowances and Broms equations remain diagnostic, not ratified design criteria. No sign change, safety-factor relaxation, section certification or groundwater inference is made.

GW-C1: Cache unsupported soil evidence as a separate typed negative result for 30 seconds, at most 128 entries, evicting oldest insertion and pruning expired entries. Do not cache numeric fallback for this domain failure, and do not charge it to the transport breaker. Cache hits throw fresh typed errors preserving frozen texture diagnostics. Pre-aborted callers are checked before cache lookup; cancellation after transport is checked before evidence interpretation/cache insertion. Supported recovery retries at expiry. This is process-local bounded caching, not cross-instance request coalescing.

## Verification and reviews

Focused tests: `scripts/test-soil-strength-eligibility.ts` and `scripts/test-foundation-report-eligibility.ts` (included in the normal benchmark runner), and existing gateway direct/real-HTTP suites. They cover all eight foundation types, legacy affirmative snapshot non-promotion, provenance-only hash invalidation, bilingual actual report rendering, generated DOCX/XML and XLSX readback, real project migration, override non-promotion, cache cardinality/eviction/TTL/recovery/abort and disposable database preservation. Synthetic software regressions do not validate site soil or structural physics.

Author review 1 (contracts/owners): traced climate persistence → overrides → engine → snapshot/hash → UI/report/export and recommendation/provenance branches. Added missing provenance projection qualifiers after tracing the report surfaces.

Author review 2 (compatibility/failure): preserved raw geology/numbers, legacy diagnostics and roof-only applicability; tested historical affirmative flags and unchanged input objects. Negative-cache tests exposed a frozen-test-clock interaction with the provider scheduler; changed the test clock to real progressing time plus an expiry offset, not scheduler bypass. Failed attempts remain runtime logs.

Author review 3 (evidence integrity): no production equation, independent fixture, numeric threshold or reference-extraction scope is changed. Full reference inventory remains gap-free; no new physical validation claim. The Phase-2 historical AST parity test now separately freezes the already published ADR-047/048 convergence diagnostic against 10d4978 instead of asserting the pre-repair node set. It still fails on any subsequent unreviewed convergence change. No external specialist review is claimed.

## Limits, remaining work and rollback

This is not full-program completion, standards conformity, construction suitability or release approval. A justified site frost/heave policy, Broms domain/section verification, authenticated site investigation, comparable-boundary five-path production observations, whole-tool/field references and remaining thermal/POA/model applicability work are not supplied by green software gates. Retired bifacial target WARN remains. A separately attempted historical PR28 regression is stale against the equipment-phase migration and older soil/climate policies; it is not silently relabeled passing and its expectations were not weakened here.

Rollback: focused revert of this increment only, preserving raw projects and unrelated desktop/research work. Do not restore unsupported-texture rock inference, treat missing evidence as zero, or claim diagnostic legacy PASS is a qualified design verdict. No main merge/release authorization follows.
