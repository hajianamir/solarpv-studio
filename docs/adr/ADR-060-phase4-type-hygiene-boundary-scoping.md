# ADR-060 — Phase-4 type-hygiene boundary scoping

## Status
Adopted (partial Phase-4 remediation). Scope deliberately limited; residual `any` deferred with rationale.

## Context
The main-branch audit at `ec524de` counted 93 `@typescript-eslint/no-explicit-any` warnings (Category D-1). The recommendation was to eliminate them by typing provider-parsing seams (consistent with ADR-055 "typed provider payload telemetry"). The count decomposes as:
- ~58 in test fixtures / benchmarks (unitTestsCore, externalValidation, migrationTestVectors) — non-production.
- ~35 in production: equipment/envelope metadata, catalog/repository adapters, offline-transfer user envelopes, and external-provider (NASA POWER / PVGIS / Nominatim / Overpass) response parsers.

## Decision
1. **Applied — engine snapshot boundary (`src/engine/solarPvEngine.ts`).** Introduced an exported `OutboxRecord` interface (`[key: string]: unknown`) replacing the write-only `Array<any>` outbox, typed the `exportSnapshot()` return, and replaced `importSnapshot(snapshot: any)` with `importSnapshot(snapshot: unknown)` narrowed to an explicit optional-field shape.
   - **Behavior-preserving by design:** each collection is still imported independently when present (partial import), exactly as before, so the `test:recovery` snapshot-recovery semantics are unchanged. No collection became all-or-nothing and no legacy snapshot is newly rejected. This is why a zod whole-object gate was rejected — it would have changed partial-import behavior on a path that cannot be executed in this environment.
   - Net: this file went from 3 `any` to 0. Repo warning count 93 → 90.

2. **Deferred — external-provider response parsers (`climateDataProvider.ts`, `soilDataProvider.ts`).** Attempted to type the NASA POWER / PVGIS / Nominatim / Overpass payloads; the first attempts cascaded into numeric coercions and footprint contract mismatches across the `test:gateway` path, which **cannot be executed in this sandbox** (esbuild `spawn EPERM`). Per AGENTS.md (preserve behavior, do not weaken guards, do not alter guarded paths without running them), these edits were **reverted** and the file restored byte-identical to baseline. Typing these correctly requires either a predicate-refactor of the numeric coercions or running `test:gateway` to validate — deferred.

3. **Deferred — user-metadata / envelope shapes** (`offlineTransferEngine.ts` metadata `[key: string]: any`, `projectData: Record<string, any>`, `RestoreEnvelopeResult.project: any`). These are intentionally open-ended (user-entered document metadata and a migrated project), and typing them touches the `verify:exports` / project-transfer round-trip path, also unrunnable here.

## What this does NOT change
- **No physics/formula change.** No calculation arithmetic was touched in any phase.
- **No behavior change** in the snapshot import path (partial import preserved).
- The residual 90 `any` are **not** a correctness defect: they are predominantly open-ended user/provider metadata where `any` is a deliberate (if improvable) choice, plus test fixtures. Reducing them is hygiene, not safety.

## Evidence class
- `npm run lint:types` (client + node) PASS; `package.json` valid JSON.
- `npx eslint src/`: **93 → 90** warnings, 0 errors; `solarPvEngine.ts` now lint-clean.
- climateDataProvider.ts confirmed reverted to byte-identical baseline (`git diff --stat` empty).
- **NOT_RUN in this environment:** the affected `test:recovery`, `test:gateway`, `verify:exports` gates (sandbox blocks esbuild spawn). The applied solarPvEngine change is behavior-preserving by construction, but the green CI run remains outstanding.

## Consequences
- The engine DB snapshot boundary is now typed and documented; future `any` regression there is lint-visible.
- Residual `any` reduction in provider/envelope seams is deferred and explicitly scoped: it should be done alongside a runnable `test:gateway` / `verify:exports` environment, not blind edits. This is the honest stopping point for a sandbox that cannot execute those gates.

## Rollback
Selective inverse patch on `src/engine/solarPvEngine.ts`: restore `Array<any>` outbox, the `outbox: any[]` export field, and `importSnapshot(snapshot: any)` with the original body. Remove the `OutboxRecord` interface. No persisted schema change was made, so rollback has no data implication.
