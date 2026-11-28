import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {executeReferenceFixture,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
const records=(JSON.parse(readFileSync('scripts/physics-reference-evidence.json','utf8')).fixtures as PhysicsReferenceRecord[])
 .filter(r=>r.fixtureFile.includes('/kimber-exact-'));
assert.equal(records.length,6,'Six direct rainfall bookkeeping expressions have independently computed rational witnesses');
for(const record of records)await executeReferenceFixture(record);
console.log('PASS six direct Kimber expression witnesses: exact AST reached, independent baseline output checked, executed mutation changes output. Nested helper/allocation and inherited evidence gaps remain blocking.');
