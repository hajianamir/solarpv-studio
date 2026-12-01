# ADR-055 — Typed provider payload telemetry

Date: 2026-11-03. Status: implemented; software telemetry only.

## Defect

`CircuitBreaker.recordFailure` inferred parse failure from English substrings (`missing`, `invalid`, `JSON`, `parse`). A socket failure mentioning an invalid route could be counted as a parser failure, while a schema exception with different wording could be counted as transport. This is not reliable telemetry.

## Decision

Introduce `ProviderPayloadError` at the acquisition decoding/interpretation boundary, preserving the original cause and provider identity. NASA POWER and PVGIS wrap response JSON decoding and schema interpretation, but not network fetch, HTTP status or timeout handling. SoilGrids wraps JSON decoding inside the acquisition breaker only. Soil schema/texture interpretation remains outside the transport breaker under ADR-049: an unsupported texture is a typed domain rejection, never a numeric fallback or transport failure.

Circuit breaker categorization uses the explicit payload error type, never text. Non-payload action exceptions retain the existing transport/action counter; this does not purport to distinguish every possible application bug or coordinator failure. Caller AbortError remains cancellation and does not consume provider failure accounting. No retry, quota, concurrency, threshold, numerical equation or fallback eligibility changes.

## Verification

The existing gateway command includes added state-contract assertions: misleading transport wording, payload exceptions with no matching keywords, cause retention, abort identity, malformed JSON, syntactically valid invalid schemas from both NASA/PVGIS acquisition methods, and HTTP503 remaining non-payload. Existing unsupported soil, negative-cache, half-open, concurrency, stale-generation and real local HTTP gateway tests pass unchanged. Lint: zero errors, existing 93 warnings. Remediation: 78 maintained PASS assertions plus new hermetic boundary assertions.

This closes the substring-classification defect, not R9 as a whole: snapshot timestamps, full provenance lifecycle and independent engineering validation remain separate obligations. Review of boundary ownership, compatibility and failure semantics is author review, not specialist certification. Rollback is a scoped revert of the error class, wrappers and associated tests; do not weaken failure gates to retain telemetry counts.
