# Fresh-main findings F-01–F-03 — bounded remediation

Base: `main` at `908ad8f9dcabdfe3c42dc3b72479afa3c9ced5d1`.
Working branch: `arena/6543b9b4-solarpv-studio`. Session date: 2026-11-03; sandbox clock differs, so runtime dates are not treated as authoritative civil dates. This is author implementation/verification of three findings supplied by the independent fresh-main audit, not a new independent audit, certification or release approval. Historical audit receipts are not rewritten.

## Implemented decisions

See [ADR-041](../adr/ADR-041-fresh-main-finance-corrosion-claims.md).

### F-01 — undefined LCOE

Removed `null -> 0` from UQ. If **any** trial has undefined/nonfinite LCOE, the entire run fails with `UQ_LCOE_UNDEFINED`: no silent exclusions, survivor-only distribution or zero quantiles. Canonical integer-kWh financial rounding is unchanged. A complete numeric result remains the only successful result schema; valid numeric zero is not globally prohibited because zero cost can be legitimate.

The worker forwards only this allowlisted semantic error; the runner preserves it, terminates the job and rejects. Unrelated/private exception text is still sanitized. The financial UI clears the previous snapshot before rerunning and displays English/Persian explanation with no distribution/export panel on failure. Existing cancellation/site-context guards remain in force.

Boundary witnesses cover positive `1e-9`, `0.49`, immediately below `0.5`, `0.5`, immediately above `0.5`, and `0.51` kWh. Direct canonical LCOE becomes defined at the first-year 0.5 kWh rounding boundary, while stochastic trials near it can still be undefined; those runs are rejected rather than filtered. Normal 1,800 kWh runs in all three system modes remain valid. Actual bundled worker/runner checks cover tiny and boundary inputs.

Important UI qualification: canonical `annualEnergyYieldKwh` also rounds tiny inputs to zero, so the ordinary financial screen already disables its UQ button there. The browser regression verifies that guard. A separate explicitly supplied unrounded-positive prop fixture tests the exposed worker/API boundary and bilingual error rendering through an actual browser Worker; it is not described as a normal project path discovered in use. This remediation does not authenticate old stored all-zero distributions or rewrite legacy archives.

### F-02 — unassessed protective design

All distance bands and manual overrides now return `coatingRecommendation: null`. Exported category metadata no longer contains coating thicknesses, material grades, enclosure ratings, schedules, or standard-named protective prescriptions. The old recipe interface remains deprecated for source import compatibility; it is not emitted. This explicit null is an intentional output-contract change: downstream consumers must not dereference it or substitute the former recipes.

English/Persian risk/note text, band selectors, heading and adjacent panel now state internal screening/unassessed scope. No mandatory/sufficient-protection claims or material specifications are issued. The UI asks for site-specific exposure evidence and qualified engineering verification before protective design. Numeric derate/OPEX values and thresholds remain unchanged **screening assumptions**, not measured or calibrated losses. Separate drainage heuristics are not validated or certified by this patch.

### F-03 — inverse-normal claim

Corrected the false `absolute error < 1.15e-9` comment; approximation coefficients/arithmetic and legacy endpoint sentinels are unchanged. Independent targets come from SciPy 1.17.1 `scipy.stats.norm.ppf`, generated with NumPy 2.4.6 in a separate virtualenv without application imports. Frozen fixture has **3,986 unique probabilities**, including tails from `1e-15` through `1-1e-15`, central points, branch seams, the reported witness and copula-clamped-domain points.

Observed maximum absolute delta: **8.381318750139144e-9**. Maximum on sampled probabilities within `[1e-5, 1-1e-5]`: **3.922728364358363e-9**. **2,015** fixture points exceed the historical claimed absolute bound. Tests use **1e-8 absolute on these samples**, not a continuous/global guarantee, not a claim of finance materiality. Independent LHS probabilities are not all assumed to share the copula clamp. Endpoint +/-8 values are compatibility sentinels, not mathematical infinite quantiles. Fixture regeneration reproduced identical bytes.

## Executed verification

Logs: `docs/audit/fresh-main-remediation-evidence/`.

| Command | Result / bounded scope |
|---|---|
| `npm run test:audit-findings` | PASS: direct boundary/null/serialization checks, unchanged screening assumptions, independent PPF fixture and actual bundled worker/runner failure/parity tests |
| `npm run test:uq:display` | PASS: SSR/PDF checks and actual Chromium React/Worker integration; bilingual tiny-input error/no-result and structural auto/all manual bands |
| `npm run test:uq:contract` | PASS |
| `npm run test:uq:metrics` | PASS: quantiles, signed NPV, PDF content |
| `npm run test:uq:archive` | PASS: existing valid archive/validation regression; not authentication of historical values |
| `npm run test:uq:convergence` | PASS |
| `npm run test:audit:remaining` | PASS |
| `npm run lint` | PASS: 0 errors, 93 existing warnings |
| `npm test` | PASS executable regressions; retains WARN for retired unverified bifacial stored target |
| `npm run test:smoke` | PASS: 5/5 in-memory scenarios, not browser E2E |
| `npm run test:coverage` | PASS execution; core-runner coverage is not comprehensive new-boundary coverage |
| `npm run build` | PASS |
| fixture regeneration / SHA256 replay | PASS |
| `git diff --check` | PASS |

`test:audit-findings` is included in `test:audit` / `test:all` for future default audit runs. This tranche did not rerun the complete `test:all` graph, full optional research/physics-expression aggregates, native Safari/Windows, Docker, external providers or remote CI. Scoped commands above are not substituted for those obligations.

First browser attempt failed because the tiny canonical energy correctly disabled the run button. Preserved in `uq-display-attempt1.txt`; corrected test explicitly distinguishes that existing guard from an unrounded-positive input fixture. No production guard was bypassed to obtain success. Other targeted tests and final regressions pass as recorded.

## Reproduction

```sh
npm ci
npm run test:audit-findings
npm run test:uq:display
```

Offline normal tests read the frozen PPF fixture, not a regenerated app-derived oracle. Deliberate independent fixture regeneration:

```sh
python -m venv .cache/finding-reference-env
.cache/finding-reference-env/bin/pip install scipy==1.17.1 numpy==2.4.6
.cache/finding-reference-env/bin/python scripts/fixtures/uncertainty/generate-inverse-normal.py
```

## Residual limits / stop rule

Three bounded behaviors are remediated and locally verified. The supplied audit's broader whole-module UNVERIFIABLE classifications, licensed-standard applicability, field evidence, comparable commercial projects, platform/security work and independent acceptance remain open. No engineering, financial adoption, conformity or bankability approval is granted. No commit, push, PR or merge was performed for this task.

If further work requires partial undefined UQ results, define trial counts/status, quantile population and archive/UI/export semantics before changing the successful-result contract. Do not roll back by reinstating undefined-as-zero or prescriptive distance-only recipes. Roll back unrelated new tooling selectively if defective, preserving failed evidence and the prior source history.
