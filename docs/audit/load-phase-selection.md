# Equipment-driven AC phase selection — implementation receipt

2026-11-03; branch `arena/826b3d6e-solarpv-studio`; base `3c4132040d4b6a0c3d446c4f09bbfb10616661c3`, plus uncommitted working-tree patch. Local Linux, installed lockfile dependencies. No commit, push, PR, merge or release performed.

Implementation: IMPLEMENTED. Verification: VERIFIED_WITHIN_SCOPE for ADR-043 AC-P1–P5. Release: NOT_ASSESSED; no independent engineering/platform acceptance claimed. Historical native Safari selected-file failure is not resolved or waived here.

## Result and ownership

`src/engine/loadProfiles.ts` owns equipment-driven topology. Previously automatic single-phase loads were always spread over three legs, understating the single supply's maximum-leg demand and showing a fictitious balance. Now single-only lists aggregate on L1, L2/L3 are zero, current uses L-N voltage/PF and inter-phase unbalance is inapplicable. Only installed positive-power/quantity AC three-phase items enable three legs. Zero schedule retains installation requirements. Missing legacy phase is single, DC tags cannot enable three AC legs. Input objects and serialized manual assignments are retained unchanged.

`LoadProfilingTab` displays the effective topology in fa/en, hides nonexistent supply legs, disables inter-leg selection in single-phase mode, and explains saved assignments/hardware compatibility. Existing App inverter sizing consumes corrected topology and maximum-leg demand; real selected three-phase inverter per-leg limits remain enforced. Generator sizing consumes unchanged AC total/surge. Protection phase inputs describe independent feeder/hardware requirements, not an automatically inferred utility connection. Reports inherit corrected engineering load analysis. See ADR-043 for complete consumer audit and rollback.

## Acceptance evidence

All paths below relative to `docs/audit/load-phase-evidence/`. Checks exited 0:

| Check | Evidence | Scope |
|---|---|---|
| `npm run test:load:phase` (run twice) | focused.txt | AC-P1–P5: engine aggregation/current, energy invariance, mixed balance, mode transitions, DC/empty/zero/legacy controls, schema restoration, inverter constraint; actual React/Chromium fa/en single→three→single controls and downstream receipt |
| `npm run lint` | lint.txt | Client/Node type checks and ESLint; 0 errors, 93 existing warnings |
| `npm test` | npm-test.txt | Aggregate regressions including new pure phase tests; retired unverified bifacial target remains WARN |
| `npm run test:smoke` | smoke.txt | 5/5 in-memory integration scenarios; not browser E2E |
| `npm run test:coverage` | coverage.txt | Existing configured coverage target, not whole-product path coverage |
| `npm run build` | build.txt | Production bundle |
| `npm run test:browser` | browser.txt | Existing full application Chromium suite, includes load phase/manual assignment/project save behavior |
| `npm run test:ui` | ui.txt | 81 layout checks, fa/en, dark/light, mobile/desktop, keyboard/print |
| `npx tsx scripts/test-m02-rebuild.ts` | exact-rebuild.txt | 349 exact-node baseline/binding/visit/mutation checks; 0 historical expression gaps |
| `npm run verify:physics-reference-gate` | reference-gate.txt | Three new topology comparison nodes, executed independent software-policy fixtures; no physical-validation claim |
| expression inventory | expression-inventory.json | 349 registered, no missing/stale/ambiguous entries; inventory itself not execution evidence |
| `git diff --check` | command exit 0 | Whitespace |

No failed validation attempts in this change. New three exact-node fixture targets are generated independently as explicit policy truth tables by `scripts/fixtures/physics/generate-load-phase-topology.py`, without importing/executing the app. They are software-contract witnesses, not field or standards reference measurements. All previous fixtures and numerical gates remain registered, with no exemptions. Gate count assertion updated only to include the three added nodes. The separate current tests use analytical P/V and P/(sqrt(3)V) expectations and preserve total Wh.

## Remaining boundaries

No claim of native Safari/Windows/container verification, utility-service confirmation, harmonic/transient modeling, field validation, whole-product certification or independent acceptance. No API topology adapter was changed; production owning function is consumed directly by the app. No project schema change or migration required. Do not reinterpret load-list topology as evidence that selected inverter/feeder hardware supports that connection. Rollback is a selective inverse patch, including fixture registrations and count assertion, followed by the same verification; saved user assignments remain intact.
