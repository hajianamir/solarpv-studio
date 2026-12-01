# R1 remediation — unsupported soil strength containment

## Scope and state

Execution date: **2026-11-03 UTC**, per session date. Sandbox-generated log timestamps reflect its separate clock. Working branch: `arena/891417ee-solarpv-studio`; starting HEAD: `319dc3373bf2a92dcfc73c827791996128c4a46d`.

This is the first priority-ordered implementation increment, not completion of the entire audit remediation program. The acceptance IDs are defined in **ADR-046**, including authoritative owners, boundary contracts, compatibility cost, follow-up and rollback constraints.

- **Containment implementation: IMPLEMENTED.** Unsupported texture-to-strength inference no longer assigns rock or numeric strengths. Provider evidence parsing is outside transport failover; repeated unsupported responses do not generate cached analytical success or open the transport breaker.
- **Containment verification: VERIFIED_WITHIN_SCOPE.** R1-C1…C6 have direct parser, mocked provider, real application HTTP boundary, recovery/cache, legacy-vector and application regression evidence below.
- **Full R1 work package: PARTIAL.** An explicit nullable/unknown-strength success schema, existing-project evidence migration and complete foundation/report consumer adoption controls remain open.
- **Release: NOT_ASSESSED.** This is not structural design approval, independent specialist acceptance or a release authorization.

No external specialist was engaged. Internal contract, engineering-safety and runtime review passes are documented in ADR-046; they must not be represented as independent reviews. No numerical correlation was invented or calibrated. Modernization here is targeted: an explicit typed domain error, immutable diagnostic data, discriminated transport-result union, unknown raw payload boundary, structuredClone test fixtures and executable failure/recovery contracts. No broad unrelated rewrite or dependency upgrade was performed.

## Changes and consumer consequences

1. `src/engine/dataGateway/soilDataProvider.ts`: replace only unsupported complement-of-texture rock assignment with `UnsupportedSoilTextureError`; retain normalized texture/density for diagnosis, not numeric strength. The error code is `SOIL_STRENGTH_UNASSESSED`; assessment is `unassessed`.
2. Parse fetched soil evidence after network/HTTP/JSON acquisition and failover, before cache insertion. Actual transport/HTTP/JSON-decode failure retains the estimated fallback. Unsupported valid evidence rejects instead of falling back. This prevents a fourth repeated rejected texture from succeeding merely because a breaker has opened.
3. Comprehensive gateway rejects rather than manufacturing `ClimateCity` strengths. Existing server handler returns no-store HTTP 502 with `ok:false`, no city/soil payload. There is no new public HTTP error schema or server-source change in this increment.
4. `scripts/test-soil-unassessed.ts`: unsupported and supported branch boundaries; missing density; immutable diagnostics; repeated failure beyond breaker threshold; same-site supported recovery and cache; JSON provenance; qualified transport/offline fallback.
5. `scripts/test-soil-unassessed-http.ts`: actual application HTTP and provider acquisition/parser with mocked upstream SoilGrids; unrelated climate/structural services use analytical test fixtures. Four rejected requests, subsequent supported recovery, no published city on failure and exact initialized disposable-database byte preservation.
6. Existing gateway regression vectors are retained. Four original incomplete/overlapping/duplicate payloads now explicitly assert rejection instead of their former accidental rock success; additional supported-density variants still assert their original provenance contracts. This is an intentional behavior change, not deletion of difficult vectors.
7. `npm run test:gateway` runs both new suites before the existing suite. Existing CI jobs already invoke this command (ci.yml); no remote execution is claimed.

**Availability consequence:** some comprehensive site queries that previously succeeded now fail explicitly, including unsupported mixed analytical/provider profiles. Existing user snapshots are not rewritten. Explicit user-entered rock/site values, generic structural defaults and the remaining empirical clay/sand correlations are unchanged and are not newly validated. A schema that lets climate succeed while soil remains explicitly unknown is follow-up work, not silently emulated by assigning zeros/default strengths.

## Executed verification

Final acceptance uses `gateway-accepted-{1,2,3}.txt` and `*-accepted.txt`. All final commands exited zero; `exits.txt` also preserves earlier unsuccessful attempts.

| Acceptance / check | Command and result | Evidence class and limits |
|---|---|---|
| R1-C1, C2, C3 | New direct/provider suite via `npm run test:gateway`, three separate processes PASS | Internal regressions and mocked external provider responses; not site geotechnical calibration |
| R1-C4 | New real HTTP suite via same command, three separate processes PASS | Actual server/facade/provider-parser boundary, mocked SoilGrids and unrelated services; disposable initialized DB bytes unchanged |
| R1-C5 | Existing gateway suite via same command, 24/24 PASS in each of three final runs, plus explicit original-vector rejection assertions | Mocked provider/Redis and lifecycle regressions; no live provider or Redis server validation |
| R1-C6 types + ESLint | `npm run lint` PASS | Client/Node type checks; ESLint 0 errors, 93 warnings retained |
| R1-C6 build | `npm run build` PASS | Current working-tree production build, not native packaging/container certification |
| R1-C6 benchmark regressions | `npm test` exit 0 | Executable regressions PASS; existing stored-target bifacial WARN remains, not resolved or tuned |
| R1-C6 smoke | `npm run test:smoke` PASS, 5/5 | In-memory integration, not browser E2E |
| R1-C6 core coverage | `npm run test:coverage` PASS | Existing core-only coverage selection; not coverage of the entire app or new provider tests |
| Patch whitespace | `git diff --check` PASS | Does not establish runtime correctness |

Environment: Linux, Node 22.22.3, installed repository dependencies. Gateway command uses `REAL_INTERNET=true` and removes `VITE_REAL_INTERNET` so mocked provider calls execute. New HTTP test rejects unexpected remote hosts; no live SoilGrids/weather acquisition is part of the acceptance. Application checks ran against the current dirty tree, which includes pre-existing desktop/microinverter work; this is **not** a clean checkout/install of the eventual selective commit. Those pre-existing changes were not reset, reformatted or included in this remediation commit.

The original audit's base/current reproduction demonstrated the unsafe 350 kPa assignment. The new regression's first run failed at module linking because the new typed error did not yet exist (`red-before.txt`). That is not claimed as an executed pre-fix behavioral assertion; the earlier audit reproduction supplies the behavioral baseline.

### Failure history, preserved rather than overwritten

- `first-after.txt`: test compared JSON-restored provenance with a live object containing optional undefined keys. Corrected to assert serialized classifications, strengths, provenance source/value; no application relaxation.
- `gateway-before-update.txt`: existing incomplete-profile fixture now correctly fails closed. Original vectors were kept as explicit rejection assertions, and separate supported-density vectors retain provenance assertions.
- `lint.txt`: new test's unknown error needed an asserted type guard; corrected without any production type escape. `lint-final.txt` and final acceptance lint passed.
- `gateway-with-http-{1,2,3}.txt`: mistaken test assumption that no database file exists after server startup. Server initializes a disposable DB. Corrected to preserve/compare exact initialized bytes before/after gateway requests, a stronger mutation check than counting a particular project ID. No server implementation change.
- Earlier successful gateway logs without the HTTP test are retained but final acceptance relies on the final command containing all three suites.

## Required follow-up and stopped claims

Priority remains:

1. **Finish R1:** explicitly represent unassessed strength across city/override/storage/report interfaces; inventory old provider-derived rock snapshots; define a non-destructive provenance-aware migration and qualified site-evidence requirements. Do not interpret legacy numeric values as measured facts or use a generic default for unknown strength.
2. **R2:** shared frost screening policy and Broms applicability/FoS review with an approved basis. No new frost value or factor is introduced here.
3. **R3/R4:** fix canceled half-open trials and invalid-input convergence, each with maintained regressions and actual consumer invocation checks.
4. Continue versioned POA, model evidence, runtime default policy, telemetry and CI receipt work from the audit plan.

Heavy independent physics-reference/receipt-writing gates, browser/UI suites, native Windows/macOS/Safari, container runtime, field comparisons and conformity assessment were **NOT_RUN for this increment**. There is no replacement physics equation to qualify; external numerical strength calibration remains absent, and unknown cases reject. These omissions prevent broader model/platform/release claims. Run all applicable additional gates when changing those contracts, numerical models or release eligibility; a component PASS cannot waive them.

## Preservation and Git delivery

Only this increment's source, tests, ADR, changelog entry, gateway command and evidence are selected for commit. Existing desktop/microinverter changes remain in the working tree. Partial staging of the two already-dirty files (`package.json` and `CHANGELOG.md`) excludes their unrelated prior edits. The commit stays on the assigned session branch; direct commits to `main`, branch switches, pushes and merges are not performed.

New terminal logs have trailing whitespace and excess terminal blank lines normalized for patch hygiene; no result or diagnostic lines were removed. The evidence manifest provides SHA256 file identity; it is reproducibility metadata, not independent approval. The per-file preservation check identifies the only pre-existing files touched during this increment: soil provider, gateway regressions, package command and changelog. See ADR-046 for the non-regressive rollback policy: do not restore the unsafe rock fallthrough.
