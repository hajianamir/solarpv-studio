# CI repair: maintained soil expectations and validation-contract references

## Scope

Parent: published `31a3d8d700be13348063a3fd191021dd756d51fa`. Branch: `arena/891417ee-solarpv-studio`. Governing session date: 2026-11-03; runtime/Git timestamps use the sandbox clock and are not silently rewritten. Prior auditor reports are supplied testimony, not agent-executed results; the two causes were independently reproduced here before repair.

This increment repairs CI causes. It does **not** finish full R1, R2, legacy snapshot migration, negative caching, production parity, model/field evidence, platform validation or owner ratification. No merge or release authority is implied.

## Repairs

### Maintained remediation suite

`scripts/verify-audit-remediation.ts` retains the original four unsupported payloads as explicit typed-rejection assertions. The weighted triad retains its exact 23.3% clay witness through the error's immutable normalized texture. Existing dense-soil success/formula/provenance coverage remains. Separate supported variants retain staggered/corrupt/missing-pH provenance coverage. Final suite: **78 assertions**, not a reduced count. These changed expectations are documented in ADR-048 and CHANGELOG and remain subject to owner ratification.

### Five validation expressions

The existing reference gate remains **byte-unchanged**. There is no new exclusion, allowlist, binding bypass, visit bypass, metadata-only sensitivity waiver or accepted warning. Five records use the ordinary zero-tolerance exact-output and operator-mutation machinery:

- `45a755d72c8e`: zero-energy/evaluated status
- `547061fdf01e`: nonempty invalid-path list
- `618c9f432b6f`: evaluated-status acceptance
- `646f3646f0fe`: strict zero comparison
- `bc0d85159a60`: negative path comparison

Generator: `scripts/fixtures/physics/generate-convergence-contract-reference.py` (Python standard library only). It imports no production code and captures no production output. Expected positive reports derive from rational arithmetic on independently declared equal 100 kWh paths; the nonempty invalid-path row substitutes -1 kWh and follows the declared rejection contract. Source attribution is ECMA-262 language semantics plus ADR-047's software acceptance policy. Fixture metadata and reference titles explicitly say **software contract, NOT physical validation**. Signed-zero/nonfinite/missing/wrong-type truth-table tests remain maintained under `test:gateway`.

The historical manifest/folder names do not convert software semantics into physics. These witnesses establish implementation agreement and exact-node sensitivity, not annual energy accuracy, field applicability, standards conformity or bankability.

Invalid-input diagnostics now use typed `null` instead of nonfinite numeric placeholders. This aligns runtime/TypeScript with JSON's absence representation without substituting zero. The explicit invalid-path status/list remains authoritative. Positive-energy output/threshold and the existing zero-energy policy are unchanged.

## Preserved failures

- `remediation-red.txt`: original maintained suite aborts on `UnsupportedSoilTextureError`.
- `physics-red.txt`: five missing records reproduce the reported gate failure.
- `physics-first-after.txt`: initial positive-row fixture for `invalidPathNames.length > 0` fails output sensitivity because the gate's `>`→`<` mutant also evaluates false for an empty list. The gate was not changed. A separately specified negative-input row now exercises a genuinely sensitive nonempty branch.
- `physics-second-after.txt`: successful gate execution after the invalid-row and explicit-null repair.

No failed receipt was relabeled PASS or overwritten. New terminal logs have trailing whitespace normalized for patch hygiene, not result-line deletion. Earlier R1/R3 artifacts are untouched.

## Execution and evidence

Working-tree target gates ran in **three separate process executions each**, followed by gateway, lint, build, benchmarks, smoke and core coverage. The worktree contains unrelated desktop/microinverter work, so a separate candidate was also tested:

1. Archive published `31a3d8d` into ignored `.cache/ci-repair/isolated`.
2. Overlay exactly the changed annual-yield engine, state test, comprehensive remediation test, five new fixtures and a manifest containing only the published records plus those five. No desktop/microinverter overlay.
3. Run a separate `npm ci`.
4. Run both target gates three times, then gateway/lint/build/benchmarks/smoke/core coverage. Git reads use the repository's existing full-history object database with `GIT_WORK_TREE` set to the isolated candidate; this is not a new branch or independent auditor execution.

Every listed final command exited zero; exact statuses are in `exits.txt`. Isolated physics gate reports **five** changed expressions, excluding the unrelated 45 microinverter fixtures present in the worktree. Lint retains **93 warnings, zero errors**. Benchmarks retain the bifacial stored-target WARN. Smoke is 5/5 in-memory, not browser E2E. Coverage is core-only.

Reproduce from a checkout of the published successor commit:

```bash
npm ci
npm run test:remediation
PHYSICS_DIFF_BASE=origin/main npx tsx scripts/verify-physics-reference-gate.ts
env -u VITE_REAL_INTERNET REAL_INTERNET=true npm run test:gateway
npm run lint
npm run build
npm test
npm run test:smoke
npm run test:coverage
```

Regeneration is `python3 scripts/fixtures/physics/generate-convergence-contract-reference.py`; inspect the diff rather than treating regeneration as automatic approval.

## Full-chain follow-up after the first push

The first pushed repair (`fab5132`) passed remote Physics Registry, Windows operational validation, standalone container and independent CAD checks. Its Linux benchmark jobs failed; a diagnostic-only successor (`7d2f0f0`) reran the same benchmark entry point with bounded Checks annotations and preserved exit status. All three benchmark steps then passed, so no deterministic benchmark cause has been established or claimed. Full CI still failed at the later aggregate audit step.

Running the complete `test:audit` chain, not only its component gates, exposed two integration obligations introduced by adding records:

1. `generate-grid-import-ledger.py --check` byte-checks the UTF-8 manifest and places its owned ledger records last. The new generator had changed Unicode serialization and appended after that owned group. The convergence generator now preserves UTF-8 serialization and the established trailing ledger group; the ledger generator/check itself is unchanged.
2. `test-m02-rebuild.ts` intentionally pins the exact registered-record count. It must increase from 349 to **354** for the five additional contract witnesses; no historical fixture is removed, no coverage threshold is reduced, and all registered exact-node witnesses still execute. The unrelated worktree microinverter increment remains excluded from the published repair (its local total is separately 399).

The local archive initially lacked required historical Git objects because this restored checkout was shallow. Those failures are retained in `full-audit-{1,2,3}.txt`; `git fetch --unshallow origin` repaired the prerequisite, matching the existing CI checkout policy. `full-history-audit-*` then reproduced the exact count mismatch. This is not treated as grounds to remove the historical checks. `full-audit-red.txt` retains the initial full-chain manifest failure. Final full-chain results are recorded separately without overwriting those failures.

## Acceptance boundary

- Local implementation: IMPLEMENTED for the two CI causes and nullable diagnostic representation.
- Local verification: VERIFIED_WITHIN_SCOPE for the above assertions and isolated candidate.
- Remote matrix: pending at commit time; fetch actual run results after push. A queued/running run is not PASS; any failed required job blocks merge.
- Release: NOT_ASSESSED. No structural-suitability or conformity approval.

Prior CI Pipeline runs `46623407439` and `46635553929` were confirmed completed failures; their separate foundation workflows succeeded. Their detailed external log service was not accessible in this environment. Local reproduction establishes the software causes without inventing downloaded logs. New remote outcomes must be recorded separately, not inferred from local tests.

The broader remediation stays PARTIAL. R1 cross-consumer unknown-strength enforcement and provenance-aware migration are next in engineering-risk order; R2 needs an approved frost/Broms basis. Owner sign-off and independent physical/model/field/platform evidence cannot be self-awarded by this implementation.

Final isolated `npm run test:audit`: **three separate executions PASS** after the canonical-manifest and 354-record inventory repairs. All failed prerequisite/integration attempts remain preserved. No physical gate or historical expression check was waived. New remote results must still be inspected before any CI-green claim.
