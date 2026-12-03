/**
 * Phase-3 remediation (C-3 / audit finding F-02): pin the thermalDerate
 * mounting-screen assumptions AND the unvalidated-source disclosure so a future
 * edit cannot silently turn a WARN green.
 *
 * Why this is a pinning gate, not a physical validation:
 *  - The mounting deltas (+14 industrial shed / +6.5 rooftop flat concrete / 0
 *    ground) are UNVALIDATED screening assumptions. The engine honestly labels
 *    every result `source: 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS'`.
 *    These offsets have NO independent empirical basis; they exist only to
 *    bias the hot-design cell temperature conservatively.
 *  - This test pins those offsets to their current disclosed values so that a
 *    change requires an explicit, reviewed edit here (and per AGENTS.md an ADR),
 *    and independently asserts the unvalidated-source disclosure survives. It
 *    does NOT validate the offsets against Faiman/King/IEC 61853, does not
 *    endorse them as physical, and does not remove the WARN label.
 *
 * Independent reference: the NOCT cell-temperature ratio
 * T_cell = T_amb + (NOCT - 20) * G / 800 is independently confirmed at the
 * reference G=800 condition by scripts/fixtures/physics/
 * noct-linear-module-temperature-2020.json (asserted in test-phase2-thermal-owner.ts).
 * Here G defaults to 1000 for the hot-design screen, giving 1.25x the 800 W/m2
 * rise - a deliberately conservative string-sizing screen, NOT the NOCT
 * reference-condition energy evaluation.
 */
import assert from 'node:assert/strict';
import { calculateThermalDerate, calculateAnnualThermalDerate } from '../src/engine/core/thermalDerate';

const MODULE = { noctC: 45, tempCoeffPmpPct: -0.3 };

// The three mounting deltas are unvalidated screening assumptions. Pin each to
// its current disclosed value; changing one requires an explicit reviewed edit.
for (const [environment, expectedDelta] of [
  ['ground_mount', 0],
  ['industrial_shed', 14],
  ['rooftop_flat_concrete', 6.5],
] as const) {
  const r = calculateThermalDerate({
    module: MODULE,
    ambientTempMaxC: 40,
    installationEnvironment: environment,
  });
  assert.equal(r.mountingDeltaTC, expectedDelta,
    `${environment}: unvalidated mounting offset must remain ${expectedDelta} C`);
  // The unvalidated-source disclosure must survive on every mounting path so a
  // WARN can never be silently turned green.
  assert.equal(r.source, 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS',
    `${environment}: unvalidated-source disclosure must be preserved`);
  assert.ok(r.mountingDeltaTC === expectedDelta,
    'mountingDeltaTC must stay first-class on the result');
}

// Ground vs rooftop ordering: the hot-design screen must be monotonically more
// conservative (higher cell temperature -> higher derate) as mounting offset rises.
const ground = calculateThermalDerate({ module: MODULE, ambientTempMaxC: 40, installationEnvironment: 'ground_mount' });
const shed = calculateThermalDerate({ module: MODULE, ambientTempMaxC: 40, installationEnvironment: 'industrial_shed' });
const roof = calculateThermalDerate({ module: MODULE, ambientTempMaxC: 40, installationEnvironment: 'rooftop_flat_concrete' });
assert.ok(shed.cellTempHotC > roof.cellTempHotC && roof.cellTempHotC > ground.cellTempHotC,
  'Hot-design cell temperature must increase with the unvalidated mounting offset');
assert.ok(shed.deratePct > roof.deratePct && roof.deratePct > ground.deratePct,
  'Hot-design derate must increase with the unvalidated mounting offset');

// Independent NOCT arithmetic witness at G=1000: rise = (45-20)*(1000/800) = 31.25,
// so hot cell = 40 + 0 + 31.25 = 71.25 (ground). The 1000/800 = 1.25 factor is the
// deliberately conservative hot-design screen, not the G=800 NOCT reference.
assert.ok(Math.abs(ground.cellTempHotC - 71.25) < 1e-9,
  'Ground NOCT hot-design arithmetic must stay (45-20)*(1000/800)=31.25');

// Annual vs hot-design divergence: the hot-design path uses the max ambient and
// G=1000, the annual path uses the mean ambient and the same NOCT ratio. The
// overestimation delta must stay positive and finite (it is a screening quantity,
// not a bound on total forecast error).
const cmp = calculateAnnualThermalDerate({
  module: MODULE,
  ambientTempMaxC: 40,
  ambientTempMeanC: 20,
  installationEnvironment: 'ground_mount',
});
assert.ok(Number.isFinite(cmp.thermalOverestimationPts) && cmp.thermalOverestimationPts > 0,
  'Hot-design vs annual-mean overestimation must remain a positive finite screening delta');
assert.equal(cmp.hotDesignDeratePct, ground.deratePct,
  'Hot-design comparison must use the same G=1000 ground path');

console.log('PASS mounting-screen pinning: 3 unvalidated mounting offsets pinned (0/+6.5/+14 C), unvalidated-source disclosure preserved on every path, conservative ordering + independent NOCT G=1000 arithmetic + hot/annual overestimation witness. Mounting offsets are UNVALIDATED screening assumptions, NOT validated against Faiman/King/IEC 61853; the G=1000 hot-design temperature is a conservative screen, not the NOCT reference-condition energy value.');
