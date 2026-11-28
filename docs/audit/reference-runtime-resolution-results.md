# Reference-runtime resolution results

Session date: 2026-11-03. Sandbox-generated runtime timestamps report 2026-11-28; these are retained verbatim as clock observations, not a correction of the authoritative session date. Use elapsed durations and content hashes for execution identity/order. Branch: `arena/dac8b35f-solarpv-studio`, base `7fac7ec064b7c5a769f463b548f4209d588d70a5`; inherited uncommitted numerical/audit work remains present. No commit, push, merge or release performed.

## Acceptance status

| Criterion | Observed result | Qualification |
|---|---|---|
| RR01 separate reference runtime | PASS | Exact core14/reference201 pinned distributions verified in distinct virtualenvs; reference pip check PASS; actual36reference/material tests PASS in23.672s. Wrong-environment negative control rejected. |
| RR02 original science-B | PASS | Original `npm run verify:science-b`, exit0,468.65s receipt; all6top-level child checks pass. No assertion, inner timeout or production numeric changes in this tranche. |
| RR02 original science-D | PASS | Original `npm run verify:science-d`, exit0,534.93s receipt; all original child checks pass. |
| RR03 original references aggregate | PASS | Original `npm run verify:references`, exit0,607.55s; explicit optional interpreter, original full nested graph. |
| RR03 original applied aggregate | PASS | Original `npm run verify:applied`, exit0,609.41s, including the original nested reference/science/browser graph. |
| RR04 executable independent-engine comparison | PASS within boundary | Compiled SSC303/PySAM7.1.0,3×8760 synthetic samples matched at V5electrical boundary; NOT SAM desktop,whole-system/thermal,commercial-tool or field equivalence. |
| RR04 normative standards | OPEN | Public catalog/authorized preview scope research only; no full licensed normative assessment. |
| RR04 field evidence | CANDIDATE ONLY | Two public480row measured datasets acquired,immutable sources/hash verification; calibration/time/boundary dossier missing, no guessed accuracy scores. |
| RR05 independent acceptance | OPEN | Explicit evidence/operator handoff prepared; this author's execution does not meet independence. |

The earlier480second outer-budget timeouts are superseded by actual unchanged aggregate executions,not replaced by direct-test results. Science-D takes longer than that old budget even on this serial rerun. Do not claim a proven single cause for historical timing: environment provisioning,host load and the nested process graph differ. Original verifier sources and their subprocess assertions/timeouts were not weakened. New runner permits14400seconds per top-level command and records attempts,interpreter paths,exit codes and process-group cleanup on timeout. It does not declare field or release acceptance from exit0.

## Reproduce

Install the repository's existing core and optional lockfiles in **separate** virtualenvs (never unpin to get green):

```sh
python3 -m venv .cache/full-review-venv
.cache/full-review-venv/bin/pip install -r services/pvlib_study/requirements.txt
python3 -m venv .cache/reference-env
.cache/reference-env/bin/pip install -r services/pvlib_research/requirements-references.lock.txt
python scripts/verify-reference-environments.py
.cache/reference-env/bin/python -m pip check
python scripts/acquire_reference_data.py
python scripts/run-reference-resolution.py verify:science-b verify:science-d verify:references verify:applied
```

The actual provisioned environments/freezes/install logs are retained in `reference-resolution-evidence/`. Browser-capable gate prerequisites (npm dependencies,browser/runtime libraries and built assets) still apply;do not run overlapping graph/build/browser gates. The runner sets explicit `PVLIB_PYTHON`and `PVLIB_REFERENCE_PYTHON`and disables telemetry/provider Internet workflows;it does not install dependencies or silently fall back to core Python.

For executable SSC comparison:

```sh
python3 -m venv .cache/sam-reference-env
.cache/sam-reference-env/bin/pip install NREL-PySAM==7.1.0
.cache/full-review-venv/bin/python scripts/test-sam-ssc-comparison.py \
  --sam-python .cache/sam-reference-env/bin/python \
  --output docs/audit/reference-resolution-evidence/sam-ssc-comparison.json
```

Three8760hour horizontal,diffuse-only,UTCmidpoint synthetic cases cover low light,nominal operation,night and clipping (2555clipped samples in high-loading case). Zero per-sample comparison failures with declared absolute1e-5W+relative1e-9budget;largest DCdifference3.638e-12W,ACdifference1.819e-12W and POAdifference2.274e-13W/m². Actual SSCFuentes temperatures are explicitly supplied to the app,isolating electrical arithmetic. Native app SAPMand SSCV8outputs are separately reported as model differences,not errors or equal formulations. Input hashes include effective SSCsettings/defaults;actual library hash/version and pinned SSCsource constants are recorded. No manufacturer calibration or measured weather is implied. Initial schema-key error remains in `sam-ssc-comparison-attempt1.txt`;corrected full execution passes.

## Preservation and regression

- Frozen37file reference corpus SHAverification PASS;example regeneration produced no tracked example drift. No tolerance/safety/research-adoption flags changed.
- Full lint,core,smoke,coverage and final standalone production build commands all exit0;logs retained. Final build ran after all aggregate/browser graphs exited,not concurrently.
- Gates write timestamped/hash-linked tracked audit reports. Historical before-records and intermediate science-B outputs are preserved under `reference-resolution-evidence/historical-before/`and `gates-after-science-b/`;a final drift/index receipt will identify refreshed outputs. These are refreshes,not historical approvals or authenticated signatures.
- Prior sealed `full-system-evidence/receipt.json`is not rewritten. Earlier report's missing-reference/timeouts describe its earlier run;this result document supplies the superseding bounded evidence without claiming the earlier twelve-hour audit scope was completed.

## Still blocked

See [external acceptance handoff](external-acceptance-handoff.md) for licensed-standard access/applicability,Windows/vendor-supported commercial execution,qualified field measurement campaign,and genuinely independent reviewer/operator inputs. Native Safari,Docker/platform qualification and exact-head remote CIremain distinct outstanding obligations from the prior campaign. Research/software readiness is not electrical/safety approval. Release remains BLOCKED;no self-issued certification or independent acceptance.

Rollback for new tooling:remove only the newly added resolution scripts/public candidate dataset/report artifacts if defective;retain failed logs and inherited numerical work. A negative comparison must block its scoped claim,not trigger tolerance weakening,hidden exclusions or production model tuning.
