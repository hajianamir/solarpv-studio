import assert from 'node:assert/strict';
import { SoilStrengthAssessmentSchema, resolveSoilStrengthAssessment, legacyRockReviewMessage } from '../src/contracts/soilStrength';
import { ClimateCitySchema } from '../src/engine/core/projectMigration';
import { calculateStructuralAndFoundations, type FoundationType } from '../src/engine/structuralEngine';
import { FIXTURE_S1, createStructuralSnapshot, exportStructuralSheetRows, evaluateEffectiveStructuralSnapshot, computeStructuralInputHash } from '../src/engine/core/structuralContract';
import { foundationRequiresSoilStrength, unassessedSoilStrength } from '../src/contracts/soilStrength';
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
assert.match(legacyRockReviewMessage(original)!, /unknown origin/);
assert.match(legacyRockReviewMessage(original, { soilType: 'rocky_limestone' })!, /user-supplied/);
for (const sourceKind of ['provider_derived', 'provider_value', 'local_model']) {
  const historical = { ...original, fieldProvenance: { soilType: { sourceKind } } };
  const bytes = JSON.stringify(historical);
  assert.match(legacyRockReviewMessage(historical)!, /cannot establish rock from texture/);
  assert.equal(JSON.stringify(historical), bytes);
}
assert.equal(legacyRockReviewMessage({ ...original, soilType: 'loose_sand' }), null);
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

const hashInput = { ...FIXTURE_S1, cityId: 'site', soilType: 'rocky_limestone', frostDepthCm: 30 };
const legacyHash = computeStructuralInputHash(hashInput);
const inputHash = computeStructuralInputHash({ ...hashInput, soilStrengthAssessment: unassessedSoilStrength('supplied_unverified') });
assert.notEqual(legacyHash, inputHash, 'provenance-only changes invalidate snapshots');
for (const foundationType of ['rammed_steel_pile', 'ground_screw', 'pre_drilled_grouted_pile', 'surface_ballasted_block', 'concrete_pier', 'rooftop_ballasted_block', 'rooftop_anchor_bolted', 'shed_roof_clamp_rail'] as FoundationType[]) {
  const result = calculateStructuralAndFoundations({ ...FIXTURE_S1, foundationType, soilBearingCapacityKpa: 10000 });
  assert.equal(result.foundationEvidence.frost.designMinimumEmbedmentM, null);
  assert.equal(result.foundationEvidence.lateralPile.designEmbedmentM, null);
  assert.equal(result.foundationEvidence.frost.status, foundationRequiresSoilStrength(foundationType) ? 'unassessed' : 'not_applicable');
  assert.equal(result.soilStrengthAssessment.designValues, null);
  assert.equal(result.soilStrengthAssessment.designEligible, false);
  assert.equal(typeof result.legacyScreenPassed, 'boolean');
  const snapshot = createStructuralSnapshot(result, foundationType, inputHash);
  const raw = { ...snapshot, soilStrengthAssessment: undefined, isStructurallySafe: true, isBearingCapacitySafe: true, assessmentStatus: 'assessed' as const };
  const serialized = JSON.stringify(raw);
  const effective = evaluateEffectiveStructuralSnapshot(raw, inputHash)!;
  assert.equal(effective.isStale, false);
  assert.equal(evaluateEffectiveStructuralSnapshot(raw, legacyHash)?.isStale, true);
  if (foundationRequiresSoilStrength(foundationType)) {
    assert.equal(result.isStructurallySafe, false, foundationType);
    assert.equal(result.isBearingCapacitySafe, false, foundationType);
    assert.equal(snapshot.assessmentStatus, 'unassessed');
    assert.equal(effective.isStructurallySafe, false);
    assert.equal(effective.soilStrengthAssessment?.designValues, null);
    assert.match(result.safetyReasonEn, /Qualified site soil strength/);
    const rows = exportStructuralSheetRows(raw, true);
    assert.equal(rows.some((row) => String(row[1]).includes('SCREENING PASS')), false);
    assert.ok(rows.some((row) => row[0] === 'Qualified Soil Strength' && row[1] === 'UNASSESSED'));
  } else {
    assert.equal(result.soilStrengthRequired, false);
    assert.equal(snapshot.isStructurallySafe, result.isStructurallySafe);
    assert.ok(exportStructuralSheetRows(snapshot, true).some((row) => row[0] === 'Qualified Soil Strength' && row[1] === 'NOT APPLICABLE'));
  }
  assert.equal(JSON.stringify(raw), serialized, 'qualification must not rewrite raw snapshots');
}
console.log('PASS soil-strength persistence, null design values, override non-promotion, provenance hash, five ground-foundation verdicts, legacy report qualification and three roof applicability paths. Not engineering validation.');
