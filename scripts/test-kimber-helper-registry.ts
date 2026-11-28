import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculateKimberRainUnits,calculateKimberSeries} from '../src/engine/reference/kimberSeries';
import {decodeExactReferenceValue} from './physics-reference-exact-codec';
import {executeReferenceFixture,assertReferenceValue,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
const names=fs.readdirSync('scripts/fixtures/physics').filter(n=>/^kimber-helper-[0-9a-f]{12}\.json$/.test(n)).sort();assert.equal(names.length,11);
for(const name of names){const fixtureFile=`scripts/fixtures/physics/${name}`,f=JSON.parse(fs.readFileSync(fixtureFile,'utf8')),s=f.referenceSource;const r:PhysicsReferenceRecord={formulaId:f.formulaId,fixtureFile,productionExport:f.productionExport,referenceTitle:s.title,referenceUrl:s.url,referenceVersion:s.version,referenceLocator:s.locator};await executeReferenceFixture(r);}
const cases=JSON.parse(fs.readFileSync('scripts/fixtures/physics/kimber-helper-cases.json','utf8')) as {helper:{input:number;expected:unknown}[];parent:{inputs:Parameters<typeof calculateKimberSeries>;expected:unknown}};
assert.ok(cases.helper.length>=180);
// Reuse scratch just as production does, and protect bytes outside an offset view.
const bytes=new Uint8Array(14).fill(173),view=new DataView(bytes.buffer,3,8);
for(const c of [...cases.helper,...cases.helper].reverse()){
 const actual=calculateKimberRainUnits(c.input,view),expected=decodeExactReferenceValue(c.expected,'expected');assert.equal(typeof actual,'bigint');assertReferenceValue(actual,expected,0,0);
 assert.deepEqual([...bytes.subarray(0,3)],[173,173,173]);assert.deepEqual([...bytes.subarray(11)],[173,173,173]);
}
assertReferenceValue(calculateKimberSeries(...cases.parent.inputs),cases.parent.expected,1e-12,2e-12);
console.log(`PASS11independent exact-node baseline/mutations and${cases.helper.length}Fraction binary64 vectors(twice in reverse with reused offset buffer). Full parent threshold/add/remove witnesses pass. Allocation not credited.`);
