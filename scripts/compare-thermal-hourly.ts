import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { calculateThermalDerate } from '../src/engine/core/thermalDerate';

const finite = z.number().finite();
const schema = z.object({
  schemaVersion: z.literal('matched-hourly-thermal-experiment-v1'),
  pvlibVersion: z.literal('0.13.1'), physicalValidation: z.literal(false), financialAdoptionEligible: z.literal(false),
  qualification: z.string(),
  cases: z.array(z.object({
    weather: z.string(), source: z.object({ sha256: z.string().regex(/^[a-f0-9]{64}$/), url: z.string() }),
    hours: z.literal(8760), timeBasis: z.string(), geometry: z.object({ tiltDeg: finite, azimuthNorthDeg: finite }),
    ambientMeanC: finite, ambientMaxC: finite, poaKwhM2: finite.positive(), sapmOpenRackLossPct: finite,
    poaWm2: z.array(finite.nonnegative()).length(8760), tempAirC: z.array(finite).length(8760),
    variants: z.array(z.object({ environment: z.enum(['ground_mount', 'industrial_shed', 'rooftop_flat_concrete']), expectedNoctHourlyWeightedLossPct: finite })).length(3),
  })).length(3),
});
const [input, output] = process.argv.slice(2);
assert.ok(input && output, 'Usage: npx tsx scripts/compare-thermal-hourly.ts experiment.json report.json');
const experiment = schema.parse(JSON.parse(readFileSync(input, 'utf8')));
assert.equal(new Set(experiment.cases.map(c => c.weather)).size, 3);
const cases = experiment.cases.flatMap(c => {
  assert.equal(new Set(c.variants.map(v => v.environment)).size, 3);
  const total = c.poaWm2.reduce((sum, g) => sum + g, 0);
  assert.ok(Math.abs(total / 1000 - c.poaKwhM2) < 1e-8);
  return c.variants.map(v => {
    const module = { noctC: 45, tempCoeffPmpPct: -.3 };
    const sum = c.poaWm2.reduce((accumulator, irradianceWm2, index) => {
      const result = calculateThermalDerate({ module, ambientTempMaxC: c.ambientMaxC,
        ambientTempMeanC: c.tempAirC[index], irradianceWm2,
        installationEnvironment: v.environment, evaluationMode: 'annual_energy' });
      return accumulator + irradianceWm2 * result.deratePct;
    }, 0);
    const hourlyNoctLossPct = sum / total;
    // Component expression replay tolerance, not a physical accuracy tolerance.
    assert.ok(Math.abs(hourlyNoctLossPct - v.expectedNoctHourlyWeightedLossPct) < 1e-9,
      `Independent hourly NOCT/PVWatts replay failed: ${c.weather}/${v.environment}`);
    const scalar = calculateThermalDerate({ module, ambientTempMaxC: c.ambientMaxC,
      ambientTempMeanC: c.ambientMeanC, installationEnvironment: v.environment, evaluationMode: 'annual_energy' });
    return {
      weather: c.weather, source: c.source, hours: c.hours, timeBasis: c.timeBasis, geometry: c.geometry,
      environment: v.environment, scalarAnnualMeanLossPct: scalar.deratePct, hourlyNoctLossPct,
      scalarMinusHourlyNoctPercentagePoints: scalar.deratePct - hourlyNoctLossPct,
      sapmOpenRackLossPct: c.sapmOpenRackLossPct,
      hourlyNoctMinusSapmOpenRackPercentagePoints: hourlyNoctLossPct - c.sapmOpenRackLossPct,
      sapmComparisonScope: v.environment === 'ground_mount'
        ? 'different thermal models on identical POA/weather; not measured-temperature validation'
        : 'open-rack reference is NOT a mounting-matched shed/roof model; difference is sensitivity only',
      componentReplayPassed: true, physicalAccuracyAccepted: false,
    };
  });
});
writeFileSync(output, JSON.stringify({ schemaVersion: 'matched-hourly-thermal-report-v1',
  physicalValidation: false, financialAdoptionEligible: false, qualification: experiment.qualification, cases }, null, 2) + '\n');
console.log(`PASS ${cases.length} matched hourly NOCT component replays. Scalar/chronological and SAPM differences recorded without tuning or physical acceptance.`);
