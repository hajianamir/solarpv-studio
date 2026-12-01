# Matched hourly thermal comparison — limited component evidence

Recorded session date: 2026-11-03 UTC. This is not the date of the weather observations, upstream acquisition record or runtime clock. Historical manifests are unchanged.

## Executed scope

Pinned **pvlib 0.13.1**, with the requirements in `services/pvlib_study/requirements.txt`, interprets the three weather artifacts already recorded in `phase3-research-sources.json`. The exact existing SHA256 identities were verified after retrieval via the GitHub contents API at the recorded immutable commits. Weather files stay in the ignored cache; they are not redistributed in this increment. Consult the source manifest and upstream licensing before other reuse.

Each location has 8760 finite, unique, contiguous hourly records. EPW beginning-of-interval labels shift +30 minutes to the interval midpoint, using fixed EPW UTC offset, year coerced to 2001. Fixed, equator-facing tilt equals absolute latitude; isotropic POA and albedo 0.2 are shared by both temperature models. These conventions are declared experiment choices, not validated plant geometry or transposition accuracy.

The Python reference independently evaluates linear NOCT temperature and pvlib PVWatts DC correction with NOCT45 and gammaPmp=-0.003/C. TypeScript evaluates the **actual** `calculateThermalDerate` for each hour using that hour's ambient/POA. Loss is weighted by common unheated DC energy (POA), preserving signed cold gain. All nine site/mount combinations agree within 1e-9 percentage points. This is an expression replay tolerance, not a physical accuracy threshold.

Separately, the experiment reports the existing scalar annual-mean approximation (default irradiance1000W/m²) and SAPM open-rack glass/polymer on identical hourly forcing. No coefficient is fitted and no discrepancy is tuned away.

| Site | Ground scalar loss % | Hourly NOCT loss % | Hourly SAPM open-rack loss % |
|---|---:|---:|---:|
| Phoenix | 9.0158 | 7.9400 | 6.6936 |
| Newark | 5.6271 | 2.9304 | 1.4396 |
| Amsterdam | 4.8828 | 1.2188 | -0.1025 |

Shed and concrete-roof calculations retain the existing unvalidated +14C/+6.5C offsets. The open-rack SAPM reference **does not model those installations**; their recorded differences are sensitivity only, not mounting-matched validation. There is no inverter, clipping, storage, export, or finance integration. Weather is typical-year forcing, not co-located measured module temperature or field yield. No automatic production adoption is permitted.

`report.json` is the compact executed result, including weather source identities and all nine outcomes. The full ignored input has SHA256 `1975817041ef1d9fe3ac6d5fd4a4c92bfda1c19ea526d70699d996da70b75311`; report SHA256 is `dbbf682e6df1154fb4a7903c6881c4aa445a982849e754bca38bf194298adc0c`.

## Reproduce

```sh
python3 -m venv .cache/thermal-remediation-env
.cache/thermal-remediation-env/bin/python -m pip install -r services/pvlib_study/requirements.txt
.cache/thermal-remediation-env/bin/python scripts/thermal-hourly-comparison.py --acquire --output .cache/thermal-hourly-input.json
npx tsx scripts/compare-thermal-hourly.ts .cache/thermal-hourly-input.json .cache/thermal-hourly-report.json
npx tsx scripts/test-thermal-hourly-comparison.ts .cache/thermal-hourly-input.json
```

The last command executes eight failure guards: attempted physical/financial acceptance relabels, missing hour, duplicate site/mount, numerical-reference mismatch, negative irradiance and nonnumeric temperature. All must fail without publishing a report. An offline replay was executed and produced a byte-identical compact report.

On Windows use the environment's `Scripts/python.exe`. `--acquire` is explicit network acquisition using the configured `gh` connection; it checks existing byte lengths/hashes before writing and never rewrites the manifest. Omit `--acquire` for offline replay. Missing/corrupt sources, incomplete forcing, nonfinite values or component mismatch stop the experiment; no synthetic weather fallback. The source file/data caches and Python environment are not committed.

## Remaining R6 obligations

This supplies the previously missing matched hourly model comparison, but not a shared production annual/chronological policy, authenticated mounting coefficients, field-validation residuals, independent specialist acceptance, or a plant-energy accuracy gate. Scalar-vs-hourly differences are preserved as evidence for that policy decision. Declaring R6 fully closed would be unsupported.
