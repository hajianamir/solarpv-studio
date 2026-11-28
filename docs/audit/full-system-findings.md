# Full-system findings register —2026-11-03

Review context: local author review of HEAD7fac7ec plus preserved M02 working tree. Not independent external audit. Statuses below distinguish confirmed defects from unavailable evidence and bounded model differences.

## FS-F01 — MEDIUM — capacity-strategy eligibility missed explicit constructor rebinding (CORRECTED)

Owner: `scripts/verify-physics-reference-gate.ts#mutateArrayBufferByteCapacity`;consumer: opt-in independent-reference fixture gate. Production PV numerical code is not affected.

Contract: strategy is restricted to the native fixed ArrayBuffer resource boundary and must reject locally shadowed/explicitly rebound constructor syntax. Old scanner recognized simple assignment declarations/properties but not destructuring assignment patterns,update operators,for-in/of assignment targets or TypeScript import-equals bindings. Reproduction: prepend `({ArrayBuffer}=globalThis);` to the controlled function and assert static mutation eligibility throws. Old helper did not throw (`capacity-rebinding-before.txt`). This reproduction proves a guard omission,not an exploited production-security vulnerability or an observed incorrect Kimber baseline.

Correction: recursively inspect actual assignment targets (including nested patterns/default/rest),updates and loop targets;reject import-equals binding. Do not reject unrelated reads/object property names. Eight negative syntax cases plus three positive unrelated-read/property controls supplement all prior eligibility/visit/baseline/oversizing controls (`capacity-rebinding-after.txt`). Both historical gates still PASS342registered checks;no exception/owner/visit/sensitivity exemption or arithmetic/schema change. Static scanning is NOT complete global-integrity analysis: dynamic global aliases/eval/Reflect writes or hostile dependencies are not proven safe by this helper.

Rollback: selective inverse of only the target-scanner/test hunk,not the prior M02 work;this reinstates the known omission and therefore must not be used to grant gate acceptance. If a false-positive target form is found,add a minimal regression and narrow its syntax treatment. No persisted-data migration.

## FS-F02 — HIGH acceptance gap — normative standards and licensed whole-tool comparisons (OPEN)

Public IEC publisher metadata and commercial vendor methods are available;licensed full standard texts,jurisdiction/project equipment applicability,and matched PVsyst/PV*SOL executable reference projects are not. Numerical agreement with pvlib is not a substitute. Stop: no standards conformity,whole-tool equivalence,field accuracy,bankability or release eligibility claims. Required followup: authorized normative text/edition register,qualified engineer applicability review,matched weather/module/inverter/shading/time-resolution cases and reproducible external outputs. See primary-reference review.

## FS-F03 — HIGH release evidence gap — final runtime/platform gates (BLOCKED)

Docker test actually fails at `docker version`:binary unavailable (ENOENT). Native Safari test explicitly exits2on Linux;Windows native not executed. Chromium UI/worker/download passes do not discharge those gates. Exact-head remote CI and independent F19annual-worker execution are not supplied by this local review. Required environments/independent operator remain necessary. Do not replace native tests with mocks or relabel author reruns independent.

## FS-F04 — MEDIUM verification gap — deep optional scientific aggregate gates (PARTIAL/BLOCKED)

First reference-model wrapper fails because separate `PVLIB_REFERENCE_PYTHON` is unconfigured. Applied wrapper passes its own numerical/TS steps but fails the reference-model prerequisite;its browser attempt also timed out. An isolated rerun after final build passes unchanged;no proven causal attribution or waiver. Science-B initially reports missing PyBaMM;installing exact optional requirements makes the direct actual science-B test PASS. Deep B/Dwrappers expand through portfolio/foundation/UQ/browser dependency chains and exceeded the campaign's480sper-wrapper budget;their unfinished/timeout status is NOT a proven app defect and NOT a PASS. Stefan wrapper interrupted deliberately rather than running the same long transitive chain again. Direct isolated B/Dproduction Chromium reruns pass;remaining aggregate wrappers NOT_RUN. Run direct leaf tests separately and retain full aggregate gates as unmet;do not change their assertions or call graphs to manufacture green.

## FS-F05 — LOW evidence provenance — sandbox prerequisites and wall clock (DOCUMENTED)

Fresh sandbox did not retain node_modules/previous ignored venv/cache/history. Initial commands failed (tsx/NumPy missing/shallow historical baseline);npm ci,pinned isolated Python install and trusted-origin unshallow restored prerequisites. Original attempts retained. Runtime wall clock says2026-11-28while session audit date is2026-11-03: record both and use durations/artifact hashes,not timestamps as acceptance chronology. No system clock modification.

## FS-O01 — bounded model differences,NOT confirmed defects

Fresh2160geometric solar cases vs pvlibSPA max3Ddirection separation0.014400175512969784deg (within predeclared existing simplified-model0.1degree budget,NOT SPA's own±.0003degree claim). Fresh96explicit diode cases vs pvlibLambertW pass declared absolute+relative numerical budgets. Mounting +14/+6.5Cscreening offsets remain unvalidated;PVsyst Ucoefficients are not a drop-in replacement. No production tuning is justified by these results. Retired unverified bifacial stored-target WARN remains unresolved qualification,not new field evidence.
