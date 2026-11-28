# Full-system review — first bounded campaign

Audit date2026-11-03. Branch `arena/dac8b35f-solarpv-studio`;Git HEAD `7fac7ec064b7c5a769f463b548f4209d588d70a5` plus preserved working-tree changes. **This is not a completed12-hour/exhaustive audit.** No elapsed12-hour execution,independent auditor approval,commercial-tool equivalence or engineering certification is claimed.

**Implementation: PARTIAL** (one confirmed harness defect corrected;whole-project audit remains open). **Verification: PARTIAL. Release: BLOCKED.** Nothing committed,pushed or merged.

## Executive findings

1. **Confirmed MEDIUM defect corrected:** the newly added allocation-capacity evidence guard missed explicit constructor rebinding through destructuring,updates,loop targets and TypeScript import-equals syntax. A failing regression reproduced the omission before the fix. The guard now rejects these forms,while unrelated reads/property names remain accepted. All prior sensitivity/owner/visit/error controls and both historical gates still pass. No new exemption or baseline tolerance change.
2. **No production numerical code changed in this campaign.** Hashes of `kimberSeries.ts` and `singleDiodeModel.ts` still match the preceding M02 evidence receipts. Existing extracted helpers and exact binary-rain/replay policy are preserved. Fresh bounded component comparisons did not justify tuning numerical output to another model.
3. **External-evidence gaps remain:** licensed normative standards review,matched commercial reference projects,field/manufacturer evidence,native Safari/Windows,Docker runtime,and exact-head remote/independent execution are not discharged by local regression success.
4. **Deep optional scientific wrappers remain unestablished:** separate reference runtime missing;two long aggregate chains timed out at480seconds and a subsequent repetitive wrapper was interrupted. Direct supported numerical tests pass after installing the documented optional PyBaMM runtime. Missing PV ICE/tmm tests remain blocked,not skipped green.

Details and reproductions: [findings register](full-system-findings.md). Reference applicability/model distinctions: [primary-source review](full-system-reference-review.md). Acceptance plan: [campaign plan](full-system-review-plan.md).

## Scope and review method

Internal three-pass review: contracts/compatibility,correctness/evidence safety,runtime/delivery. Inspected the recent M02 helper/codec/mutation/error/fixture changes,shared thermal/geometry/electrical and explicit-diode boundaries,reference/operational adoption contracts,package scripts and CI orchestration. Executed selected broad automated suites across engineering,Python/API/workflows,persistence/authentication,reports,CAD and real Chromium. This is NOT a line-by-line review of every module.

Measured source inventory:103engine files/39,585lines;60study files/5,979lines;52component files/24,045lines;68service Python/source files/8,129lines;4server-subdirectory files/263lines. Counts are navigation context,not coverage,and exclude root server and other source directories. The full application is larger than this selected inventory.

The selected batch ledgers contain52distinct directly attempted package commands:45have a final exit0after applicable prerequisite/history reruns;7are blocked,timeout or interrupted. This count excludes core/build/historical-gate commands run separately and does not count nested commands as independent direct runs. Initial missing-package attempts are preserved separately,not hidden. Passing exits were followed by inspection of assertions/scope/warnings. A machine command inventory also records NOT_DIRECTLY_RUN;transitive invocation alone is not a new independent validation.

## Fresh independent component comparisons

Generated without importing application code using pinned pvlib0.13.1,Pandas2.3.3,NumPy2.2.6,SciPy1.15.3:

| Component | Fresh domain | Observed result | Qualification |
|---|---|---|---|
| Simplified solar position vs geometric SPA |2160points;exact/near poles,9latitudes,5longitudes,4seasonal dates,4UTC times,years2000/2026/2050 | Max3Ddirection separation**0.014400175512969784°**;max zenith difference0.014206670230791474°;max circular azimuth difference0.07210977013573938°;0budget failures | Existing approximation budget0.1°;NOT SPA's own±.0003°claim. Direction comparison handles azimuth singularities;no atmospheric-refraction comparison. |
| Explicit De Soto reference diode vs pvlibLambertW |96circuits;50/200/1000/1400W/m²,−20/25/60/85°C,1/20/100series modules,Rs0/.3Ω |0numerical-budget failures;max absolute Voc delta3.180775820510462e−8V;Pmp delta4.511093720793724e−10W | Explicit synthetic parameters,not manufacturer extraction. Mixed1e−5absolute(quantity units)+1e−8relative comparison budget;bounded-method agreement,not field accuracy. |
| CAD DXF + GEOS |61cases;actual generated artifacts plus10invalid artifact/geometry/accounting controls | PASS;ezdxf1.4.3,Shapely2.1.2,GEOS3.13.1 | Independent read-back/geometry/accounting;not proof of optimal packing,structural design,policy clearance or conformity. |

Corpus SHA256 and maxima: `full-system-evidence/fresh-components.json`. The full generated corpus stays ignored cache;its independent generator is retained for deterministic regeneration. No installed/executed PVsyst,PV*SOL or SAM binary comparison took place. Research compares published model definitions and highlights weather/time-step/thermal/version differences;it does not substitute vendor names for evidence.

## Executed verification by acceptance criterion

| Criterion | Commands/evidence | Result and limits |
|---|---|---|
| FS01 compatibility/contracts |accepted-audit,gateway,recovery,study:workflow,research:api,rate-limit,source-invariants,engine-claims,ACretirement,F04,exports,PDF,foundation,portfolio,advanced dispatch | PASS;actual isolated worker/workflow cases and artifact reads,not external deployment/security certification. Study contract matrix reports8192contracts,4352rejected,16actual runtime cases,3824contract-only;not8192numerical simulations. |
| FS02 numerical/financial |phase1/2/3,operational energy/study,operating dispatch,pump duty,UQcontract/metrics/worker/archive,physical API | PASS after restoring exact historical Git objects. Full-year/leap-year synthetic accounting,adoption/immutability/cancellation and numerical-boundary assertions remain qualified. |
| FS02 Python/scientific |study:python;physical:python;test:audit:thermal;direct seven-module scientific-kernel unittest | PASS:158study tests,15physical tests plus mutation witnesses,thermal tests,and98supported kernel tests. These test counts overlap some nested suites and must not be summed as independent domains. |
| FS03 evidence gate |both explicit historical bases;all342registered fixture checks;strict error/codec controls;136Kimber/126diode exact equivalence cases | PASS:35changed expressions vs53d3821and63vs935b01a;0missing/0stale. Hardened eligibility regression now passes. No baseline/import/owner/visit/oversizing exemption. |
| FS04 browser/product |browser,UI,remaining,phase1:browser,Kimber browser,browser download,CADbrowser | All7selected Chromium commands PASS,including cold-offline/service-worker,localized/responsive UI,persistence/import/export,real Worker and downloads. This is real Chromium but not native Safari,Windows or a complete accessibility/conformance audit. Some online flows intentionally use synthetic mocked weather. |
| FS04 core/delivery |lint,build,npm test,smoke,coverage,dependencies,skills | PASS;lint93warnings/0errors retained. Smoke is in-memory integration;coverage configured core scope only. Stored unverified bifacial target WARN remains,not newly validated. npm ci reports0known vulnerabilities at that run;not a security guarantee. |
| FS05 authoritative research |IECpublisher catalogs,NREL/NLRtechnical/vendor docs,PVsyst/PV*SOLhelp,Sandia model-comparison material,pinned pvlib/ECMAScript source | Public-method/edition review performed. Full licensed normative access,project applicability and commercial execution remain unavailable. See separate source register and explicit exclusions. |
| FS06 corrective work |failing/passing rebinding regression,historical gates,final types/build,diff check | Harness-only correction;no numerical/persistence migration. Original failure and all rerun logs retained. |

## Failed attempts,blocked prerequisites and remaining work

- **Initial sandbox prerequisites:** ignored node_modules/venv/cache did not persist and clone was shallow. First attempts failed with tsx/NumPy missing. Installed via npm ci and pinned study/CAD/science-Brequirements in isolated venv;fetched trusted origin history without switching branches. Exact historical phase1/2/3reruns pass. No substitute HEADbaseline or skipped assertion.
- **Reference adapters:** `PVLIB_REFERENCE_PYTHON` separate optional environment not configured. `verify:references`fails and `verify:applied`fails its transitive prerequisite. Applied numerical/TS steps pass;its initial browser attempt times out waiting for the research tab. The same unmodified browser test passes in an isolated rerun after the final production build (`applied-browser-isolated.txt`). This establishes the rerun,not a proven cause of the earlier timeout. Aggregate gate is not accepted as complete.
- **Scientific aggregate wrappers:** B/D480sbudget timeouts retain partial logs;first Bnumerical attempt lacked optional PyBaMM,then direct science-Bpasses after installation. Stefan interrupted before completion. Direct isolated science-Bandscience-Dproduction Chromium tests pass after provisioning/final build (`science-b-browser-isolated.txt`,`science-d-browser-isolated.txt`);they do not replace the timed-out aggregate gate. Remaining spatial/optics/inventory/coupling/calibration/battery aggregate wrappers NOT_RUN. Original supported+optional combined kernel attempt ran110tests with12errors from missing PV ICE/tmm;separate supported98test rerun passes. Do not advertise the combined attempt as passing.
- **Docker:** executed test fails at missing binary ENOENT;standalone production image not validated.
- **Native Safari:** executed platform preflight exits2on Linux;macOS+safaridriver needed. Prior native disk-access blocker remains unresolved;Chromium does not replace it.
- **Windows/external services/commercial tools:** NOT_RUN. Exact-head remote CI and independent F19annual-worker acceptance NOT_RUN. No push/PR/merge performed.
- **Standards/field:** authorized normative access and engineer review,qualified site/equipment evidence,matched commercial project inputs/outputs and measured validation remain open. Do not convert unvalidated thermal mounting assumptions into vendor-validated coefficients.

Next campaign should provision the separate pinned reference environment and native/container infrastructure,then run the unresolved aggregate gates with their supported long timeouts and nonduplicated scheduling. It should expand manual review to structural/geotechnical,protection/grid-code/storage and jurisdiction/tariff applicability with authorized references. Nothing in this tranche establishes those domains comprehensively correct.

## Evidence,provenance and preservation

`full-system-evidence/` contains per-command logs,batch ledgers,failed first attempts,source counts,environment/package versions,independent comparison statistics,generated local gate snapshots and final hashed receipt. The sandbox runtime clock differs from the session date:both are recorded;do not use those timestamps as certification chronology. Durations and hashes identify observations.

Nine previously clean tracked historical gate reports were rewritten by aggregate verification tools. Their new local outputs are saved under `generated-gates/`;the original historical snapshots were restored rather than overwritten. No inherited dirty source/document work was reset. Prior M02receipts remain historical;the new receipt identifies current harness changes.

## Reproduction and rollback

```sh
npm ci
python -m venv .cache/full-review-venv
.cache/full-review-venv/bin/pip install -r services/pvlib_study/requirements.txt -r scripts/cad_reference/requirements.txt -r services/pvlib_research/requirements-science-b.txt
# Historical-baseline checks require a full trusted-origin clone.
PATH="$PWD/.cache/full-review-venv/bin:$PATH" PVLIB_PYTHON="$PWD/.cache/full-review-venv/bin/python" python scripts/run-full-review.py engineering
# Other selected batches: contracts,browser,history,science-leaves.
# science includes very long transitive wrappers and optional missing runtimes.
.cache/full-review-venv/bin/python scripts/full-review-component-oracle.py > .cache/full-review-components.json
npx tsx scripts/test-full-review-components.ts .cache/full-review-components.json
PHYSICS_DIFF_BASE=53d382174fe660313d8a2bae9d1cec2e30705b64 npm run verify:physics-reference-gate
PHYSICS_DIFF_BASE=935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b npm run verify:physics-reference-gate
```

Do not run all browser/aggregate batches concurrently on shared ports/output paths for release evidence. The applied-browser first attempt timed out while production build/output work overlapped;an isolated rerun passed,but the causal explanation is not proven. This campaign's parallel batches were selected with distinct top-level browser ports;long nested chains still repeat work and some exceeded its time budget. Reproduction scripts preserve later attempts instead of overwriting earlier logs.

Rollback only the new scanner/test hunks if a supported target form is incorrectly rejected,then add a minimized regression and rerun both historical gates. Restoring the known omission is not an acceptance workaround. New audit/generator files are evidence/test-only;no user schema or data rollback is needed. Preserve all earlier M02production changes and evidence unless separately authorized.
