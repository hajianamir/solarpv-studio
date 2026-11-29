# PR59 independent review follow-up — R-01 / R-02

Reviewed candidate: `36a744add34a2b21d04b893845387c8ecf46054a`; working branch remains `arena/5cde4a22-solarpv-studio`. This follow-up does not overwrite the independent review or the original candidate receipts. It is author remediation and bounded verification, not independent acceptance or certification. **Do not merge yet:** remote required checks, including native Safari, must be green and independently reviewed.

## R-01 — adjacent groundwater helper

Confirmed the contradictory helper was outside the previously tested `drainage-screen` container. The old `(groundwaterDepthM ?? Infinity)` branch represented missing groundwater as deep and safe for driven piles. Removed that branch and all pile-safety conclusions from the helper at every depth.

- Missing/cleared: explicitly unknown, site investigation required, pile suitability/safety not assessed.
- Supplied shallow/deep: supplied depth is unverified; site-specific engineering is required and the input establishes neither suitability nor safety.
- Both English and Persian have these boundaries. The scenario provenance disclosure remains; it is not substituted for checking adjacent text.
- Added stable `DEFAULT_STRUCTURAL_CITY` identity without changing its values. The new initial-supplied/clearing test exposed an existing rerender issue: the inline fallback city literal triggered override synchronization and reapplied a cleared supplied depth. The stable default prevents an internal field edit from masquerading as a changed city prop.

Actual Chromium/React tests now inspect `groundwater-input-guidance` and the input itself, not only the separate scenario container. They cover initially missing/default, edits to1m/5m, clearing, initially supplied5m override and clearing that override, in both languages. The helper never claims driven-pile safety. An initial failed test capturing the supplied-depth clearing issue is preserved as `pr59-followup-evidence/browser-attempt1.txt`; corrected full rerun passes in `browser.txt`.

No drainage/groundwater model equation, parameter, classification threshold or engineering design was added or calibrated. The extracted fallback retains the original absence of design daylight/night-hour fields; it is typed as the existing subset rather than inventing values to satisfy a full-city type. Two failed type-check attempts during that extraction are preserved in `lint-attempt1.txt` and `lint-attempt2.txt`; the corrected lint rerun passes.

## R-02 — historical Git objects in matrix audit

The affected `build-and-test` matrix in `.github/workflows/ci.yml` now uses `actions/checkout@v4` with `fetch-depth: 0`, matching the reference gate's history requirement. An explicit preflight checks both immutable required commits with `git cat-file -e ...^{commit}` before installing/running the matrix tests. Matrix versions and the exact engineering-audit command are unchanged. No missing-base fallback, skip, `continue-on-error`, threshold reduction, altered verifier or changed historical base is introduced.

Static workflow regression in `test-continuation-findings.ts` checks the affected job's full-history setting, both object checks, and retention of the exact audit command. This is only a workflow structure assertion; actual command execution was also performed:

1. Created a separate local depth-one clone of the candidate branch, with follow-up files and shared installed dependencies. No active-branch switch or production-tree restoration was used.
2. Ran **`node scripts/ci-command.mjs npm run test:audit`**. It failed with the historical-object absence (exit1,24.00s).
3. Fetched full history into that same clone and verified both exact objects.
4. Reran the **same command**: exit0,39.93s.

See `depth-one-audit.txt`, `full-history-audit.txt`, and `shallow-replay.json`. This establishes the local dependency failure and remedy. It remains a strong candidate explanation, **not proof of the exact old remote exception**, because job annotations do not include that exception. `node22-job.json` confirms the old remote named engineering-audit step failed. The persisted opt-in reproducer is `scripts/test-ci-history-replay.py`; it refuses to overwrite an existing clone and requires the workdir inside `.cache`:

```sh
npm ci
python scripts/test-ci-history-replay.py --workdir .cache/pr59-history-replay-new
```

The replay's local branch/history and shared dependency installation are disclosed; it is not a remote Actions checkout or all-platform CI pass.

## Local verification

Evidence: `docs/audit/pr59-followup-evidence/`.

- PASS `npm run test:uq:display`: extended bilingual actual-browser cases plus existing real Worker/quantile/PDF/structural regressions.
- PASS isolated shallow-failure/full-history-success replay above.
- Sequential final `npm run test:all`, `npm run lint`, `npm run test:smoke`, `npm run test:coverage`, `npm run build`: results recorded in their logs. Lint retains93warnings/0errors. Core output retains its retired/unverified bifacial target WARN; it is not relabelled as field validation.
- Historical-expression gate requirements/registry remain unchanged; no parallel mutation/lint runs are used for this campaign.
- `git diff --check` and content-hash receipt replay are recorded at handoff.

## Native Safari and remote acceptance — still OPEN

`ci-before.json` identifies the remote candidate/status snapshot. At inspection, old candidate Node20/22/24 build jobs and native Safari failed, while the named physics-reference, container, UQ, Windows/Chromium/WebKit and other bounded jobs had passed. Those are results for the old candidate, not the follow-up head.

The actual Safari check annotation (`safari-annotations.json`) reports `BLOCKED_NATIVE_DISK_ACCESS` / `NotReadableError: The I/O read operation failed` when a selected temporary JSON file is read in the native Safari disk preflight, before application archive parsing. File size/name/path/hash were present. No root cause is established: do not infer an application regression, permissions diagnosis or platform equivalence from this alone.

This sandbox is Linux and has no native Safari runtime. **No Safari test, workflow gate, disk assertion, required check, permission boundary or expected outcome was bypassed or weakened.** No synthetic/browser-Blob read substitutes for genuine disk input; Playwright WebKit does not establish native Safari success. A qualified native runner/operator must diagnose the failed disk access and produce a successful unchanged native workflow (or a justified separately reviewed platform fix). Remote logs requiring unsupported download hosts were not treated as acquired evidence; available GitHub job/annotation JSON is retained.

Publication should rerun CI on the exact follow-up commit. Until its required checks pass, and the independent reviewer rechecks R-01 plus the history fix, merge remains blocked. The broader standards, measured site/field, financial/structural validity, security/platform and independent-audit obligations stay open.
