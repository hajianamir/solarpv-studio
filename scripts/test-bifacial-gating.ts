import assert from 'node:assert/strict';
import { rearGainPercent } from '../src/engine/bifacialGain';
import { resolveBifacialParams } from '../src/engine/equipmentCatalogData';

// Area 3: the "Bifacial Rear Irradiance Gain (First-Order Proxy)" waterfall row
// must appear ONLY when a bifacial module is selected. rearGainPercent returns
// 0.0 for monofacial modules, so the row is suppressed (annualYieldEngine gates
// it on bifacialGainPct > 0).

// Monofacial module (no bifacial flag).
const monoParams = resolveBifacialParams({ id: 'mono', modelName: 'Mono', manufacturer: 'X', pmpWatts: 550 } as never);
assert.equal(monoParams.isBifacial, false, 'monofacial module detected');
const monoGain = rearGainPercent({ isBifacial: monoParams.isBifacial, bifacialityFactor: monoParams.bifacialityFactor, groundCoverRatio: 0.38, albedo: 0.2 });
assert.equal(monoGain, 0.0, 'monofacial => rear gain 0% (row suppressed)');

// Bifacial module.
const biParams = resolveBifacialParams({ id: 'bi', modelName: 'Bi', manufacturer: 'X', pmpWatts: 585, bifacial: true, bifacialityFactor: 0.8 } as never);
assert.equal(biParams.isBifacial, true, 'bifacial module detected');
const biGain = rearGainPercent({ isBifacial: biParams.isBifacial, bifacialityFactor: biParams.bifacialityFactor, groundCoverRatio: 0.38, albedo: 0.2 });
assert.ok(biGain > 0, 'bifacial => rear gain > 0 (row shown): ' + biGain + '%');

// Explicit false also yields 0.
assert.equal(rearGainPercent({ isBifacial: false, bifacialityFactor: 0.8, groundCoverRatio: 0.38, albedo: 0.2 }), 0.0);

console.log('PASS Area 3: bifacial rear-gain row is gated on bifacial selection (mono=0%/suppressed, bifacial=' + biGain + '% shown).');
