# ADR-039 — Exact Kimber fixture values and directly owned rain-unit seam

Status: implemented working-tree candidate, local checks passed; independent acceptance pending. M02 remains blocked by allocation sensitivity.

## Context / scope

After rebuilding prior expression evidence,9occurrences remained against both historical bases:8nested rainUnits nodes and1buffer allocation. A bigint-returning helper with DataView scratch cannot be faithfully tested from ordinary JSON. Direct parent comparisons and dotted export aliases cannot satisfy the binding contract. Address typed fixture I/O and8helper occurrences; allocation is explicitly excluded from closure claims.

## Decision

- Add opt-in `js-exact-values-v1` input/expected encoding. `$bigint` contains a canonical bounded decimal integer string; decode to native bigint and compare with strict equality (numeric tolerances cannot admit integer/type differences). `$dataView` is INPUT-only with exact bytes,byteOffset,byteLength. Reject unknown/ambiguous/malformed tags, bad ranges and buffers>4096bytes or integer strings>4096characters. Fresh buffers for every baseline/mutant invocation. Expected DataViews are deliberately unsupported: ordinary object-key comparison would not establish byte equality. Existing undefined/value/error fixtures remain separate and unchanged.
- Preserve bigint domain in fallback perturbation: add max(1,floor(abs(value)/2)) as an exact bigint instead of falling back to an unrelated string. Operator mutation, selected-node ranges, binding, visit and distinguishable-outcome requirements remain unchanged. This is an explicit capability/mutation-domain extension, not an unchanged-harness claim.
- Extract calculateKimberRainUnits(value,bits) in the same production module, preserving all8expressions and endian defaults. Parent validation still owns finite nonnegative input admissibility. Reuse exactly the original request-owned DataView and one8byte allocation; no module-global or per-rainfall buffer allocation, no numeric rounding, no string conversions in production. This exported seam is not a new validated user-facing model/input API.

## Evidence

Independent Fraction.from_float(value)*2**1074 oracle, no bit-decoding/production outputs, covers182zero/subnormal/normal/extreme/random finite values. Test twice in reverse order with reused offset scratch, sentinel bytes outside view untouched. Eight exact helper fixtures plus3parent add/remove/threshold fixtures pass existing exact-node checks with typed values; parent smallest-subnormal rain distinguishes threshold0 from1unit perturbation. Numeric loss tolerance1e-12+2e-12relative covers floating accumulation, never event/integer decisions.

136exact original/candidate full-object comparisons include annual, binary-threshold and existing historical test inputs; metadata/undefined shape compared in memory. Old outputs and2.0.0policy remain intact. Retire2now-absent parent registrations, retain files, map8nested occurrences to exports and cover1new parent call:332-2+11=341registrations. All341baseline/visit/mutation checks pass. Both historical inventories now1missing,0stale.

## Allocation stop condition

An independent full-output draft targeting allocation is intentionally unregistered and reproduced as rejected: current numeric-literal perturbation8→12bytes leaves all8byte accesses valid and output unchanged. Earlier notes about8→9also describe oversized-capacity equivalence, not a valid present witness. Do not move/rename allocation into exclusions, add artificial guards or count parent/component evidence instead. A separately reviewed meaningful capacity-shortening sensitivity strategy may be considered later; none is implemented here.

## Stop / rollback

Stop on invalid tags accepted, aliased input buffers, nonexact bigint comparison, output/policy drift or insensitive required expressions credited. Selectively restore captured pre-extraction Kimber source and2retired records/remove11new records if needed; preserve prior diode work and historical artifacts. Typed-codec support cannot be removed while typed fixtures remain registered. No release/field/conformity claim; allocation and native Safari remain separate blockers/unknown scope.
