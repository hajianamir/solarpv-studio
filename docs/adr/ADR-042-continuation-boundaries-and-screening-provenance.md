# ADR-042 — Continued fresh-main audit: exact evidence and screening provenance

Base: main `1dd5568bcba287d9d7ecb1a0c5cddfa73d56aaad`.
Scope: continued audit findings F-01–F-04, not replacement of the independent audit or whole-module acceptance.

## F-01: real unit-boundary evidence, no gate exemption

The prior LCOE fix introduced three unregistered expressions, including two distinct multiplications. A run-level behavioral test cannot satisfy the exact-node reference gate. Consolidate conversion in the directly exported `requireFinancialTrialLcoeMwh`: null is unresolved; finite USD/kWh is multiplied once by 1000 kWh/MWh; nonfinite result is rejected. The stochastic caller still rejects `isLcoeDefined=false` and consumes this helper, with unchanged successful values and semantic worker error. No stochastic output is used as an independent oracle.

The removed occurrences are replaced by two independently executable exact nodes, not relabelled as covered. Scalar expected `2 USD/kWh -> 2000 USD/MWh` follows SI prefixes and exact integer arithmetic. Null/overflow/NaN/error and zero-preservation controls are separate behavioral tests. New coastline/provenance helpers also have explicit scalar-contract witnesses. Four added records bring the registry from 342 to 346; zero-missing/stale/ambiguity assertions are retained. Standard mutations of each exact node must change full scalar output or error. No verifier, owner binding, visit requirement, tolerance, sensitivity strategy, scope or baseline is weakened.

Source distinction: SI prefix conversion is a unit relationship; distance validity and supplied/absent provenance strings are declared software contracts using ECMAScript finite/undefined semantics. The latter are NOT geotechnical formulas, independent exposure data or evidence of site risk. The generator never executes/imports application code to obtain expected values. Both fixture generators must be run in sequence because the existing grid-ledger generator normalizes its own manifest record ordering.

## F-02: assumptions are not site observations

Keep numeric default scenarios for compatibility, but add `assessmentStatus: unassessed_screening_only` and per-input `inputProvenance` (`default_assumption` or `supplied_unverified`). A supplied value does not prove it was measured or calibrated. The UI no longer converts missing drainage/groundwater to apparently supplied well-drained/5 m observations: missing controls show unknown and the engine's default scenario is labelled as such. City/override values are supplied-unverified, not independently measured.

Remove no-ditching, permeability, return-period/civil-work, pile-depth-percentage, buried-coating and safety-factor-satisfaction prescriptions. All scenarios require qualified site investigation and engineering before drainage works, foundation or protection design. Risk keys and thresholds remain scenario mechanics, not actual site safety classification. English/Persian output and adjacent panel disclose this. No new civil/geotechnical design equation or licensed-standard compliance claim is supplied.

## F-03: reject invalid coastline observations

`requireCoastlineDistance` rejects NaN, infinities and negatives before classification, including directly invoked classify/assess entry points. Explicit invalid inputs are not replaced by resolved/coerced distance. Zero remains a valid boundary. Both persisted coastline schema fields now require finite nonnegative numbers (Infinity must not pass schema validation). UI invalid/empty number entry keeps an editable draft and hides the category/scenario rather than clamping to zero. Presets and valid edits recover the screen. The raw direct engine API remains an error boundary, not an HTTP endpoint added by this change.

## F-04: preserve the distribution; correct its description

Existing soiling marginal is authoritative for this patch: percentage-point loss `clamp(4*exp(0.20*z),1,15)` with copula probabilities clamped to [1e-5,1-1e-5]. Unbounded median is 4%, not mean 4%/SD 1%; unbounded mean is approximately 4.08080536% and SD 0.82439111 percentage points. Tail-clamped moments differ slightly. No parameters, PRNG, copula, sampling, normalization or downstream arithmetic is tuned.

Existing yield normalization divides by 0.955, assuming base yield already includes 4.5% soiling. At 4% loss its relative multiplier is 0.96/0.955. That base-yield match remains project-specific and unverified, not resolved by documenting it. SciPy quadrature checks moments; independent SciPy ppf checks actual pipeline samples and downstream yield sensitivity with GHI held at each actual sample. Neither synthetic comparison calibrates physical losses or validates finance.

## Stop/rollback

Retain failed attempts and original gate rules. Do not restore undefined-as-zero, silently drop trials, invent field coefficients or suppress missing registrations. If new tooling is faulty, selectively revert it and preserve logs; do not reset inherited work. Licensed standards, engineered/measured site evidence, platforms, empirical validation and independent release acceptance remain separate open obligations.
