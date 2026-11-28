import assert from 'node:assert/strict';
import fs from 'node:fs';
import {executeReferenceFixture,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
const fixtureFile='scripts/fixtures/physics/kimber-allocation-rejected-draft.json';
const f=JSON.parse(fs.readFileSync(fixtureFile,'utf8')),s=f.referenceSource;
const records=JSON.parse(fs.readFileSync('scripts/physics-reference-evidence.json','utf8')).fixtures as PhysicsReferenceRecord[];
assert.ok(!records.some(r=>r.fixtureFile===fixtureFile),'Insensitive oversized draft must not be registered');
await assert.rejects(()=>executeReferenceFixture({formulaId:f.formulaId,fixtureFile,productionExport:f.productionExport,referenceTitle:s.title,referenceUrl:s.url,referenceVersion:s.version,referenceLocator:s.locator}),/perturbing the exact formula AST result did not change the production output/);
console.log('PASS allocation negative control: independent baseline reaches node, but8to12byte perturbation has unchanged output and is REJECTED. No coverage credited to this insensitive default probe; separate opt-in capacity strategy must prove its own witness.');
