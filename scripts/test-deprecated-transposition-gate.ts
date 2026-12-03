/**
 * Phase-2 modernization (B-2 / audit finding F-08): adoption gate for the
 * deprecated constant-transposition annual-yield screen.
 *
 * `calculateUnifiedAnnualYield` (src/engine/core/annualYieldEngine.ts) applies a
 * HARDCODED scalar GHI->POA transposition (1.168 fixed tilt / 1.25 tracker). This
 * is NOT the canonical `legacy_latitude_tilt_screen_v1` POA policy (see
 * scalarTransposition.ts) and is NOT a physical, weather-driven transposition.
 * It is retained only as a deprecated exported compatibility API.
 *
 * This test enforces, as a STATIC source boundary, that the deprecated
 * constant-transposition helper cannot silently re-enter the production
 * annual-energy or financial input paths. If a future edit wires it back in,
 * this gate fails and forces an explicit ADR + registered adoption-gate review
 * (per AGENTS.md R-04: research/heuristic results are never auto-adopted into
 * financial/annual-energy inputs).
 *
 * Static source inspection only; not a numerical validation.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

// The deprecated helper must still exist (retained exported API, unchanged arithmetic).
const annualYieldSrc = read('src/engine/core/annualYieldEngine.ts');
assert.match(annualYieldSrc, /export function calculateUnifiedAnnualYield/, 'Deprecated compatibility export must remain');
assert.match(annualYieldSrc, /const transpositionGain = hasTracker \? 1\.25 : 1\.168;/,
  'Deprecated constant-transposition arithmetic must remain unchanged (1.168/1.25), only gated');
assert.match(annualYieldSrc, /@deprecated/, 'The deprecated helper must keep its @deprecated marker');

// Production financial + canonical annual-energy routes must NOT import the
// deprecated constant-transposition helper. The ONLY permitted occurrence of the
// identifier anywhere in src/ is its own export declaration; any call site
// (a 'calculateUnifiedAnnualYield(' invocation) is a regression that would
// re-introduce a non-physical constant transposition into an energy path.
const annualSrc = read('src/engine/core/annualYieldEngine.ts');
const identifier = /\bcalculateUnifiedAnnualYield\b/g;
const occurrences = annualSrc.match(identifier) ?? [];
assert.equal(occurrences.length, 1, 'Deprecated helper must be referenced only by its single export declaration');
assert.match(annualSrc, /export function calculateUnifiedAnnualYield\(/, 'The single reference must be the export declaration');
assert.ok(!/\bcalculateUnifiedAnnualYield\s*\(/.test(annualSrc.replace('export function calculateUnifiedAnnualYield(', '')),
  'The deprecated helper must not be invoked anywhere in its own module');
for (const p of [
  'src/engine/financialEngine.ts',
  'src/engine/core/financialContract.ts',
  'src/engine/waterfallLossEngine.ts',
  'src/engine/waterfallArgs.ts',
]) {
  assert.ok(!identifier.test(read(p)),
    `${p} must not consume the deprecated constant-transposition annual-yield helper`);
  identifier.lastIndex = 0;
}
// Repository-wide: no other src/ module may invoke it either.
const { execFileSync } = await import('node:child_process');
const hits = execFileSync('git', ['-C', '.', 'grep', '-l', 'calculateUnifiedAnnualYield', '--', 'src/'], { encoding: 'utf8' })
  .split('\n').filter(Boolean);
assert.deepEqual(hits.sort(), ['src/engine/core/annualYieldEngine.ts'],
  'Only the defining module may mention the deprecated constant-transposition helper');

// The deprecated path must not adopt the canonical latitude/tilt POA policy:
// its transposition is a distinct, separately-disclosed constant, and the live
// routes use computeConfiguredWaterfall instead.
const scalarSrc = read('src/engine/core/scalarTransposition.ts');
assert.match(scalarSrc, /legacy_latitude_tilt_screen_v1/,
  'Canonical scalar transposition policy name must remain disclosed');
assert.ok(!/1\.168/.test(scalarSrc.replace(/anchored at 1\.168/, '')),
  'scalarTransposition must not hardcode the deprecated fixed-tilt 1.168 gain in its formula');

// The canonical financial engine must not depend on the non-physical constant
// transposition module at all (it is a screening-only display helper).
const finSrc = read('src/engine/financialEngine.ts');
assert.ok(!/scalarTransposition/.test(finSrc),
  'financialEngine must not depend on the scalar latitude/tilt transposition screen');

console.log('PASS deprecated constant-transposition adoption gate: helper retained unchanged, zero production consumers, financial/annual-energy routes and scalar policy boundaries intact. Static source boundary only, not a numerical validation.');
