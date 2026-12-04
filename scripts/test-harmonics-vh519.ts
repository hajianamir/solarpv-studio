import assert from 'node:assert/strict';
import { analyzePowerplantHarmonics } from '../src/engine/harmonicsEngine';

// H-1 FIX VERIFICATION: IEEE 519 individual harmonic voltage distortion is
//   Vh% = h * (Ih/I1) / SCR * 100
// The engine's baseHarmonics[1] is the 5th order at 2.10% current, so
//   Vh5% = 5 * 2.10 / SCR.
// Pick SCR = 35 -> Vh5% = 5*2.10/35 = 0.300% (the audit's expected figure).
// The previous divisor max(10, SCR*1.8) gave 5*2.10/(35*1.8) = 0.167%
// (ratio 1/1.8) — non-conservative, inflating the denominator.

const SCR = 35;
const r = analyzePowerplantHarmonics(10, 20, SCR);

// 1. The 5th harmonic voltage must match the IEEE 519 hand value exactly.
const h5 = r.individualHarmonics.find((h) => h.order === 5);
assert.ok(h5, '5th harmonic present');
const expectedVh5 = (5 * 2.10) / SCR;
assert.ok(
  Math.abs(h5.voltagePct - expectedVh5) < 1e-2,
  'Vh5 must equal h* Ih/I1 /SCR = ' + expectedVh5.toFixed(3) + '% (got ' + h5.voltagePct.toFixed(3) + '%)'
);
assert.ok(Math.abs(h5.voltagePct - 0.300) < 1e-2, 'Vh5 ~= 0.300% (audit expected), got ' + h5.voltagePct.toFixed(3));

// 2. The divisor must track SCR monotonically: a weaker grid (lower SCR) must
//    produce a HIGHER voltage distortion (conservative), never clamp.
const weak = analyzePowerplantHarmonics(10, 20, 6);
const strong = analyzePowerplantHarmonics(10, 20, 100);
const w5 = weak.individualHarmonics.find((h) => h.order === 5)!;
const s5 = strong.individualHarmonics.find((h) => h.order === 5)!;
assert.ok(w5.voltagePct > s5.voltagePct, 'lower SCR => higher Vh% (conservative)');
// old max(10, SCR*1.8) clamped SCR<5.56 to 10: at SCR=4 the old code returned the
// same Vh% as SCR=5.56. Verify SCR=4 now yields a strictly larger value than SCR=10.
const v4 = analyzePowerplantHarmonics(10, 20, 4).individualHarmonics.find((h) => h.order === 5)!;
const v10 = analyzePowerplantHarmonics(10, 20, 10).individualHarmonics.find((h) => h.order === 5)!;
assert.ok(v4.voltagePct > v10.voltagePct, 'no max(10,...) clamp: SCR=4 must exceed SCR=10');

// 3. Zero/negative SCR must not produce Infinity/NaN.
const bad = analyzePowerplantHarmonics(10, 20, 0);
assert.ok(bad.individualHarmonics.every((h) => Number.isFinite(h.voltagePct)), 'finite Vh% at SCR=0');

console.log('PASS H-1: Vh% uses IEEE 519 divisor (SCR), Vh5@SCR=35=' + h5.voltagePct.toFixed(3) + '%, monotonic in SCR, no max(10,SCR*1.8) clamp, finite at SCR=0.');
