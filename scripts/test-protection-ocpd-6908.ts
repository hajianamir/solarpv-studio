import assert from 'node:assert/strict';
import { calculateAdvancedCableRun, type CableRunConfig } from '../src/engine/protectionBomEngine';

// H-3: NEC 690.8 sizes the PV OCPD at not less than 1.25x the maximum circuit
// current. Reported as isOcpdSizedForContinuousCurrent + ocpdMinimumAmps +
// ocpdScreeningNote. The note is a SCREENING indicator, NOT an assessment gap:
// it must not flip isAssessed/isCompliant false for an otherwise-clean feeder.

const base: CableRunConfig = {
  id: 'h3', sectionNameEn: 'SYNTHETIC h3', sectionNameFa: 'azmoon',
  oneWayLengthM: 100, designCurrentAmps: 180, nominalVoltageVolts: 400,
  conductorMaterial: 'copper', insulationType: 'xlpe', allowableDropPct: 3,
  isDc: false, isThreePhase: true, powerFactor: 0.9, ambientTempC: 30,
  expectedIscKa: 1, faultClearingTimeSec: 0.01,
  protectiveDeviceBreakingCapacityKa: 10,
  protectiveDeviceReference: 'Synthetic rating, not a field device',
  motorStartingMethod: 'not_applicable',
  equivalentReactanceOhmPerM: 0.00008,
  parallelArrangement: 'equal_length_equal_sharing',
  impedanceSource: 'Synthetic equivalent; not site evidence',
};

// Undersized: 180A device < 1.25*180 = 225A floor.
const undersized = calculateAdvancedCableRun({ ...base, protectiveDeviceRatingAmps: 180 });
assert.equal(undersized.isProtectionCoordinationAssessed, true);
assert.equal(undersized.isOcpdSizedForContinuousCurrent, false, '180A below 1.25x floor');
assert.equal(undersized.ocpdMinimumAmps, 225.0, 'ocpdMinimumAmps = 1.25*180 = 225');
assert.match(undersized.ocpdScreeningNote!, /OCPD undersized/, 'ocpdScreeningNote flags undersized');
// Screening indicator must not flip isAssessed/isCompliant false.
assert.equal(undersized.isAssessed, true, 'OCPD note must not flip isAssessed false');
assert.equal(undersized.isCompliant, true, 'OCPD note must not block a clean feeder');

// Compliant: 225A device >= 1.25x floor.
const compliant = calculateAdvancedCableRun({ ...base, protectiveDeviceRatingAmps: 225 });
assert.equal(compliant.isOcpdSizedForContinuousCurrent, true, '225A meets 1.25x floor');
assert.equal(compliant.ocpdMinimumAmps, 225.0);
assert.ok(!compliant.ocpdScreeningNote, 'no screening note when compliant');

// Boundary: exactly at floor passes (>=).
const atFloor = calculateAdvancedCableRun({ ...base, protectiveDeviceRatingAmps: 180 * 1.25 });
assert.equal(atFloor.isOcpdSizedForContinuousCurrent, true, 'exactly 1.25x floor passes');

// Unassessed path preserved.
const unassessed = calculateAdvancedCableRun({ ...base, protectiveDeviceRatingAmps: undefined, protectiveDeviceBreakingCapacityKa: undefined });
assert.equal(unassessed.isProtectionCoordinationAssessed, false);
assert.equal(unassessed.isOcpdSizedForContinuousCurrent, false);
assert.equal(unassessed.ocpdMinimumAmps, null, 'unassessed => null');

// Legacy coordination gate unchanged by H-3.
assert.equal(undersized.isProtectionCoordinationCompliant, true, 'legacy coordination gate unchanged');

console.log('PASS H-3: NEC 690.8 1.25x OCPD floor as screening indicator (isOcpdSizedForContinuousCurrent/ocpdMinimumAmps/ocpdScreeningNote); undersized flagged without blocking clean feeders; legacy gate unchanged.');
