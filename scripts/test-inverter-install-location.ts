import assert from 'node:assert/strict';
import { calculateEnvironmentalAging } from '../src/engine/environmentalAgingEngine';

// Area 2 (IEC 62109-1 / IEC 61853): the user selects WHERE the inverter is
// installed. 'outdoor' uses the outdoor ambient; 'enclosed' uses the user-
// entered enclosedAmbientTempC. Default (no override) keeps legacy behavior.

const base = {
  installationEnvironment: 'ground_mount' as const,
  ambientTempMaxC: 45,
  elevationM: 1000,
  inverterPnomAcKw: 100,
  moduleNoctC: 45,
  moduleTempCoeffPmpPct: -0.34,
};

// 1. Default (no override) on ground_mount => outdoors, legacy behavior.
const legacy = calculateEnvironmentalAging(base);
assert.equal(legacy.inverterImpact.isInstalledIndoors, false, 'default ground_mount => outdoor inverter');
assert.ok(legacy.inverterImpact.totalInverterDeratePct > 0, 'legacy outdoor inverter has thermal derate at 45C outdoor');

// 2. Explicit 'enclosed' with a cool user temp => indoors, no derate.
const enclosedCool = calculateEnvironmentalAging({ ...base, inverterInstallLocation: 'enclosed', enclosedAmbientTempC: 28 });
assert.equal(enclosedCool.inverterImpact.isInstalledIndoors, true, 'enclosed override => indoor');
assert.equal(enclosedCool.inverterImpact.effectiveAmbientTempC, 28, 'enclosed uses user-entered 28C');
assert.equal(enclosedCool.inverterImpact.totalInverterDeratePct, 0, 'no derate at 28C enclosed');

// 3. Enclosed but HOT user temp (>45C) => IEC 62109-1 derate still applies indoors.
const enclosedHot = calculateEnvironmentalAging({ ...base, inverterInstallLocation: 'enclosed', enclosedAmbientTempC: 55 });
assert.equal(enclosedHot.inverterImpact.isInstalledIndoors, true);
assert.equal(enclosedHot.inverterImpact.effectiveAmbientTempC, 55, 'enclosed uses user-entered 55C');
assert.ok(enclosedHot.inverterImpact.totalInverterDeratePct > 0, 'IEC 62109-1 derate applies indoors above 45C');
// (55-45)*1.5 = 15% thermal derate expected
assert.ok(Math.abs(enclosedHot.inverterImpact.totalInverterDeratePct - 15) < 0.5, 'expected ~15% derate at 55C enclosed');

// 4. Explicit 'outdoor' even on a shed (legacy would be indoor).
const forcedOutdoor = calculateEnvironmentalAging({ ...base, installationEnvironment: 'industrial_shed' as const, inverterInstallLocation: 'outdoor' });
assert.equal(forcedOutdoor.inverterImpact.isInstalledIndoors, false, 'outdoor override on shed => outdoor inverter');

// 5. Enclosed with NO user temp falls back to outdoor ambient (no invented setpoint).
const enclosedNoTemp = calculateEnvironmentalAging({ ...base, inverterInstallLocation: 'enclosed' });
assert.equal(enclosedNoTemp.inverterImpact.effectiveAmbientTempC, 45, 'enclosed w/o user temp falls back to outdoor ambient');

console.log('PASS Area 2: inverter install-location override (outdoor/enclosed) honored; enclosed uses user temp; IEC 62109-1 derate applies indoors above 45C; absent temp falls back to ambient.');
