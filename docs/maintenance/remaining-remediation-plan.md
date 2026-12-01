# Remaining remediation execution plan

Date: 2026-11-03. Baseline: 10d4978 on arena/891417ee-solarpv-studio. Existing unrelated desktop/research/catalog changes are preserved and excluded from remediation commits.

## Current continuation (2026-11-03 UTC)

The historical baseline above identifies the original plan, not the active session branch. This continuation starts at main revision `4b4000a150620e9716f6645e00206c2aca280a2e` on `arena/4aab3ef6-solarpv-studio`.

- README corrected first: the 30s/128-entry negative cache and implemented nullable strength/snapshot/report containment supersede its stale statements that they were absent. No historical receipt was rewritten.
- R9 explicit solar-position request units implemented as opt-in `/api/v2/solar/position`; v1 and ambiguous historical values remain unchanged. ADR-056 records adapter range limits and actual HTTP replay tests. Full provenance/timestamp lifecycle is not closed by this API boundary.
- R6 matched hourly component experiment now executes the actual production NOCT function against an independent pvlib expression using three hash-verified 8760-hour weather sources. Its separate scalar/chronological and SAPM differences are recorded, not tuned away: [experiment and replay](../audit/thermal-hourly-comparison/README.md). This is not measured-temperature, mounting-offset or field validation, and does not introduce automatic adoption.
- R1/R2 qualified site investigation and frost/Broms applicability remain evidence obligations. Current containment is not a qualified engineering design.
- R4's existing five-path diagnostic still has no comparable-boundary production gate. The paths have different temporal/AC/DC/storage/export assumptions; reusing a single canonical result under five names would fabricate agreement and is prohibited. Real consumer-boundary integration remains implementation work, not merely an evidence dependency.
- R7 authenticated SAM/manufacturer/Vmp/bifacial and original numbered-audit evidence remain separately reviewable obligations. Existing upstream component references are not equivalent to full-model/project applicability or original independent audit vectors.

No full-program closeout, independent reviewer acceptance, release or main-merge authorization follows from these increments. Continue software implementation where evidence permits; do not manufacture missing investigations, licensed runs or specialist sign-off.

## Acceptance and order

1. R1-C1: Unknown soil design strength remains null and ineligible through engine results, live and legacy snapshot qualification, input hashes, UI and report/export. Numeric legacy calculations remain explicitly diagnostic; do not erase imported geology or numbers. Roof-only screening must not be blocked merely by irrelevant soil strength. No verified strength admission without an evidence contract.
2. R2-C1: Frost/Broms applicability is explicit, distinguishes roof not-applicable from ground unassessed, and does not authenticate fixed frost allowances or assumed pile domains. Do not replace engineering validation with software tests.
3. GW-C1: Unsupported-texture negative cache is bounded in time and space, expires, preserves typed errors, honors abort, and does not trip the transport breaker or silently serve numeric fallback.
4. GATE-C1: Review comparable-boundary multi-path gate production ownership before claiming it blocks production. Preserve diagnostic/research boundaries and do not fabricate independent observations.
5. MODEL-C1: Inventory remaining thermal/POA/whole-tool and numbered audit obligations against actual available evidence. Run supported gates, record unavailable dependencies, and leave evidence obligations open rather than declaring software containment equivalent to validation.

Required verification: focused boundary/adversarial tests plus lint, build, normal tests, smoke and coverage; applicable gateway and report tests. Historical screen-positive tests may move their arithmetic assertion to explicitly retained diagnostic fields only when the design verdict is intentionally made unavailable; no numerical thresholds or physical fixtures change to regain PASS. Review passes: owner/consumer contract, failure/compatibility behavior, claim/evidence integrity (author reviews, not independent specialist acceptance).

Stop conditions: no fabricated engineer review, licensed-tool outputs, site investigations, native platform execution, standards conformity, merge or release approval. Missing physical evidence blocks completion of that obligation, not safe implementation of other queue items. Rollback is scoped revert; raw snapshots and unrelated work must remain recoverable.
