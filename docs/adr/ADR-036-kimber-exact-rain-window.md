# ADR-036 — Exact rainfall bookkeeping for Kimber windows

Status: implemented; independent expression verification/release blocked. Metadata-version deferral below is historical and superseded by ADR-037; rainfall arithmetic is unchanged.

## Problem and owner

The independent main53d3821audit's M-01 exposes false cleaning after decimal rainfall leaves a rolling window. Compensated addition/subtraction still leaves a positive residual; a zero cleaning threshold then renews grace on dry samples. Owner: `calculateKimberSeries`. Consumers: annual reference evaluation → opt-in import → configured waterfall/sizing/fallback financial energy and report metadata. This correction does not change chronology, wash/grace rules, adoption gates or input schemas.

## Decision and derivation

Compare nonnegative finite input rainfall exactly as represented by JavaScript binary64, in integer units of2^-1074mm. For exponent field E and fraction field F, a subnormal has units F; a normal has units `(2^52 + F) * 2^(E-1)`, by the IEEE754 binary64 value formula `(1+F/2^52)*2^(E-1023)`. This derivation concerns numeric representation, not a standard-specific physical model. A function-local DataView decodes each input. Exact integer subtraction removes the exact value previously added. Thus a dry active window is exactly zero regardless of previous history or magnitude; no epsilon or rainfall quantization erases small positive events. Strict greater-than uses the same representation for the threshold. All values are validated before conversion; BigInts remain internal and never enter JSON, state or exports.

The physical/time policy remains the documented Kimber2006/pvlib0.13.1 model: rain in `(t-window,t]`, rain strictly greater than threshold, grace excludes its end, first sample uses initial loss before cleaning, exact-timestamp manual wash does not start rain grace, positive grace and regular intervals<=24h. Source: `pvlib/soiling.py` in installed pinned pvlib0.13.1, Kimber et al., DOI10.1109/WCPEC.2006.279690. Bounded comparisons are software verification, not parameter/site/field or conformity validation.

### Boundary compatibility

This is not decimal arithmetic: the exact sum of binary inputs .1 and .2 is greater than binary .3, although the written decimal quantities are equal. Pandas' floating rolling arithmetic can round that sum or classify other near-equalities differently. We deliberately do not promise equality with pandas at every threshold or copy a history-dependent rounding residual. Tests assert exact equal/above/below binary thresholds, extreme scales and rational reconstruction separately from pvlib comparisons away from ambiguity. A project requiring decimal measurement quantization needs a separate explicit input precision contract, not a hidden epsilon.

Input/public result schema and existing modelId/modelVersion remain unchanged for this numerical bug correction. The planned metadata bump was not applied: existing full-object independently sourced fixtures contain protocol metadata and are retained without relabeling their numerical evidence. Revision/source hashes and this ADR identify the corrected implementation; modelVersion1.0.0alone must not be used as proof of this fix. A separately reviewed version/provenance migration remains advisable. Old raw imports are recomputed under the corrected owner; previously exported numerical results are not silently rewritten and can differ on replay.

### Complexity and alternatives

Two pointers visit each sample at most twice. Accumulator bit length is<=2098+ceil(log2(window samples)), not proportional to elapsed dry time; allocations are local. This remains linear traversal, not a claim of zero browser blocking on arbitrary files/hardware. Rejected: epsilon clamping (can remove valid rain), reset-only-on-dry (does not resolve positive threshold drift), whole-window resums (quadratic), arbitrary rounding to decimal millimeters (invented measurement precision).

## Verification, limits and rollback

`test-kimber-cancellation.ts` is in the core benchmark runner: original witness,240dry hours, exact threshold adjacency, smallest positive and mixed-scale rainfall,144small exact-rational cadence/window/grace/wash cases, annual hand-energy/waterfall comparison,35040samples. Existing20pvlib component and33annual integration fixtures stay untouched. `compare-kimber-cancellation.py` compares75unambiguous cases to separately installed pvlib; the bridge only transports inputs/results. `test-kimber-cancellation-browser.ts`, adapted from the supplied independent auditor witness, imports the8760hour synthetic input into actual production Chromium and checks the corrected displayed85.361301...% instead of0%. These are bounded synthetic tests, not an independently complete audit or native-platform certification.

M-02 remains unresolved: the real expression-level gate still rejects missing/stale records, including the new exact bookkeeping expressions. No gate, manifest record, fixture numeric target or exemption was changed. Component comparisons are not a substitute. Merge/release must remain blocked pending legitimately sourced, executed expression evidence and all applicable CI/platform gates.

Rollback is a selective inverse patch with explicit re-evaluation of affected raw imports and derived outputs; preserve project inputs and unrelated work. Do not release the known-false cleaning behavior as a fallback. Users can disable optional reference models through the existing control, returning to explicitly labeled screening/manual inputs, not claiming equivalence. Re-run unit/annual/browser and reference gates after any alternative repair.
