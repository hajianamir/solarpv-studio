import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {executeReferenceFixture,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
const records=(JSON.parse(readFileSync('scripts/physics-reference-evidence.json','utf8')).fixtures as PhysicsReferenceRecord[])
 .filter(r=>r.fixtureFile.includes('/kimber-exact-')||(r.productionExport==='calculateKimberSeries'&&r.fixtureFile.includes('/kimber-helper-')));
assert.equal(records.length,7,'Seven direct rainfall bookkeeping/threshold expressions have independently computed rational witnesses');
for(const record of records)await executeReferenceFixture(record);
console.log('PASS seven direct Kimber expression witnesses: exact AST reached, independent baseline output checked, executed mutation changes output. Allocation evidence gap remains blocking.');
