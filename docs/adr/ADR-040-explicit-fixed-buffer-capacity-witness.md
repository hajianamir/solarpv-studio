# ADR-040 — Explicit fixed-buffer capacity-boundary witness

Date:2026-11-03. Status: implemented and verified locally; independent/release acceptance not implied.

## Context and primary research
M02's final uncovered expression was `src/engine/reference/kimberSeries.ts#calculateKimberSeries#44ed4a00b6dc`, literal8in `new ArrayBuffer(8)`. The default numeric mutation grows8to12and correctly fails sensitivity: both buffers permit the same offset0eight-byte accesses. More oversized input vectors cannot prove this boundary.

ECMAScript es2025 tag resolves through annotated tag2e1eeda78a104b5e50eec93214fb800309ee379f to immutable commit84b38ad852ff426795fa29cebc06949027336c64. Primary source: https://github.com/tc39/ecma262/blob/84b38ad852ff426795fa29cebc06949027336c64/spec.html . Relevant anchors: `table-the-typedarray-constructors`, `sec-dataview-buffer-byteoffset-bytelength`, `sec-dataview.prototype.setfloat64`, `sec-dataview.prototype.getbiguint64`, `sec-setviewvalue`, `sec-getviewvalue`. Float64/BigUint64 widths are8bytes; a full fixed view has the buffer length minus offset. Both access algorithms throw RangeError if index+elementSize>viewSize. At offset0,7bytes is insufficient and8is sufficient. See commit/tag receipts and bounded extracted findings in `docs/audit/m02-allocation-evidence/`.

This is a programming-resource contract, NOT a PV physics law or model validation. Full-output numeric baseline remains independently generated with Python stdlib Fraction, not copied from application execution.

## Decision
Add fixture opt-in `sensitivityStrategy: arraybuffer-byte-shortfall-v1`, with mandatory independent sensitivity justification. Eligible target is only an exact positive bounded integer literal1..4096that is the sole argument of direct `new ArrayBuffer`, no type/options arguments or local constructor shadowing/explicit rebinding. Mutation replaces NwithN−1, adjusting source ranges. Other strategies/targets fail closed. Default mutation and existing error handling remain unchanged; there is no generic exception waiver.

Baseline must be a successful value fixture and agree with independent full output. Both baseline/mutant must visit the selected AST node. Mutant-only runtime rejection was already an observable outcome for ordinary value fixtures before this work; it is not a new expected-error permission. Imports, missing exports, unvisited nodes, baseline exceptions and probe failures still fail. Expected-error fixtures retain their separate exact contract. Unchanged mutants fail. Scope of static shadowing rejection is syntactic, not a general proof of arbitrary JavaScript global integrity.

Actual Kimber fixture was generated and executed before registration. The only source delta is literal8to7in temporary source; separate direct execution verifies native RangeError. Production shared8byte buffer/helper/arithmetic/policy/provenance remain unchanged. Preserve unregistered oversized draft as a negative control, not a second registration.

## Verification and rollback
Capacity sweep0..16independently checks separate writes/reads. Controls reject unused/overprovisioned/default oversized probes, unknown strategies, invalid/missing justification, invalid capacities/AST/options/shadowing/rebinding, import/baseline errors and unvisited nodes. Fresh full-output Fraction fixture and both actual historical reference gates pass; all342registrations pass. Prior exact Kimber136case/diode126case equivalence and strict error/codec controls pass in the suite.

Rollback this fixture strategy/registration if independent baseline, AST eligibility or sensitivity controls disagree. Do not change production or exempt allocation to recover green. Preserve historical evidence. See `docs/audit/m02-allocation-followup.md` for execution identity/limits. Independent audit, native platform and exact-head CI/release obligations are separate and have not been waived.
