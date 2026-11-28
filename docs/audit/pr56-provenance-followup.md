# PR56 follow-up acceptance plan

Baseline d42dbad3fbfec5d3b30257658ca5183378ec3c7d; assigned branch arena/ad8b2ce9-solarpv-studio. Independent review supports targeted M-01/M-03 repairs, not complete verification. No merge/publication is part of this work request.

## Bounded acceptance

- P1: version exact-binary rainfall policy explicitly in both successful/unavailable Kimber metadata, annual/waterfall serialized metadata and user-visible English/Persian status. Owner calculateKimberSeries; annual evaluator copies authoritative policy. Preserve supported schemas/raw inputs and rainfall arithmetic. Tests inspect actual serialization, not merely source tokens.
- P2: historic inputs restore/recompute under current policy, never labeled as historical-output reproduction. Historical exported files remain untouched; no unsafe legacy-arithmetic fallback. Add explicit runtime replayPolicy and visible disclosure, with a historical 1.0.0 fixture retained as evidence and a compatibility witness [0.1,0.4,0] at threshold0.5/window2. Any expected fixture update must alter metadata only, retaining numerical targets/provenance; track before/after numeric hashes. Existing evidence is not thereby revalidated.
- P3: inspect/reproduce real PR-base and audited-parent expression failures; identify owner/sensitivity/independent-source obligations. Restore only genuinely supportable evidence; no copied implementation outputs, exemptions, false fixture labels or gate weakening. If the full gaps cannot be closed, retain FAIL and report exact outstanding work.
- P4: inspect exact-head GitHub failures via logs/annotations, reproduce locally when possible, repair proven in-scope infrastructure causes with regression evidence. Do not infer Safari cause from WebKit or step names; platform reproduction and fresh exact-source CI remain required. No remote pass claimed for unpushed work.

Required checks: full lint/build/core/smoke/coverage, existing Kimber/annual integration, focused provenance/threshold replay tests, priority mutation and relevant browser import, physics registry and both expression gates. Stop merge/release on unresolved applicable failures. Broader audit, standards/field and whole-engine evidence remain open.

## Compatibility / rollback

Additive descriptive metadata and new modelVersion2.0.0 deliberately distinguish threshold policy. Raw import schema stays1. Historic result metadata is not overwritten in its source file. New serialization is current-policy recomputation, not output replay. Restoring a project with raw inputs uses current calculation and emits current identity. No automatic adoption of new research routes. Selective inverse patch only for metadata/UI/tests; never silently restore known-false rain arithmetic. Existing optional reference disable control remains supported with disclosed screening inputs. Review contracts, numerical correctness and runtime/delivery separately after implementation.

## Final bounded outcomes

| Criterion | Local disposition | Evidence and limit |
| --- | --- | --- |
| P1 — version/disclose | Implemented; checks PASS | Kimber modelVersion **2.0.0**, algorithmPolicy and replayPolicy in current/unavailable leaf output and computed annual/waterfall metadata. Visible EN/FA status and waterfall descriptions; production Chromium import checks both locales and expanded metadata. |
| P2 — historical replay | Implemented; checks PASS | Raw inputs restore/recompute with current policy; historical v1 reference-result example remains unchanged. Independent [.1,.4,0] compatibility witness passes. Actual DOCX/XLSX writers and JSON envelope are read back for policy identity; raw-input re-import recomputes v2. This is not a generic historical numeric-output replay engine or proof of a real project's past output. |
| P3 — expression evidence | **PARTIAL / required gates FAIL** | Six independent Python Fraction exact-node fixtures execute with baseline and mutation sensitivity; five absent-expression registrations retired, old fixture files retained. Main-base gate: **9 missing, 0 stale**. Audited-parent gate: **51 missing, 0 stale**. No harness changes/exemptions. |
| P4 — CI failures | **PARTIAL** | Exact-head annotations and local reproductions inspected; new diagnostics and chunk layout tested. Local engineering audit and explicitly pinned nested UQ command pass. Native Safari and fresh exact-source remote matrix remain unresolved; full optional foundation `verify:references` NOT_RUN locally. |

Implementation **PARTIAL** overall; verification **PARTIAL**; release **BLOCKED**. This does not change the incomplete broader audit/UNVERIFIABLE areas or grant standards/field/whole-model validation.

## Three internal review passes

### 1. Contract/compatibility

The leaf owns algorithm identity. Annual evaluation copies descriptive fields; raw input schema1 and project persistence remain unchanged. The same ReferenceLossStatus is used by Climate/import, Waterfall and OfficialReportModal; the waterfall stage description also carries policy/replay text. No legacy arithmetic branch, automatic research adoption or numerical-loss formula edit was introduced. `test-reference-policy.ts` covers computed/unavailable leaf identity, a preserved historical v1 contract fixture, raw project-schema round trip, serialized waterfall and rendered bilingual disclosure. `verify-export-artifact-readback.ts` now reopens real DOCX/XLSX/JSON files for version/policy/replay fields and restores/recomputes raw annual inputs. It is writer/readback integration, not every real-browser export path or real-project historical replay.

The43existing fixture documents changed only explicit soiling policy/version/limitations metadata. Both numerical projection hashes and strict non-policy projections compare equal before/after (inputs, tolerances, scientific outputs, method/source strings unchanged). Python generators now declare the new **contract metadata**; numerical targets were not copied from TypeScript or regenerated to fit a result. A separate old v1example remains byte-preserved. ADR-037 supersedes only ADR-036's version deferral.

### 2. Correctness/evidence

The independently supported d42dbad rainfall arithmetic is unchanged. The audit-supplied .1/.4 threshold witness is asserted as binary-input behavior, not pandas parity. An initial new-test fixture inherited maxLoss.08 with initialLoss.1 and was correctly rejected; corrected that test fixture to maxLoss.9, without changing production validation. Existing20Kimber and33annual integration fixtures continue to pass. The144-case cancellation suite still runs through core/coverage.

Six direct expressions (rain add/remove, strict threshold, cursor initialization/increment, right-closed window comparison) have full-output Python Fraction fixtures. Generation uses fresh O(n²) rational window reconstruction and rational loss arithmetic, no TypeScript execution. Regeneration is byte-identical. The unchanged harness verifies exact AST execution, independent full baseline output and executed output-changing mutations for all six. Five old registration IDs are absent from current AST; they are recorded as retired and their files are retained, not counted as coverage for replacements.

A draft buffer-allocation fixture was **rejected** by the harness because the allocation mutation was output-insensitive. It is not registered or credited. Eight nested rainUnits expressions still lack a compliant direct-export binding/evidence strategy; the allocation gap also remains. Against the original parent there are additional missing diode/electrical/solar/IAM expressions. `expression-gap-inventory.json` lists all remaining IDs/expressions rather than only the gate's first30messages. The reference harness, mutation rules, output comparison, directory scope and required-base selection are unchanged.

The first manifest update appended records after the independent grid-ledger generator's canonical tail and made its byte-level `--check` fail. Reapplied the existing generator's canonical registry order; no grid numerical fixture changed. Actual main/parent gates were then rerun and still FAIL for missing evidence. Default-HEAD `test:audit` passes all287registered fixture checks, but **does not examine the same diff as PR/push gates** and is not a replacement for the explicit9/51failures.

### 3. Runtime/delivery and CI investigation

Full repository lint, build, core tests, smoke, scoped coverage, priority mutation, physics registry, bilingual production Chromium annual import and DOCX/XLSX/JSON artifact readback pass locally. Full application-source checks were executed after final production edits; later changes were fixture registrations, their regression scripts and documentation, rechecked through direct registry/audit/export commands. Current production rainfall formulas were not changed during those later checks.

Read-only refreshed PR metadata confirms **draft OPEN / UNSTABLE**, remote head **d42dbad**, base **53d3821**, with15successful and10failed returned checks (PR/push runs counted separately). These are remote **old-head** results, not CI results for these uncommitted local changes. No remote rerun or publication is claimed.

- **Node:** failed remote step is `npm run test:audit`. Before retiring stale entries, local reproduction reached the stale-expression guard. After legitimate retirement/new evidence, local `test:audit` passes. Redirected full logs remain unavailable (EOF at signed log host), so this is a local reproduction/repair, not proof of every remote failure's root cause. The existing bounded annotation wrapper now exposes future audit failure tails while preserving the exact command and exit status.
- **Safari:** the actual check annotation reports `BLOCKED_NATIVE_DISK_ACCESS`, `NotReadableError`, reading24-byte`readable.json` in disk preflight. Source confirms this is before App/worker/PDF assertions. No App pass or underlying Mac/driver cause is inferred, no preflight bypass added. Native Mac reproduction/fix and complete Safari rerun remain required; WebKit is not a substitute.
- **Foundation:** annotations narrow its failure chain to `verify:uq:remaining` after three PASS lines, but do not expose complete final cause. A prior local dist inspection found a1003091-byteindex against the unchanged1000000-byteper-JS-file limit; source identity of that pre-existing dist was not independently sealed, so it is not treated as exact-head root-cause proof. Shared pure reference kernels now have their own chunk; no limit raised, file filter changed or total-startup-byte reduction claimed. The verifier now always logs budget outcome/largest chunks. Final explicitly pinned `verify:uq:remaining` passes its nested worker, archive and ESLint checks and budget (largest index991471bytes). Full optional foundation/reference integration is not claimed.

Two attempted UQ runs failed because system Python lacked the pinned packages. The second runner computed but did not forward its environment mapping; it was not genuinely pinned. Corrected to the explicit command `PVLIB_PYTHON="$PWD/.cache/main-audit/venv/bin/python" npm run verify:uq:remaining`, which exited0. Failed attempts are retained, not relabeled as product defects or successful checks. Effective Python3.11.2/pvlib0.13.1 versions are recorded. Generated UQ receipts from successful local execution are archived separately; historical tracked UQ receipts are restored byte-for-byte, not silently overwritten by this follow-up. Host timestamps are observed runner values, not trusted calendar evidence.

## Handoff / stops

Durable receipt: `pr56-provenance-verification.json`; logs, JSON snapshots, migration proof, retired IDs and complete gap inventory: `pr56-provenance-evidence/`. Raw logs retain their original whitespace; signed log URLs are not retained. No commit, push, PR update, merge or release performed in this work turn. A fresh exact-source remote matrix requires publication; current failures and missing evidence still prohibit merge/release. Rollback and historical-output cautions: ADR-037.
