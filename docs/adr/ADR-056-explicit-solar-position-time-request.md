# ADR-056 — Explicit solar-position request time units

Recorded session date: 2026-11-03 UTC. Status: implemented opt-in API boundary; legacy compatibility retained.

## Problem and decision

V1 solar-position requests permit omitted/current time, numeric coercion and a seconds/milliseconds magnitude heuristic. Retrospective inference cannot establish the unit of an ambiguous saved number. Do not rewrite historical projects or silently change v1.

Add `POST /api/v2/solar/position` with a strict JSON request:

```json
{
  "schemaVersion": "solar-position-request-v2",
  "latitudeDeg": 35,
  "longitudeDeg": -74,
  "utcTimestamp": { "value": 1762012800125, "unit": "unix_milliseconds" }
}
```

Coordinates must be canonical finite numbers in geographic range. Both timestamp fields are mandatory, value is finite and positive, and unit is `unix_seconds` or `unix_milliseconds`. Aliases, unknown fields, implicit clock/default, string coercion and null are rejected. Conversion preserves fractional seconds; small millisecond epochs are not guessed to be seconds. The current legacy numerical owner guesses milliseconds at1e11; the v2 adapter explicitly rejects converted seconds outside `(0,1e11)` to prevent a second interpretation. This adapter compatibility bound is not a scientifically validated time domain.

Return the unchanged solar-position numerical fields plus `time.contract=solar-position-time-v2`, canonical `utcTimestampSeconds`, and `legacyInferenceUsed:false`. The result does not assert independent solar-model validation. No numerical owner/equation, timezone/DST rule, legacy stored value or v1 route changes.

## Verification and migration

Maintained `test:remaining` includes an actual application HTTP test with a disposable database:30 combinations of hemisphere/polar coordinates and early/current/fractional/boundary epochs, equivalent declared units, JSON replay, direct numerical parity, strict missing/type/alias/range rejection, distinct early units, unchanged v1 current-time default and magnitude behavior, and unchanged database bytes. No source/network acquisition is involved in these adapter tests.

New consumers can opt into v2 with explicitly owned units. Historical ambiguous timestamps must remain legacy/unknown pending evidence, not be reinterpreted by this endpoint. R9's full provenance/persistence lifecycle remains open; this closes the explicit solar-position API-unit subtask only. Rollback is removal of this opt-in adapter/route/test; do not alter historical evidence or weaken the original route's tests.

Author reviews cover contract strictness, compatibility, double-normalization boundary, failure behavior and claims. No external specialist review or standards conformity is claimed.
