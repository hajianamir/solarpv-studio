import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {executeReferenceFixture,extractFormulaUnits,mutateArrayBufferByteCapacity,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
const fixtureFile='scripts/fixtures/physics/kimber-allocation-capacity-reference.json',f=JSON.parse(fs.readFileSync(fixtureFile,'utf8')),s=f.referenceSource;
const sourceFile='src/engine/reference/kimberSeries.ts',source=fs.readFileSync(sourceFile,'utf8');
const formula=extractFormulaUnits(sourceFile,source).find(u=>u.formulaId===f.formulaId);assert.ok(formula);assert.equal(source.slice(formula.nodeStart,formula.nodeEnd),'8');
const mutated=mutateArrayBufferByteCapacity(source,formula);assert.equal(mutated.sourceText,source.slice(0,formula.nodeStart)+'7'+source.slice(formula.nodeEnd));
const record:PhysicsReferenceRecord={formulaId:f.formulaId,fixtureFile,productionExport:f.productionExport,referenceTitle:s.title,referenceUrl:s.url,referenceVersion:s.version,referenceLocator:s.locator};
await executeReferenceFixture(record);
// Separate direct execution confirms the differentiating outcome is the native
// bounds rejection, not probe machinery or metadata. Import errors cannot count.
const temporary=sourceFile.replace(/\.ts$/,`.capacity-direct-${randomUUID()}.ts`);
let mutantError: {name:string;message:string}|undefined;
try{
 fs.writeFileSync(temporary,mutated.sourceText);
 const module=await import(pathToFileURL(path.resolve(temporary)).href);
 assert.equal(typeof module.calculateKimberSeries,'function');
 assert.throws(()=>module.calculateKimberSeries(...f.inputs),(error:unknown)=>{
  assert.ok(error instanceof RangeError);mutantError={name:error.name,message:error.message};return true;
 });
}finally{fs.rmSync(temporary,{force:true});}
assert.ok(mutantError);
assert.equal(fs.readFileSync(sourceFile,'utf8'),source,'Production must not change during capacity probes');
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({formula,strategy:f.sensitivityStrategy,baselineCapacity:8,mutantCapacity:7,mutantError,onlySelectedLiteralChanged:true,productionSha256:createHash('sha256').update(source).digest('hex'),temporaryMutantSha256:createHash('sha256').update(mutated.sourceText).digest('hex'),productionUnchanged:true,result:'Independent full-output baseline,exact-node visits and distinguishable mutation passed; not physical/field validation'},null,2)+'\n');
console.log('PASS actual Kimber allocation: independent Fraction full-output baseline,only selected8to7literal mutation,exact-node visits,distinguishable result and unchanged production source.');
