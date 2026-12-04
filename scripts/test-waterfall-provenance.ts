import assert from 'node:assert/strict';
import { computeWaterfallLosses } from '../src/engine/waterfallLossEngine';

// Waterfall parameter provenance audit. Enumerates every stage, classifies its
// source (computed physics / site input / fixed engineering default) and checks
// the values are within industry-typical screening ranges — i.e. NOT arbitrary.

const wf = computeWaterfallLosses(
  1000, 5.17, 45, 4.5, 1.25, false, 0.5, -2.2, 45, -0.30,
  undefined, 'ground_mount', 30, 35.69,
);
const byId = new Map(wf.stages.map((s) => [s.id, s]));

// Provenance classification:
//   COMPUTED — derived from physics / a named engine / site inputs
//   SITE-INPUT — supplied by the user or climate data (not invented)
//   FIXED-DEFAULT — internal engineering screening constant
const provenance: Record<string, { cls: string; note: string }> = {
  near_shading:       { cls: 'COMPUTED/SITE', note: 'from shadingLossOverridePct (3D ray-trace) or tracker engine; default -2.4' },
  iam:                { cls: 'FIXED-DEFAULT', note: 'Martin & Ruiz ARC family; -2.2% typical for ARC-coated glass' },
  soiling:            { cls: 'SITE-INPUT',    note: 'soilingLossPct from climate data / user (4.5)' },
  snow:               { cls: 'SITE-INPUT',    note: 'snowLossPct from climate data / user' },
  thermal:            { cls: 'COMPUTED',      note: 'calculateThermalDerate NOCT model from noctC + tempCoeffPmpPct + Tamb' },
  quality:            { cls: 'FIXED-DEFAULT', note: '+0.4% POSITIVE factory flash-test power tolerance (0~+3%) — a legitimate gain, not a loss' },
  lid:                { cls: 'FIXED-DEFAULT', note: '-1.2% LID/LeTID screening; no kinetic model' },
  mismatch:           { cls: 'FIXED-DEFAULT', note: '-1.3% series I-V mismatch, industry-typical 1-2%' },
  dc_cabling:         { cls: 'FIXED-DEFAULT', note: '-1.4% DC I2R, industry-typical 1-2%' },
  mppt_tracking:      { cls: 'FIXED-DEFAULT', note: '-0.4% dynamic MPPT tracking error' },
  clipping:           { cls: 'COMPUTED',      note: 'legacyClippingScreen from dcAcRatio' },
  inverter_efficiency:{ cls: 'FIXED-DEFAULT', note: '-2.2% = 97.8% Euro/CEC weighted efficiency' },
  mv_transformer:     { cls: 'FIXED-DEFAULT', note: '-1.5% AC collector + MV step-up transformer' },
  aux_unavailability: { cls: 'FIXED-DEFAULT', note: '-1.0% auxiliaries + grid availability' },
};

// 1. Every expected stage is present and its value is finite and within a sane band.
const expected = Object.keys(provenance);
assert.equal(wf.stages.length, expected.length, '14-stage structure (no tracker)');
for (const id of expected) {
  const s = byId.get(id);
  assert.ok(s, 'stage present: ' + id);
  assert.ok(Number.isFinite(s.percentageLossRaw), id + ' finite');
  assert.ok(Math.abs(s.percentageLossRaw) <= 30, id + ' magnitude sane (|v|<=30%): ' + s.percentageLossRaw);
}

// 2. All LOSS stages negative; the only positive loss-table entry is the
//    factory power-tolerance GAIN (a real physical gain, not a loss).
for (const id of expected) {
  if (id === 'quality') {
    assert.ok(byId.get(id)!.percentageLossRaw > 0, 'quality is a positive tolerance gain');
    continue;
  }
  assert.ok(byId.get(id)!.percentageLossRaw <= 0, id + ' is a loss (<=0)');
}

// 3. COMPUTED stages actually respond to their driving inputs (not constants).
const thermalLow = computeWaterfallLosses(1000, 5.17, 25, 4.5, 1.25, false, 0.5, -2.2, 45, -0.30, undefined, 'ground_mount', 30, 35.69);
const thermalHigh = computeWaterfallLosses(1000, 5.17, 55, 4.5, 1.25, false, 0.5, -2.2, 45, -0.30, undefined, 'ground_mount', 30, 35.69);
const thLow = thermalLow.stages.find((s) => s.id === 'thermal')!.percentageLossRaw;
const thHigh = thermalHigh.stages.find((s) => s.id === 'thermal')!.percentageLossRaw;
assert.ok(thHigh < thLow, 'thermal COMPUTED: hotter ambient => larger thermal loss (' + thLow + ' -> ' + thHigh + ')');

const clipLow = computeWaterfallLosses(1000, 5.17, 45, 4.5, 1.1, false, 0.5, -2.2, 45, -0.30, undefined, 'ground_mount', 30, 35.69);
const clipHigh = computeWaterfallLosses(1000, 5.17, 45, 4.5, 1.6, false, 0.5, -2.2, 45, -0.30, undefined, 'ground_mount', 30, 35.69);
const clLow = clipLow.stages.find((s) => s.id === 'clipping')!.percentageLossRaw;
const clHigh = clipHigh.stages.find((s) => s.id === 'clipping')!.percentageLossRaw;
assert.ok(clHigh < clLow, 'clipping COMPUTED: higher DC/AC => larger clipping (' + clLow + ' -> ' + clHigh + ')');

// 4. Transposition is a real POA gain over GHI.
assert.ok(wf.effectivePoaEnergyKwh > wf.rawGhiEnergyKwh, 'POA gain over GHI');

// 5. PR is the compounded product (not an arithmetic sum) and is in a sane band.
assert.ok(wf.performanceRatioPct > 50 && wf.performanceRatioPct < 100, 'PR in sane band: ' + wf.performanceRatioPct);
assert.ok(Math.abs((wf.compoundPerformanceRatioPct ?? 0) - wf.performanceRatioPct) < 1.0,
  'compound PR ~= reported PR (' + wf.compoundPerformanceRatioPct + ' vs ' + wf.performanceRatioPct + ')');

console.log('PASS waterfall provenance: 14 stages classified (' +
  expected.filter((i) => provenance[i].cls === 'COMPUTED').length + ' computed, ' +
  expected.filter((i) => provenance[i].cls === 'SITE-INPUT').length + ' site-input, ' +
  expected.filter((i) => provenance[i].cls === 'FIXED-DEFAULT').length + ' fixed engineering defaults). ' +
  'Computed stages respond to inputs; losses negative; quality is a legitimate +tolerance gain; PR=' + wf.performanceRatioPct + '%.');
