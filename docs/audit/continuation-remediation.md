# Continued fresh-main audit findings F-01–F-04 — remediation

Target/base: `main` at `1dd5568bcba287d9d7ecb1a0c5cddfa73d56aaad`; its first parent is `908ad8f9dcabdfe3c42dc3b72479afa3c9ced5d1`.
Branch: `arena/5cde4a22-solarpv-studio`. This is author implementation and bounded local verification, not independent acceptance, certification or replacement of the supplied independent audit. No branch switch, commit, push, PR or merge performed. Historical receipts are unchanged. Sandbox clock observations are not authoritative civil-date evidence.

Decision record: [ADR-042](../adr/ADR-042-continuation-boundaries-and-screening-provenance.md).

## F-01 — missing exact-expression evidence

Reproduced the three original missing expression identities by reading the exact target and first-parent Git objects, without replacing current sources; see `continuation-remediation-evidence/original-three-missing.json`.

The two duplicated LCOE conversions and short-circuited null guard are consolidated in an exported unit-boundary helper. Its null check and single multiplication have legitimate scalar witnesses (`2 USD/kWh = 2000 USD/MWh`, based on SI prefixes), independently of stochastic financial calculations. This is a source refactor with replacement exact-node identities, not retroactive credit to the three removed occurrences. The caller retains undefined-result rejection; no zero substitution or trial dropping is restored. Worker/UI error semantics remain unchanged.

New distance/provenance helpers likewise have executable software-contract fixtures, explicitly not site/physical-model reference measurements. Provenance labels are API contracts, not statements derived from SI or geotechnical standards. Each of the four new exact-node fixtures passes baseline invocation, direct-owner binding, actual node visits and standard mutation sensitivity. No verifier/scope, required visit, tolerance, mutation strategy or historical base was relaxed. The strict registry count changes from342to346 only because four actual records were added; zero-gap/ambiguity/stale requirements remain.

Observed inventory: **346 registered, 0 missing against each historical base, 0 ambiguous, 0 stale, 0 manifest errors**.

Explicit-base verifier results:

| Base | Changed expressions | Result |
|---|---:|---|
| `53d382174fe660313d8a2bae9d1cec2e30705b64` | 39 | PASS |
| `935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b` | 67 | PASS |
| `908ad8f9dcabdfe3c42dc3b72479afa3c9ced5d1` | 4 | PASS |
| `1dd5568bcba287d9d7ecb1a0c5cddfa73d56aaad` | 4 | PASS |

The complete `npm run test:all` graph passes locally, including its unmodified gate machinery and all registered fixture executions. This does not establish all-expression or whole-module validation outside that gate's declared scope.

## F-02 — drainage defaults and unsupported design conclusions

Drainage results now carry `assessmentStatus: unassessed_screening_only` plus provenance for drainage, groundwater, rainfall and soil. `default_assumption` is distinct from `supplied_unverified`; neither means measured/verified. Numeric default scenarios and screening thresholds remain compatibility assumptions. Omitted standalone inputs still compute a default scenario, not an observed 6m water table or proven low site risk.

The UI preserves missing groundwater/drainage as unknown rather than manufacturing supplied well-drained/5m observations. Rainfall/soil defaults retain assumption provenance. City/user-provided values remain supplied-unverified. Adjacent English/Persian display labels the scenario/provenance and says site investigation and qualified engineering are required.

Removed claims that a site has high permeability/natural drainage, needs no ditching, should use specified civil works/clearances, or can satisfy Broms safety factors through a15–20% pile-depth increment. No replacement prescriptive design is fabricated. Internal risk keys/submerged flags remain scenario indicators, not safety determinations. This does not independently validate drainage defaults, structural capacity or site conditions.

## F-03 — invalid distance

Direct classifier and assessment reject NaN, infinities and negative coastline distance with `CORROSION_INVALID_COASTLINE_DISTANCE`. Explicit invalid values never fall through to C1 or get replaced by automatic resolution. Zero remains valid. Both persisted coastline schema fields now require finite nonnegative numbers. The UI retains invalid/empty editable drafts, displays an error and withholds its band/scenario instead of clamping to zero; valid edits/presets recover.

Tests exercise direct engine API rejection (including `resolveDistance:true`), classifier boundary behavior, persisted override schema rejection and actual Chromium invalid-entry/recovery. No new HTTP endpoint is introduced; this is not a claim that every malformed project import/migration path or provider failure has been exhaustively tested.

## F-04 — documented soiling distribution

Preserved the existing distribution and all arithmetic: `clamp(4*exp(0.20*z),1,15)` in percentage points, copula probability clamp `[1e-5,1-1e-5]`. Corrected source description:4%is its unbounded median, not mean4%/SD1%. No PRNG, parameters, copula, marginal, correlation, loss clamp or downstream normalization was tuned.

Independent SciPy1.17.1 quadrature gives:

- tail-clamped mean **4.080801873818263%**;
- tail-clamped SD **0.8243599616913515 percentage points**.

Instrumented a temporary copy of the actual production pipeline to capture **2,000 seed42 samples**, not to replace inputs/results. The temporary module and probe are removed in `finally`. Independent expectations use only captured input probabilities and SciPy ppf, not observed soiling outputs. Observed maximum differences:

- loss: **4.127827857303146e-9 percentage points**;
- soiling ratio: **4.3223202794706594e-11**;
- downstream annual yield: **7.950870895001572e-8 kWh**, holding each sample's actual GHI factor fixed to isolate soiling.

The finite sample mean4.06123184007075%and SD0.818520299701443percentage points are diagnostics, not fitted targets. The existing0.955denominator assumes base yield includes4.5%soiling; at4%the multiplier is **1.0052356020942408**. Whether that assumption matches a real project's base yield remains unverified. No empirical loss calibration or project-level financial accuracy is claimed.

## Verification and reproducibility

Evidence directory: `docs/audit/continuation-remediation-evidence/`.

Executed PASS:
- complete `npm run test:all` (core + full audit graph, including exact-node tests);
- four explicit-base `scripts/verify-physics-reference-gate.ts` runs above;
- `npm run test:uq:display`: actual Chromium/React/Worker/PDF regressions in English/Persian, default/supplied drainage provenance,1mgroundwater without pile-depth prescription, invalid distance hiding/recovery, all manual bands;
- `scripts/test-continuation-findings.ts`: direct boundaries, schema, unit conversion, null/overflow and actual pipeline capture (included in default audit-findings command);
- `scripts/test-continuation-uq-parity.ts`:27full-output/error comparisons with the pre-change target, three system modes, three seeds and normal/unresolved yields; only dynamic trace ID excluded (implementation equivalence, not independent numerical validation);
- independent SciPy soiling reference command below;
- `npm run lint`:0errors,93existing warnings;
- `npm run test:smoke`:5/5in-memory scenarios (not browser E2E);
- `npm run test:coverage`: execution passes; core-runner coverage90.86%statements,66.96%branches,73.01%functions is not whole-boundary coverage;
- `npm run build`;
- fixture-generator replay, inventory and `git diff --check`.

Core regression retains its explicit WARN for the retired unverified bifacial stored target; exit0is not calibration of that target. No remote exact-head CI, native Safari/Windows, Docker, full optional research suites, licensed standard, live-provider or field campaign was run here.

```sh
npm ci
npm run test:all
npm run test:uq:display
PHYSICS_DIFF_BASE=908ad8f9dcabdfe3c42dc3b72479afa3c9ced5d1 npx tsx scripts/verify-physics-reference-gate.ts
python scripts/fixtures/physics/generate-continuation-boundaries.py
python scripts/fixtures/physics/generate-grid-import-ledger.py
python scripts/fixtures/physics/generate-grid-import-ledger.py --check
python -m venv .cache/continuation-reference
.cache/continuation-reference/bin/pip install scipy==1.17.1
npx tsx scripts/test-continuation-findings.ts
.cache/continuation-reference/bin/python scripts/test-continuation-soiling-reference.py
```

Failed attempts retained: first full aggregate stopped at the grid-ledger generator's manifest-order replay check after new records were appended; running its existing generator restored its canonical ordering without changing verifier rules or numeric targets. First extended browser test exposed invalid-input recovery when an old controlled value was restored; the editable draft state fixes that behavior, and full browser rerun passes. Historical missing Git objects were fetched by exact SHA, not replaced with alternative bases.

## Residual scope

These four findings are remediated and locally verified in the bounded senses above. All broader independent-audit whole-module UNVERIFIABLE classifications, licensed standards/applicability, site evidence, empirical/commercial benchmarks, security/platform work and independent release acceptance remain open. Do not merge/release on the strength of this report alone. Preserve failures and require a newly specified partial-result contract before ever reporting a UQ distribution with undefined trials.
