# ADR-046 — Fail closed for unsupported texture-to-strength inference

- Date: 2026-11-03 (UTC execution date; sandbox clock/log timestamps may differ)
- Status: accepted for implementation of R1 containment; not independent engineering approval
- Scope: remediation plan R1 / audit 2026-001; **not closure of the full structural work package**

## Problem and authoritative boundary

`SoilDataProvider.mapTextureToGeotechnicalParams` previously treated the complement of three screening branches as weathered rock/limestone/hardpan. A normalized clay/sand/silt triad of 10/50/40% with missing bulk density (default 1.45 g/cm³) therefore acquired allowable bearing 350 kPa, friction 38°, cohesion 45 kPa and unit weight 20 kN/m³. These inputs do not establish a rock mass or its strength. This is a classification/evidence-boundary defect, not a reason to select a different unsupported loam bearing constant.

The return contract requires numeric strengths and a legacy classification. Adding null or a new classification affects `ClimateCity`, comprehensive gateway, overrides, migration, structural defaults, foundation recommendations, reports, exports and project snapshots. Silent conversion of unknown strength to zero or a generic default would retain an unsafe acceptance path.

## Decision

1. Reject the unsupported region with exported `UnsupportedSoilTextureError`, code `SOIL_STRENGTH_UNASSESSED`, status `unassessed`, and immutable normalized texture/density inputs. Do not return a soil classification or numeric strength for this region.
2. Keep fetch/HTTP-status/JSON-decode handling in the transport circuit breaker. Parse the fetched provider evidence **after** transport failover so an unsupported domain result cannot become an analytical success, be cached, or repeatedly open the breaker and eventually bypass rejection. The response/fallback distinction uses a TypeScript discriminated union with an `unknown` provider payload.
3. Preserve transport failures' existing explicitly estimated analytical fallback, offline policy and supported screening correlations. This decision adds no empirical equation, coefficient, source clause, normative assertion or replacement rock-identification rule.
4. Preserve the existing HTTP failure contract: comprehensive site requests reject; the application route returns no-store HTTP 502 with `ok:false` and the error message, without a `ClimateCity` or soil payload. The typed error is currently a TypeScript/provider contract, not a new versioned HTTP error schema.
5. Leave saved snapshots, explicit user-entered rock classification, source values and schema versions untouched. Do not rewrite historical projects or label them newly validated. No structural design-grade adoption is authorized by this change.

## Traceability and acceptance

| ID | Condition and expected behavior | Executable evidence |
|---|---|---|
| R1-C1 | Unsupported complete textures, boundary-adjacent cases and missing density cannot return rock or inferred strengths | `scripts/test-soil-unassessed.ts` direct public parser, immutable error inputs |
| R1-C2 | More unsupported responses than breaker threshold cannot produce analytical substitution, cached success or lock out supported recovery | same script, five failed provider requests then supported and cached result |
| R1-C3 | Supported branches preserve classifications/provenance through JSON; genuine HTTP failures and offline mode retain qualified fallback | same script, supported triads and 503/offline paths |
| R1-C4 | Unsupported evidence cannot cross actual comprehensive site HTTP boundary or persist a project | `scripts/test-soil-unassessed-http.ts`, real loopback server with mocked upstream soil responses and unrelated analytical service fixtures |
| R1-C5 | Incomplete/overlapping/duplicate legacy vectors that previously reached rock now reject explicitly; their provenance remains exercised on supported branches | `scripts/test-data-gateway-regressions.ts` original payload rejection plus separate supported-density fixtures |
| R1-C6 | Existing application checks remain executable without relaxing historical evidence gates | lint/build/benchmarks/smoke/core coverage; logs in `docs/audit/remediation-r1` |

These are implementation/consumer regressions, not independent geotechnical calibration. Original audit reproduction independently documented the classification problem; the accepted behavior is evidence absence/rejection, not a numerical physical reference target. Numerical-reference fixtures for a replacement equation are therefore not introduced because there is no replacement equation.

## Compatibility and operational cost

Previously successful comprehensive site queries can now fail if their effective texture/density is unsupported, including some incomplete-provider profiles whose mixed analytical/provider inputs formerly fell through to rock. This intentionally favors rejection over strength fabrication. Climate-only availability can be affected because the current comprehensive schema is atomic. The UI's existing error path applies; no claim of a new nullable-soil UI workflow is made.

Provider parsing exceptions no longer increment the transport breaker after successful JSON acquisition; actual network/HTTP/JSON decode failures retain breaker treatment. Parser error telemetry and a versioned public unassessed-state schema are follow-up work, not hidden behind an analytical fallback.

Existing saved rock snapshots and generic structural fallback constants are **not** corrected by this containment. They require separate provenance-aware migration/consumer decisions and qualified review. The remaining clay/sand correlations remain unvalidated screening estimates; retaining them is not independent verification of strength.

## Follow-up in priority order

1. Complete R1's explicit unknown-strength schema across gateway, overrides, persistence, reporting and existing-project evidence; define independently reviewed site-evidence requirements. Do not substitute unknown with numeric defaults.
2. R2 shared frost screening policy and Broms applicability/FoS review. No new design frost or safety factor without a qualified basis.
3. R3 canceled half-open trial accounting; R4 invalid-path convergence and actual invocation; then the versioned POA/model/default/CI work packages in the re-verification plan.

## Review and release constraints

Contract review: public success schema unchanged; unsupported success intentionally replaced by rejection; serialized old projects not mutated. Correctness review: no complement-of-texture rock rule remains; transport failover cannot turn rejected evidence into success. Runtime review: repeated HTTP failure, supported recovery, caching and disposable database checks are required. These are internal review passes, not three external specialist endorsements.

No external geotechnical engineer, conformity assessor or independent specialist was engaged in this session. Structural design/construction approval remains outside this evidence. Linux runtime checks do not establish native Windows/macOS/Safari or container acceptance.

## Rollback

Do not re-enable the former rock fallthrough. If production availability is unacceptable, stop adoption/use of the comprehensive soil result and ship a reviewed explicit-unassessed schema; preserve user data and raw evidence. A selective inverse patch is technically possible but would restore the known defect and is not an approved operational rollback. Retest all affected contracts before deploying a successor. Never reset the unrelated desktop/microinverter changes to roll back this work.
