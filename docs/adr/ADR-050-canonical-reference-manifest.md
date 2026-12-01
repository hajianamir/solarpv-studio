# ADR-050 — Identity-based canonical reference manifest

Recorded session date: 2026-11-03 UTC. Status: implemented project tooling decision under delegated owner authority; numerical/field approval is not implied.

## Problem

The convergence witness generator previously knew that the Decimal import-ledger generator wanted its records last. Re-running writers in a different order could fail the full audit's byte check even when records were semantically unchanged. A writer-specific filename anchor is not a stable shared serialization contract.

## Decision

Define `scripts/fixtures/physics/manifest_contract.py` as a pure shared serializer:

- schemaVersion 1 and a fixtures array;
- unique nonempty formulaId values;
- fixtures ordered by formulaId, independent of filename, generator or family;
- recursively sorted object keys, UTF-8 literal Unicode, two spaces and exactly one final LF;
- nonfinite JSON values rejected;
- no mutation of input records or deletion of records.

The convergence generator no longer contains the `grid-import-` anchor. The Decimal ledger generator retains its independently calculated fixtures and exact byte comparison, but serializes its candidate manifest through the shared contract. Other tracked Python manifest writers use the same serializer; fixture output generation is unchanged. The currently uncommitted desktop/microinverter generator is separate work and is not silently incorporated in this remediation.

`verify:manifest-canonical` runs adversarial software-contract tests then performs a read-only byte check. `verify:physics-reference-gate` invokes it before the existing ledger replay and exact-node gates; the dedicated Physics Registry CI job also invokes it. Neither the physical expression gate nor its binding/visitation/mutation rules are changed.

Legacy TypeScript registration tools are not silently rewritten or executed here. After any such tool writes the manifest, explicitly run `python scripts/fixtures/physics/manifest_contract.py --write`, review the record diff, and run the read-only gate. Generation is not approval; a noncanonical manifest fails CI regardless of its writer.

## Acceptance

- Permuting input record/key order yields identical bytes; filenames need no reserved family anchor.
- Canonicalization preserves every record value and input object, is idempotent and retains literal Unicode.
- Duplicate/missing/invalid identities, bad schema and nonfinite metadata are rejected.
- Read-only CLI fails on byte drift without modifying the file; explicit write normalizes, and CRLF drift fails again.
- Published 354 records remain semantically identical and unique. Unrelated 45-record desktop work stays outside the selected commit.
- Existing ledger replay, independent exact-node gate, aggregate audit, lint/build/benchmarks/smoke/core coverage remain required for the selected increment. No physical fixture expected values are changed to satisfy formatting.

Tests use only Python standard library. They are serialization tests, not physical reference evidence. Python fixture generators requiring external scientific environments are not all regenerated merely to test serialization; their numeric logic is unchanged and Python syntax is checked. The standard-library convergence/ledger generators and full existing reference/audit chain provide active replay coverage.

## Compatibility, preservation and rollback

This intentionally changes manifest formatting/order, not its schema, record identities or content. Existing JSON consumers must not depend on declaration order. Generator modifications are limited to imports and manifest serialization; no independent numerical oracle is replaced with production-derived values.

Keep a semantic identity/content comparison against the published parent. If a successor changes the format, migrate the shared serializer, generator users, canonical check and tests together; do not restore a hidden family-specific order or disable the check. Audit fixtures, receipts and historical Git objects remain retained. Overall engineering remediation is still partial; this closes the manifest-tooling gap only.
