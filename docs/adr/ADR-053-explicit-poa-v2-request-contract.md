# ADR-053 — Explicit POA request v2, without a model/default flip

Date: 2026-11-03. Status: implemented API contract increment (R5); not physical-model validation.

## Acceptance and authority

R5-C1: New callers may opt into `POST /api/v2/solar/poa`. Require a versioned canonical request, an explicit surface convention and explicit north-clockwise solar azimuth; reject unknown/missing/conflicting legacy aliases instead of guessing a direction. Preserve v1 and all its deprecation/alias semantics. Both routes must invoke the same POA implementation; no model coefficient, geometry equation, stored project azimuth or existing client is silently changed.

`src/presentation/poaRequestV2.ts` owns strict Zod input validation and delegates angle normalization to the existing compatibility adapter. `server.ts` shares the numerical route body between v1 and v2, with v2 validation before calculation. The operation is stateless/non-persistent, like the existing public v1 calculation; this does not add a hosted authentication bypass for project writes, research or private data. Existing JSON size/security middleware still applies.

## Canonical request and migration

```json
{
  "schemaVersion": "poa-request-v2",
  "ghi": 500,
  "dni": 700,
  "dhi": 100,
  "tiltDeg": 30,
  "sunZenithDeg": 50,
  "surfaceAzimuthDeg": 180,
  "surfaceAzimuthConvention": "north_clockwise",
  "sunAzimuthNorthDeg": 180
}
```

Irradiance is W/m², angles degrees. All numeric fields must be JSON numbers and finite. Irradiance is nonnegative; tilt is 0–90 and zenith 0–180. Surface azimuth may wrap modulo 360 using the declared convention. Equivalent south-facing alternative: `surfaceAzimuthConvention: "south_zero", surfaceAzimuthDeg: 0`. Sun remains north-clockwise in both cases; it is never converted using the surface convention. Latitude/hemisphere does not redefine either angular convention.

Unknown fields/aliases, missing fields, null/blank/coerced string values, unknown convention or schema version produce HTTP 400. Response retains `poaIrradiance` and `deprecation: null`, with normalized `azimuth`, `contract: "poa-azimuth-v2"` and `legacyDefaultUsed: false`.

v1 remains available. Its generic implicit surface angle remains south-zero; response deprecation directs new callers to explicit inputs. External clients are unknown; no redirect or automatic persisted-data conversion is applied. Internal App annual-energy routes use their existing direct contracts and are not migrated to a new atmospheric/annual model by this endpoint addition.

## Verification and author review

`scripts/test-poa-v2-http.ts` runs the actual application HTTP handler on an ephemeral port/disposable database. Twelve cardinal-orientation cases use northern/equatorial/southern solar geometry, compare equivalent explicitly north/south inputs, replay serialized requests and compare the unchanged explicit v1 numerical result. Invalid/missing/alias/type cases reject; solar azimuth around 180 degrees stays continuous; legacy implicit v1 behavior and exact initialized DB bytes remain unchanged. Separate existing v1 HTTP tests continue unchanged. These are contract/integration tests, not an independent POA/weather oracle.

Author reviews: traced all repository callers before adding an opt-in route; challenged ambiguity/conflicting-alias and malformed-input behavior with strict negative cases; reviewed source diff to ensure both versions share the same numerical path and existing stored angles/auth/persistence are untouched. No external specialist acceptance is claimed.

Rollback: scoped revert of the v2 adapter/route/test/docs/package integration. Keep v1 unchanged; do not restore angle-dependent default guessing. R4 comparable-boundary production convergence and R6/R7 physical evidence remain separate, open obligations.
