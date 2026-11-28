import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {executeReferenceFixture,extractFormulaUnits,mutateArrayBufferByteCapacity,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
// Primary-source ECMAScript findings: 0+8 must not exceed a fixed view length.
const sweep=[];
for(let capacity=0;capacity<=16;capacity++){
 const write=new DataView(new ArrayBuffer(capacity)),read=new DataView(new ArrayBuffer(capacity));
 const attempt=(fn:()=>unknown)=>{try{fn();return 'success';}catch(e){if(!(e instanceof RangeError))throw e;return 'RangeError';}};
 const row={capacity,write:attempt(()=>write.setFloat64(0,.3)),read:attempt(()=>read.getBigUint64(0))};
 assert.equal(row.write,capacity>=8?'success':'RangeError');assert.equal(row.read,capacity>=8?'success':'RangeError');sweep.push(row);
}
fs.mkdirSync('.cache',{recursive:true});const root=fs.mkdtempSync(path.resolve('.cache/capacity-contract-'));
try{
 const file='src/engine/capacity.ts',fixtureFile='scripts/fixtures/physics/capacity.json';fs.mkdirSync(path.join(root,'src/engine'),{recursive:true});fs.mkdirSync(path.join(root,'scripts/fixtures/physics'),{recursive:true});
 const source=(size='8')=>`export function calculate(value:number){const view=new DataView(new ArrayBuffer(${size}));view.setFloat64(0,value);return view.getFloat64(0);}`;
 async function run(text=source(),patch:Record<string,unknown>={},failure?:RegExp,selector?:string){
  fs.writeFileSync(path.join(root,file),text);
  const units=extractFormulaUnits(file,text);const start=text.indexOf('new ArrayBuffer(')+'new ArrayBuffer('.length;
  const unit=selector?units.find(u=>u.expression===selector):units.find(u=>u.nodeStart===start);assert.ok(unit,JSON.stringify(units));
  const record:PhysicsReferenceRecord={formulaId:unit.formulaId,fixtureFile,productionExport:'calculate',referenceTitle:'ECMAScript fixed DataView bounds',referenceUrl:'https://github.com/tc39/ecma262/blob/84b38ad852ff426795fa29cebc06949027336c64/spec.html',referenceVersion:'es2025',referenceLocator:'SetViewValue/GetViewValue offset+elementSize<=viewSize;float64 and biguint64 size8'};
  const f={schemaVersion:1,formulaId:unit.formulaId,productionExport:'calculate',independentOfImplementation:true,inputs:[.3],expected:.3,tolerances:{absolute:0,relative:0},independentCalculation:'Represented input.3 is written/read unchanged at offset0 for capacity>=8. Primary-source access bound requires8bytes.',sensitivityStrategy:'arraybuffer-byte-shortfall-v1',independentSensitivityJustification:'8to7bytes crosses the independently specified8byte access requirement.',referenceSource:{title:record.referenceTitle,url:record.referenceUrl,version:record.referenceVersion,locator:record.referenceLocator},...patch};
  fs.writeFileSync(path.join(root,fixtureFile),JSON.stringify(f));
  if(failure)await assert.rejects(()=>executeReferenceFixture(record,root),failure);else await executeReferenceFixture(record,root);
 }
 await run();
 await run(source(),{sensitivityStrategy:undefined,independentSensitivityJustification:undefined},/did not change/);
 await run(source('16'),{},/did not change/);
 await run('export function calculate(value:number){const buffer=new ArrayBuffer(8);void buffer;return value;}',{},/did not change/);
 await run(source(),{expected:.4},/expected/);
 await run(source(),{independentSensitivityJustification:''},/justification/);
 await run(source(),{sensitivityStrategy:'unrecognized'},/Unknown sensitivity strategy/);
 await run(source(),{sensitivityStrategy:undefined},/requires an explicit strategy/);
 await run(source(),{expected:undefined,expectedError:{name:'RangeError',message:'error'},independentErrorJustification:'control'},/successful baseline/);
 for(const size of ['0','8.5','4097'])await run(source(size),{},/positive bounded integer/);
 await run(source('8, {maxByteLength:8}'),{},/fixed single-argument/);
 await run(`const ArrayBuffer=globalThis.ArrayBuffer;${source()}`,{},/shadowed/);
 await run(source().replace('value:number','value:number, ArrayBuffer:any'),{},/shadowed/);
 await run(`globalThis.ArrayBuffer=globalThis.ArrayBuffer;${source()}`,{},/rebound/);
 await run(`throw new Error('import-control');${source()}`,{},/import-control/);
 await run(source().replace('{const view','{if(value<0)return value;const view'),{inputs:[-1],expected:-1},/did not execute/);
 await run(source().replace('view.setFloat64(0,value);',"throw new Error('baseline-control');"),{},/baseline-control/);
 await run('export function calculate(value:number){return value*8;}',{},/exact numeric literal/,'value*8');
 await run('export function calculate(value:number){return new Uint8Array(8).length;}',{},/new ArrayBuffer/,'literal:newUint8Array(8)');
 // Static eligibility must reject all explicit assignment-target forms without
 // executing code that could alter this test process's global constructor.
 for(const prelude of ['({ArrayBuffer}=globalThis);','[ArrayBuffer]=[globalThis.ArrayBuffer];',
  '({x:{ArrayBuffer}}={x:globalThis});','ArrayBuffer++;','--globalThis.ArrayBuffer;',
  'for(ArrayBuffer of []){}','for(globalThis.ArrayBuffer in {}){}',
  'import ArrayBuffer = require("untrusted-constructor");']){
  const text=prelude+source(),start=text.indexOf('new ArrayBuffer(')+'new ArrayBuffer('.length;
  const target=extractFormulaUnits(file,text).find(u=>u.nodeStart===start);assert.ok(target);
  assert.throws(()=>mutateArrayBufferByteCapacity(text,target),/shadowed|rebound/,prelude);
 }
 for(const prelude of ['const copy=globalThis.ArrayBuffer;',
  '({ArrayBuffer:copy.value}=globalThis);','const copy={ArrayBuffer:1};']){
  const text=prelude+source(),start=text.indexOf('new ArrayBuffer(')+'new ArrayBuffer('.length;
  const target=extractFormulaUnits(file,text).find(u=>u.nodeStart===start);assert.ok(target);
  assert.doesNotThrow(()=>mutateArrayBufferByteCapacity(text,target),prelude);
 }
 // Verify a length-changing source replacement touches ONLY the selected literal.
 const multi=source('1000'),unit=extractFormulaUnits(file,multi).find(u=>u.nodeStart===multi.indexOf('new ArrayBuffer(')+'new ArrayBuffer('.length);assert.ok(unit);
 const mutation=mutateArrayBufferByteCapacity(multi,unit);assert.equal(mutation.sourceText,multi.slice(0,unit.nodeStart)+'999'+multi.slice(unit.nodeEnd));assert.equal(mutation.endDelta,-1);assert.equal(mutation.mutated,true);
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({scope:'Independent ECMAScript programming-resource contract,not physical PV validation',node:process.version,sweep,checks:'Narrow AST,source edit,eligibility,baseline/visit/sensitivity and fail-closed controls passed'},null,2)+'\n');
 console.log('PASS fixed-buffer capacity sweep0..16,separate reads/writes;opt-in8to7sensitivity;default8to12/overprovisioned/unused probes rejected;schema/AST/shadowing/rebinding/options/bounds/baseline/import/unvisited/unchanged controls pass.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
