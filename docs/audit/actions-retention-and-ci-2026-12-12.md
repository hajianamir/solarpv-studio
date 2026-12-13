# Actions retention and CI checks — 2026-12-12

Scope: changes relative to `5262cbc0015ea381826abe5f169e050e97921b32`. The cleanup below ran on `main`. CI-1 through CI-4 describe the original checks; CI-5 covers the subsequent browser-scope change. This is a software check, not independent engineering approval. Release remains blocked.

## RET-1 · Apply the ten-day policy without deleting newer work

The first dispatch request was denied by GitHub (HTTP 403). A separate [manual run on main](https://github.com/hajianamir/solarpv-studio/actions/runs/49027233952) ran the workflow merged in [#64](https://github.com/hajianamir/solarpv-studio/pull/64) and succeeded at 21:29:12 UTC. No duplicate dispatch was needed.

| Actions API inventory (UTC) | Before 21:12:20 | Removed | Added | After 21:29:54 |
| --- | ---: | ---: | ---: | ---: |
| Artifacts | 264 | 241 | 0 | 23 |
| Artifact bytes | 26,632,849 | 25,415,439 | 0 | 1,217,410 |
| Workflow runs | 485 | 472 | 1 | 14 |

Compared IDs across every page of the repository's `actions/artifacts` and `actions/runs` endpoints, not just totals. The deleted sets exactly matched the old artifact and eligible run IDs. All removed artifacts belonged to removed runs; every retained artifact kept the same size and parent. The deleted runs were completed (313 successes, 158 failures, one cancellation), older than ten days by both creation and update, with no recent artifact. No active or newer runs were removed. The only new run was the cleanup. At verification the oldest surviving run was created on December 3 at 12:45 UTC, and no items were eligible. All eight dependency caches remained outside the policy.

Deleting a run removes its logs; this is not reversible by reverting code. Artifact bytes are API-reported sizes, not billed usage or a refund of CI minutes. The [workflow](../../.github/workflows/remove-old-artifacts.yml) applies daily at 01:00 UTC; manual dispatch defaults to preview. Disable the workflow to halt future automatic deletions.

## CI-1 · Preserve benchmark coverage and surface actionable failures

[Main run 49024441659](https://github.com/hajianamir/solarpv-studio/actions/runs/49024441659) failed the Node 20/22/24 Linux benchmark step and Windows Node 22 core step. Container, CAD, physics registry/diff, and both direct study jobs passed on that **base revision**. The same failing steps predate the retention change. The signed log download was unavailable and the Checks annotations ended mid-output. They do not establish the hosted exception or a storage failure.

A local counterexample returned synthetic SoilGrids values (10% clay, 50% sand, 40% silt) and HTTP 503 for other providers. The F1-R2 climate metadata check calls `getComprehensiveSiteData`, so a real soil-domain rejection (`SOIL_STRENGTH_UNASSESSED`) aborted the suite before the climate assertion. This reproduces a dependency on live responses, **not** proof that GitHub saw that particular payload. Do not convert unsupported soil to transport fallback.

- `node scripts/run-ci-benchmarks.mjs` opts only the benchmark child out of live providers. `npm run test:gateway` still exercises controlled online responses, malformed inputs and unsupported textures. Production defaults are unchanged. Phase 6 still runs both parts of `test:all` and fetches the historical objects for the audit.
- `node scripts/test-ci-benchmark-diagnostics.mjs` checks the flags, long output, escaping, the end of stderr and real exit statuses. Logs retain full output; annotations retain the end rather than losing it to the 4,096-character limit.
- The workflow check uses SHA-pinned actions, no persisted checkout credentials, and ten-day retention on evidence uploads. `actionlint` and `zizmor --offline --pedantic .github/workflows/` are static checks, not a hosted run.

## CI-2 · Exercise the current browser and access contracts

- Structural help now has related-page buttons. The production browser check visits all buttons and verifies initial focus on Close, both focus-wrap directions, Escape and the F1 guard in focused editors. It checks current localized method text and catalog totals against the catalog, not a stale inverter count. The guidebook is a separate offline-precached chunk; the 1,000,000-byte per-file limit is unchanged. This is not a claim of fewer total startup bytes.
- `ResearchRequestSchema` owns the operation list. The editor needs the portfolio capability, and `ExternalDataReview` needs the separate external-data capability. Without the latter the review button remained disabled even when the service was configured. The editor disables submission on failed or disabled capability responses; example selection does not execute a job or adopt a result.
- Anonymous research execution previously returned 200 where old tests expected 401. `scripts/research-http-contract.ts` exercises token-free HTTP, input rejection, job identity, result binding and opt-in Python SDK replay. Legacy flags do not restrict `/run`. A capability is not a successful runtime probe. The SDK still requires a token and opt-in. `/data/review` still requires opt-in and configured identity; JWT, spoofing, ownership and authentication-before-parsing checks remain on protected routes.
- Frozen files were not rewritten. Git checkout tests with `core.autocrlf=true` and `false` matched the 37 manifest hashes and the original committed bytes. Only upstream CRLF exceptions were excluded from normalization.

## CI-3 · Verify the dependency lock and local suites

`npm audit --audit-level=low` originally failed with five findings including dependent packages. Updating only locked `cross-spawn` (7.1.2), `glob` (14.0.9) and `minimatch` (11.0.12) within existing ranges cleared the findings without forcing a coverage-tool downgrade. `npm ci` and the unchanged npm audit threshold passed. The separate Phase 6 Python advisory script also passed for the base research requirements. These are point-in-time advisory checks, not license or release clearance.

Local results (Linux x64, Node 22.22.3 / npm 10.9.8, Python 3.11.2, bundled Chromium 133 unless specified):

| ID | Check | Observation |
| --- | --- | --- |
| CI-1 | `actionlint` 1.17.1, `zizmor` 1.33.1 offline pedantic, `git diff --check` | PASS. All workflow action references use full SHAs. |
| CI-1 | Benchmark and diagnostic wrappers on Node 20.20.2, 22.22.3 and 24.24.0 | PASS on each with both parent flags set to `true` and the unsupported-soil fetch stub. Each ran 226 core tests. Exit codes 0, 7 and 9, CRLF and bounded escaped annotations checked separately. |
| CI-2 | `npm run test:ui`, `npm run verify:exports` | PASS. 81 layout checks, fa/en, 320–1536px; binary DOCX, XLSX and JSON read-back plus restoration. |
| CI-2 | `scripts/test-phase6-security.ts`, `scripts/test-research-workspace-browser.ts` | PASS. Protected review and project boundaries, process cancellation, capability errors/retry, no implicit submission, saved inputs unchanged. |
| CI-2 | `node --import tsx scripts/verify-research-workspace.ts` | PASS, 15/15 checks. Includes production Chromium regressions, token-free research, protected data comparison and direct pvlib study. All 28 recorded file hashes matched the working tree. |
| CI-2 | `npm run verify:references` | PASS, 21:35:51–21:49:50 UTC. All checks in 12 nested receipts passed, including foundation, UQ and the optional reference adapters. Largest offline JS file: 956,310 bytes. The C1–C3 kernel receipt covers kernels only. |
| CI-2 | Applied, incoherent optics, materials inventory, interval calibration and battery protocol | PASS. Ran the five direct `scripts/test-*.ts` and corresponding production Chromium `*-browser.ts` checks, not five full nested release gates. |
| CI-2 | `test:iranian:benefits`, `test:periodic-irr`, `test:pump:duty`, `test:uq:retirement`, `verify:help` | PASS after fixing the bilingual pump help regression. The policy is now in Inputs; the method check distinguishes the legacy heuristic from the explicit energy calculation. Rerun kept all 869 Decimal cases, 18 exact-expression witnesses and 59 invalid settings cases. |
| CI-3 | `npm run test:dependencies`, `npm run lint`, `npm run build` | PASS. ESLint reported 90 warnings, no errors; the two changed source files passed `--max-warnings=0`. Main JS: 956,298 bytes; guidebook: 296,847 bytes, listed in `dist/sw.js`. |
| CI-3 | `npm test`, `test:smoke`, `test:gateway`, `test:coverage` | PASS. 226 core tests, 5 in-memory smoke scenarios, 24 gateway checks. Core-only c8: 91.84% statements/lines, 67.44% branches, 76.56% functions. Tests and coverage ran with provider access disabled; gateway tests used controlled responses. The retired unverified bifacial target remains WARN. |

The first `verify:references` attempts exposed the 200/401 mismatch and the disabled review button above. The clean-install rerun used the science-B and separate reference Python environments from [foundation acceptance](../../.github/workflows/foundation-acceptance.yml), with `REAL_INTERNET=false VITE_REAL_INTERNET=false OPENBLAS_NUM_THREADS=1 BROWSER_TEST_TIMEOUT_MS=360000`. The aggregate source-stability check passed. Recomputed all 324 `fileSha256` entries (222 distinct files) in that isolated run without a mismatch. Its F0/F1 guide predates the documentation correction. These hashes describe the original verification, not the later browser-scope changes. Both aggregate checks wrote to disposable copies, not the repository's historical receipts.

## CI-4 · Keep unresolved gates visible

**Direct expression check — PASS.** On Node 20, `PHYSICS_DIFF_BASE=5262cbc0015ea381826abe5f169e050e97921b32 node --import tsx scripts/verify-physics-reference-gate.ts` ran the 354 registered fixtures and sensitivity checks. No engine expressions changed relative to this branch base. This is not the historical M02 comparison.

**Historical M02 audit — FAIL.** With both historical Git objects available, `node scripts/ci-command.mjs npm run test:audit` reached `scripts/test-m02-rebuild.ts` and exited 1. Both `53d382174fe660313d8a2bae9d1cec2e30705b64` and `935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b` produced the same 156 missing expression IDs, not 312. There were no stale registrations. The bounded annotation included the missing count and affected files. Run `node --import tsx scripts/report-m02-expression-inventory.ts` for the exact IDs and lines. The inventory alone does not execute or pass the gate.

| Engine file | Missing |
| --- | ---: |
| `equipmentCatalogData.ts` | 44 |
| `geotech/bromsMethod.ts` | 42 |
| `geotech/foundationRecommendation.ts` | 24 |
| `core/thermalDerate.ts` | 16 |
| `pvEngineAdvanced.ts` | 15 |
| `environmentalAgingEngine.ts` | 7 |
| `protectionBomEngine.ts` | 4 |
| `harmonicsEngine.ts` | 3 |
| `structuralEngine.ts` | 1 |

The historical comparison covers earlier engine changes outside this patch. Of the missing IDs, 73 have a module owner and 26 have nested Broms owners. The existing gate requires directly exported function ownership, independently sourced expectations, exact-node execution and a distinguishable mutation. This needs a separate engineering evidence review, including manufacturer sources for catalog claims. The diagnostic names affected files; no thresholds, historical bases, engine formulas or fixture assertions were changed.

**Hosted follow-up on `eb124fd`.** In [PR CI run 49037157671](https://github.com/hajianamir/solarpv-studio/actions/runs/49037157671) the Linux benchmark steps on Node 20, 22 and 24 and the Windows core regressions passed. All three Linux jobs later failed at M02 with the same `[156, 156]` counts as the local audit. These are observations for the earlier revision only.

**Other evidence limits.** `test:cad:independent` passed 61 DXF/geometry cases and rejected 10 negative cases with ezdxf 1.4.3, Shapely 2.1.2 and GEOS 3.13.1. `test:cad:evidence-review` passed as an advisory inventory only: 56 expressions in its separate CAD comparison still lack independent records. The Phase 6 license inventories ran; root licensing and benchmark rights remain review items.

**Not run locally:** Windows or the standalone Docker check. This Linux workspace has no Docker runtime.

## CI-5 · Browser targets (2026-12-12)

[Operating-platform acceptance](../../.github/workflows/operating-platforms.yml) now targets Chromium on Windows and Linux only. At the owner’s request, neither native Safari nor Playwright WebKit on macOS is a test or release requirement. Earlier `NotReadableError` results on the native 24-byte disk probe remain historical failures, not passes. No application file-handling logic changed.

- Compared the workflow against `eb124fd`: both Chromium jobs retain their test steps, check names, PDF and platform artifacts, and ten-day retention. `actionlint` and `zizmor --offline --pedantic` passed. The local review batch and npm scripts no longer run a native driver.
- Linux Chromium 133: `test:operating:browser` passed all three modes with advanced and operational PDF read-back. `test:physical:browser` passed six research operations, archive disk import, cancellation and invalidation. The UI suite passed 81 layout checks.
- `test:foundation` checked the live capability-audit response: owner licensing, Windows execution and independent field data remain external requirements. The Phase 6 receipt still reports `blocked_license_review` and `fieldValidation: false`.

## Handoff

Require fresh hosted checks on the proposed revision. Do not merge on the basis of local component checks. No project migration or change to numerical or financial adoption rules is involved. For rollback, revert the affected code, tests and workflow settings together, reinstall the selected lockfile and repeat the applicable checks. Do not restore a vulnerable dependency or waive authentication, browser, advisory or reference checks to obtain a pass.
