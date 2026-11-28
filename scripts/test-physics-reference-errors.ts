import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {executeReferenceFixture,extractFormulaUnits,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
fs.mkdirSync('.cache',{recursive:true});const root=fs.mkdtempSync(path.resolve('.cache/error-contract-'));
try{
 const file='src/engine/errorContract.ts',fixtureFile='scripts/fixtures/physics/error-contract.json';
 fs.mkdirSync(path.join(root,'src/engine'),{recursive:true});fs.mkdirSync(path.join(root,'scripts/fixtures/physics'),{recursive:true});
 const normal=`export function calculate(x:number){const value=x*2;if(value>3)throw new RangeError('limit');return value;}`;
 async function run(source=normal,patch:Record<string,unknown>={},failure?:RegExp){
  fs.writeFileSync(path.join(root,file),source);const unit=extractFormulaUnits(file,source).find(u=>u.expression==='x*2');assert.ok(unit);
  const record:PhysicsReferenceRecord={formulaId:unit.formulaId,fixtureFile,productionExport:'calculate',referenceTitle:'Independent arithmetic contract',referenceUrl:'https://docs.python.org/3/library/decimal.html',referenceVersion:'negative controls',referenceLocator:'2*2=4>3; mutant2/2=1<=3'};
  const f={schemaVersion:1,formulaId:unit.formulaId,productionExport:'calculate',independentOfImplementation:true,inputs:[2],expectedError:{name:'RangeError',message:'limit'},independentCalculation:'Exact integer arithmetic4 exceeds3;1 does not.',independentErrorJustification:'Independently calculated4 exceeds the declared API limit3.',tolerances:{absolute:0,relative:0},referenceSource:{title:record.referenceTitle,url:record.referenceUrl,version:record.referenceVersion,locator:record.referenceLocator},...patch};
  fs.writeFileSync(path.join(root,fixtureFile),JSON.stringify(f));
  if(failure)await assert.rejects(()=>executeReferenceFixture(record,root),failure);else await executeReferenceFixture(record,root);
 }
 await run();await run(normal,{expected:4},/exactly one/);
 for(const expectedError of [null,[],{},'RangeError',{name:'SyntaxError',message:'limit'},{name:'RangeError',message:''},{name:'RangeError',message:'limit',extra:1}])await run(normal,{expectedError},/expectedError|Unsupported|Expected error/);
 await run(normal,{expectedError:{name:'TypeError',message:'limit'}},/baseline error/);
 await run(normal,{expectedError:{name:'RangeError',message:'wrong'}},/baseline error/);
 await run(`export function calculate(x:number){const value=x*2;void value;const error=new Error('limit');error.name='RangeError';throw error;}`,{},/baseline error/);
 await run(normal,{independentErrorJustification:''},/justification/);
 await run(normal,{expectedEncoding:'js-undefined-v1'},/encodings/);
 await run(normal,{tolerances:{absolute:1e-9,relative:0}},/zero tolerances/);
 await run(normal,{inputs:[1]},/baseline error/);
 await run(`export function calculate(x:number){const value=x*2;void value;throw new RangeError('limit');}`,{},/did not change/);
 await run(`export function calculate(x:number){throw new RangeError('limit');const value=x*2;return value;}`,{},/limit/);
 await run(`throw new RangeError('import failed');${normal}`,{},/import failed/);
 await run(`export function* calculate(x:number){const value=x*2;void value;while(true)yield 1;}`,{},/exceeded 100000/);
 await run(`export function calculate(x:number){const value=x*2;void value;throw 'limit';}`,{},/limit/);
 await run(`export function calculate(x:number){const value=x*2;return {__physicsMutantRuntimeRejection:{name:'RangeError',message:'limit'},value};}`,{},/baseline error/);
 await run(`export function calculate(x:number){return x*2;}`,{expectedError:undefined,expected:4});
 await run(normal,{expectedError:undefined,expected:4},/limit/);
 console.log('PASS strict error contracts and fail-closed controls: schema, type/message/prototype, justification, tolerances/encoding, baseline success, unchanged mutant, unvisited/import/probe failures, non-Error throw, marker forgery and ordinary success compatibility.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
