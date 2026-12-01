import assert from 'node:assert/strict';
import { SoilStrengthAssessmentSchema, resolveSoilStrengthAssessment } from '../src/contracts/soilStrength';
import { ClimateCitySchema } from '../src/engine/core/projectMigration';
import { getDefaultClimateCity, getEffectiveClimateCity } from '../src/engine/climaticData';

const { soilStrengthAssessment: _assessment, ...legacyCity } = getDefaultClimateCity();
const original = { ...legacyCity, soilType: 'rocky_limestone' as const, soilBearingCapacityKpa: 350 };
const before = JSON.stringify(original);
const migrated = ClimateCitySchema.parse(original);
assert.equal(migrated.soilBearingCapacityKpa, 350);
assert.equal(migrated.soilType, 'rocky_limestone');
assert.equal(migrated.soilStrengthAssessment?.designValues, null);
assert.equal(migrated.soilStrengthAssessment?.designEligible, false);
assert.equal(migrated.soilStrengthAssessment?.reason, 'legacy_snapshot');
assert.equal(JSON.stringify(original), before);
assert.deepEqual(ClimateCitySchema.parse(JSON.parse(JSON.stringify(migrated))), migrated);
assert.equal(SoilStrengthAssessmentSchema.safeParse({ schemaVersion: 1, status: 'verified', designEligible: true, designValues: { bearingKpa: 350 }, reason: 'legacy_snapshot' }).success, false);
const override = getEffectiveClimateCity(original, { soilBearingCapacityKpa: 500 });
assert.equal(override.soilBearingCapacityKpa, 500);
assert.equal(override.soilStrengthAssessment?.reason, 'supplied_unverified');
assert.equal(override.soilStrengthAssessment?.designValues, null);
const { soilBearingCapacityKpa: _bearing, soilInternalFrictionAngleDeg: _friction, soilCohesionKpa: _cohesion, soilDensityKnM3: _density, ...missingStrength } = original;
const recovered = ClimateCitySchema.parse(missingStrength);
assert.equal(recovered.soilStrengthAssessment.designValues, null);
assert.equal(recovered.soilStrengthAssessment.designEligible, false);
// Compatibility defaults remain diagnostic, not design evidence.
assert.equal(recovered.soilBearingCapacityKpa, 200);
assert.equal(resolveSoilStrengthAssessment(original).designEligible, false);
assert.equal(getEffectiveClimateCity(original).soilStrengthAssessment?.reason, 'legacy_snapshot');

console.log('PASS soil-strength persistence boundary: null design values, preserved legacy rock, round-trip, and no override promotion. Calculation/report enforcement remains pending.');
