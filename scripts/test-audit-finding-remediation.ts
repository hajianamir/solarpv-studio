import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inverseStandardNormalCdf, runFinancialUncertaintyPropagation } from '../src/engine/core/uncertaintyPropagation';
import { DEFAULT_FINANCIAL_PRICING, performFinancialAnalysis } from '../src/engine/financialEngine';
import { assessSaltCorrosion, CATEGORY_META } from '../src/engine/corrosion/saltCorrosionEngine';
import { assertFinancialUqResult } from '../src/studies/financialUqResultValidation';

const input = { plantCapacityKwp: 1, inverterCapacityKw: 1, baseAnnualYieldKwh: 1e-9, basePricing: DEFAULT_FINANCIAL_PRICING, sampleSize: 20, seed: 42 };
// Financial engine retains its canonical integer-kWh generation/denominator policy.
// No trial is dropped and no undefined LCOE is synthesized as zero.
for (const energy of [1e-9, 0.49, 0.5 - Number.EPSILON]) {
  const direct = performFinancialAnalysis(1, 0, 1, energy, DEFAULT_FINANCIAL_PRICING, 25, 'powerplant');
  assert.equal(direct.lcoeUsdPerKwh, null);
  assert.throws(() => runFinancialUncertaintyPropagation({ ...input, baseAnnualYieldKwh: energy }), /UQ_LCOE_UNDEFINED/);
}
// At/above the first-year rounding boundary direct results are defined; some
// stochastic trials can still be unresolved, which must invalidate the whole run.
for (const energy of [0.5, 0.5 + Number.EPSILON, 0.51]) {
  assert.notEqual(performFinancialAnalysis(1, 0, 1, energy, DEFAULT_FINANCIAL_PRICING, 25, 'powerplant').lcoeUsdPerKwh, null);
  assert.throws(() => runFinancialUncertaintyPropagation({ ...input, baseAnnualYieldKwh: energy }), /UQ_LCOE_UNDEFINED/);
}
for (const systemMode of ['powerplant', 'ongrid', 'offgrid'] as const) {
  const result = runFinancialUncertaintyPropagation({ ...input, baseAnnualYieldKwh: 1800, systemMode });
  assertFinancialUqResult(result, 20);
  assert.ok(result.lcoeUsdPerMwh.p90 > 0);
}

// Every distance band, not only the reported C5, withholds unassessed recipes.
for (const distanceToSeaKm of [0, 0.5, 1, 2, 3, 5, 10, 20, 50, 100]) {
  const result = await assessSaltCorrosion({ latitude: 25, longitude: 55, distanceToSeaKm });
  assert.equal(result.iso9223Assessment, 'not_assessed');
  assert.equal(result.coatingRecommendation, null);
  assert.equal(JSON.parse(JSON.stringify(result)).coatingRecommendation, null);
  assert.match(result.corrosionRisk, /not assessed/);
  assert.match(result.durabilityNote, /site-specific/);
  assert.doesNotMatch(JSON.stringify(result), /mandatory|C5-M|ISO 1461 \(|ISO 12944-5|µm|الزام سیستم/);
}
// Numeric screening assumptions are preserved, not promoted to calibrated loss.
for (const [distanceToSeaKm, expected] of [[100,[0,0,0,0]],[20,[.3,.2,0,2]],[5,[.7,.5,.3,5]],[2,[1.2,.8,.8,10]],[.5,[2,1.5,1.5,15]]] as const) {
  const result=await assessSaltCorrosion({latitude:25,longitude:55,distanceToSeaKm});
  assert.deepEqual([result.moduleDeratePct,result.inverterDeratePct,result.structureDeratePct,result.maintenanceOpexAdderPct],expected);
}
for (const meta of Object.values(CATEGORY_META)) {
  assert.equal(meta.coating, null); // includes manual UI band selection
  assert.match(meta.label, /Internal distance band/);
}
const ui = readFileSync('src/components/StructuralFoundationTab.tsx', 'utf8');
assert.ok(ui.includes('Protective Design — Not Assessed:'));
assert.ok(ui.includes('طراحی حفاظت — ارزیابی نشده:'));
assert.ok(ui.includes('corrosion-design-withheld'));
assert.ok(!ui.includes('coatingRecommendation.'));
assert.ok(!ui.includes('Protective Coating & Fasteners Specification:'));

const fixture = JSON.parse(readFileSync('scripts/fixtures/uncertainty/inverse-normal-scipy.json', 'utf8')) as { rows: [number, number][]; absoluteTestBudget: number };
let max = 0, runtimeMax = 0, exceededOldClaim = 0;
for (const [p, expected] of fixture.rows) {
  const error = Math.abs(inverseStandardNormalCdf(p) - expected);
  assert.ok(error <= fixture.absoluteTestBudget, `p=${p}, error=${error}`);
  max = Math.max(max, error);
  if (p >= 1e-5 && p <= 1 - 1e-5) runtimeMax = Math.max(runtimeMax, error);
  if (error > 1.15e-9) exceededOldClaim++;
}
assert.ok(exceededOldClaim > 0, 'fixture must detect the invalid historical absolute bound');
assert.equal(inverseStandardNormalCdf(0), -8);
assert.equal(inverseStandardNormalCdf(1), 8);
assert.equal(inverseStandardNormalCdf(0.5), 0);
console.log(JSON.stringify({ status: 'PASS', independentPpfSamples: fixture.rows.length, maxAbsolutePpfDelta: max, copulaClampedDomainMaxDelta: runtimeMax, samplesExceedingOldClaim: exceededOldClaim, qualification: 'sampled implementation comparison,not global proof or certification' }, null, 2));
