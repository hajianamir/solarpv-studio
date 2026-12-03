import assert from 'node:assert/strict';
import {
  calculateCellTemperature,
  calculateThermalDerate,
  FAIMAN_DEFAULT_U0,
  FAIMAN_DEFAULT_U1,
} from '../src/engine/core/thermalDerate';

// 1. Default NOCT path unchanged: ground mount, G=1000, NOCT=45 -> rise = 0 + 25*1.25 = 31.25
const noct = calculateCellTemperature({ model: 'noct', ambientTempC: 30, noctC: 45, irradianceWm2: 1000, installationEnvironment: 'ground_mount' });
assert.equal(noct.model, 'noct');
assert.equal(noct.evaluated, true);
assert.equal(noct.cellTempC, 30 + 31.25);
assert.equal(noct.source, 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS');

// legacy calculateThermalDerate ground-mount hot cellTempHotC must match the noct path
const legacy = calculateThermalDerate({ module: { noctC: 45, tempCoeffPmpPct: -0.34 }, ambientTempMaxC: 30, installationEnvironment: 'ground_mount' });
assert.equal(legacy.cellTempHotC, noct.cellTempC, 'legacy NOCT default must remain identical');

// 2. Faiman hand fixture: T = 30 + 1000/(25 + 6.84*2) = 30 + 1000/38.68 = 55.8546...
const f = calculateCellTemperature({ model: 'faiman', ambientTempC: 30, irradianceWm2: 1000, windSpeedMs: 2.0 });
const expected = 30 + 1000 / (FAIMAN_DEFAULT_U0 + FAIMAN_DEFAULT_U1 * 2.0);
assert.equal(f.model, 'faiman');
assert.equal(f.evaluated, true);
assert.equal(f.cellTempC, expected);
assert.ok(Math.abs(f.cellTempC - 55.8532) < 1e-2, 'Faiman hand fixture 30 + 1000/38.68 = 55.8532');
assert.equal(f.source, 'FAIMAN_IEC_61853');

// 3. Faiman without wind MUST NOT silently fall back to NOCT.
const fw = calculateCellTemperature({ model: 'faiman', ambientTempC: 30, irradianceWm2: 1000 });
assert.equal(fw.evaluated, false, 'Faiman without wind must be unavailable, not silently evaluated');
assert.ok(Number.isNaN(fw.cellTempC), 'unavailable Faiman yields NaN, never a NOCT number');
assert.ok(fw.unavailableReason && /wind/i.test(fw.unavailableReason));
assert.equal(fw.model, 'faiman');

console.log('PASS thermal cell-temperature: default NOCT unchanged (' + noct.cellTempC.toFixed(2) + 'C), Faiman IEC 61853 opt-in matches hand fixture (' + f.cellTempC.toFixed(3) + 'C), Faiman without wind returns unavailable (no silent NOCT fallback).');
