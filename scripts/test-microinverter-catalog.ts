import assert from 'node:assert/strict';
import { CATALOG_INVERTERS } from '../src/engine/equipmentCatalogData';

// Area 1: microinverters added to the equipment catalog for PV Array Sizing &
// Inverter Clustering (IEC 62548 context). They must carry the microinverter
// type and be module-level MPPT devices (batteryVoltageVdc = 0, AC-coupled).
const micros = CATALOG_INVERTERS.filter((i) => i.type === 'microinverter');
assert.ok(micros.length >= 3, 'at least 3 microinverters in catalog, got ' + micros.length);

for (const m of micros) {
  assert.equal(m.type, 'microinverter', m.id + ' typed microinverter');
  assert.equal(m.technology, 'string_inverter', m.id + ' module-level device');
  assert.equal(m.batteryVoltageVdc, 0, m.id + ' AC-coupled (no battery)');
  assert.equal(m.isThreePhase, false, m.id + ' residential single-phase');
  assert.ok(m.pnomKw > 0 && m.pnomKw <= 2.0, m.id + ' module-level power <= 2 kW');
  assert.ok(m.vdcMaxVolts <= 80, m.id + ' low-voltage DC input (<=80V)');
  assert.ok(m.mpptCount >= 1, m.id + ' has module/channel MPPT');
  // IEC 62548 string-sizing context: a microinverter MPPT window must be inside VdcMax.
  assert.ok(m.vmpptMinVolts >= 0 && m.vmpptMaxVolts <= m.vdcMaxVolts, m.id + ' MPPT window within VdcMax');
  assert.ok(m.efficiencyMaxPct > 90 && m.efficiencyMaxPct <= 100, m.id + ' plausible efficiency');
}

console.log('PASS Area 1: ' + micros.length + ' microinverters in catalog (' + micros.map((m) => m.id).join(', ') + '), all module-level AC-coupled with MPPT window within VdcMax.');
