import assert from 'node:assert/strict';
import { scoreFoundationOptions, FOUNDATION_BASE_SCORES } from '../src/engine/geotech/foundationRecommendation';

// Config table integrity: every base score within [min,max], all keys present.
const required = ['rammed_steel_pile','concrete_pier','ground_screw','rooftop_ballasted_block','pre_drilled_grouted_pile','surface_ballasted_block'];
for (const k of required) {
  const c = FOUNDATION_BASE_SCORES[k];
  assert.ok(c, 'config missing ' + k);
  assert.ok(c.baseScore >= c.minScore && c.baseScore <= c.maxScore, k + ' base out of clamp');
}

// Real inputs: scores stay clamped and every option returns an entry.
const input = {
  siteName: 'T', latitude: 35, longitude: 51, soilClassification: 'dense_sand_gravel' as const,
  soilBearingCapacityKpa: 250, soilInternalFrictionAngleDeg: 34, soilCohesionKpa: 10,
  soilDensityKnM3: 18, frostDepthCm: 30, basicWindSpeedKmh: 120, groundSnowLoadKgM2: 50,
  tableAreaM2: 12, arrayTiltDeg: 28, postsPerTable: 4, clearanceHeightM: 0.9, slopeDeg: 3,
  modulesPerTable: 28, moduleWeightKg: 28.5,
};
const opts = scoreFoundationOptions(input as any);
assert.ok(Array.isArray(opts) && opts.length >= required.length, 'expected all typology entries');
for (const o of opts) {
  assert.ok(Number.isFinite(o.score) && o.score >= 0 && o.score <= 100, 'score within 0-100');
}
// dense sand + low slope: driven pile should score high (base 85, few penalties)
const rammed = opts.find(o => o.type === 'rammed_steel_pile');
assert.ok(rammed && rammed.score >= 70, 'dense sand low-slope driven pile remains high-preference: ' + (rammed && rammed.score));
// rocky + high slope should penalize driven pile relative to base
const rocky = scoreFoundationOptions({ ...input as any, soilClassification: 'rocky_limestone' as const, slopeDeg: 20 });
const rockyRammed = rocky.find(o => o.type === 'rammed_steel_pile')!;
assert.ok(rockyRammed.score < rammed!.score, 'rocky/steep must penalize driven pile vs dense/flat');

console.log('PASS foundation scoring config: table integrity, all typologies present & clamped, dense/flat driven pile=' + (rammed && rammed.score) + ', rocky/steep driven pile=' + rockyRammed.score + ' (penalized).');
