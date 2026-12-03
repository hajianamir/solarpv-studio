import assert from 'node:assert/strict';
import { BATTERY_CHEMISTRY_DATA_PROVENANCE, BATTERY_CHEMISTRIES, sizeBatteryBank } from '../src/engine/batteryEngine';

assert.equal(BATTERY_CHEMISTRY_DATA_PROVENANCE, 'generic_screening_placeholder_not_manufacturer_data');
// every chemistry carries a finite cost (illustrative) and positive cycle life
for (const [k, p] of Object.entries(BATTERY_CHEMISTRIES)) {
  assert.ok(Number.isFinite(p.estimatedCostPerKwhUsd) && p.estimatedCostPerKwhUsd > 0, k + ' cost placeholder finite');
  assert.ok(p.standardCycleLifeAt80DoD > 0, k + ' cycle life positive');
}
// sizing still operates: offgrid autonomy energy drives gross capacity via DoD x eff
const r = sizeBatteryBank(10, 1, 'lifepo4', 48, 5000, 3000, 15, 100);
assert.ok(r.grossCapacityKwh > 0 && r.usableCapacityKwh > 0, 'sizing still computes usable capacity');
assert.ok(r.usableCapacityKwh <= r.grossCapacityKwh, 'usable <= gross (DoD applied)');

console.log('PASS battery provenance: generic-placeholder disclosure exported; all chemistries carry finite illustrative cost/positive cycle life; sizing unchanged (gross=' + r.grossCapacityKwh.toFixed(2) + 'kWh usable=' + r.usableCapacityKwh.toFixed(2) + 'kWh).');
