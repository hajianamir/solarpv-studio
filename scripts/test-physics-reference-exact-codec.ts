import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {decodeExactReferenceValue as decode} from './physics-reference-exact-codec';
import {assertReferenceValue,executeReferenceFixture,extractFormulaUnits,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
for(const text of ['0','1','-1','9007199254740993','9'.repeat(700)])assert.equal(decode({$bigint:text},'expected'),BigInt(text));
for(const value of [0,1,null,'','01','-0','+1','1.0','1e3',' 1','1 ','9'.repeat(4097)])assert.throws(()=>decode({$bigint:value},'expected'));
for(const value of [{$bigint:'1',extra:0},{$bigint:'1',$dataView:{}},{$unknown:1},{$dataView:null},{$dataView:{bytes:[0],byteOffset:0,byteLength:1,extra:0}},{$dataView:{bytes:[256],byteOffset:0,byteLength:1}},{$dataView:{bytes:[0],byteOffset:-1,byteLength:1}},{$dataView:{bytes:[0],byteOffset:0,byteLength:2}},{$dataView:{bytes:[0],byteOffset:0,byteLength:.5}},{$dataView:{bytes:Array(4097).fill(0),byteOffset:0,byteLength:1}}])assert.throws(()=>decode(value,'inputs'));
const tag={$dataView:{bytes:[7,8,9],byteOffset:1,byteLength:2}};
const a=decode(tag,'inputs') as DataView,b=decode(tag,'inputs') as DataView;
assert.equal(a.getUint8(0),8);assert.equal(a.getUint8(1),9);assert.equal(a.byteLength,2);a.setUint8(0,99);assert.equal(b.getUint8(0),8);assert.deepEqual(tag.$dataView.bytes,[7,8,9]);
assert.throws(()=>decode(tag,'expected'));
for(const actual of [9007199254740993,'9007199254740993',null,9007199254740992n])assert.throws(()=>assertReferenceValue(actual,decode({$bigint:'9007199254740993'},'expected'),1e300,1e300));
assertReferenceValue({x:9007199254740993n},{x:decode({$bigint:'9007199254740993'},'expected')},0,0);
fs.mkdirSync('.cache',{recursive:true});const root=fs.mkdtempSync(path.resolve('.cache/exact-codec-'));
try{
 const file='src/engine/exact.ts',fixtureFile='scripts/fixtures/physics/exact.json';fs.mkdirSync(path.join(root,'src/engine'),{recursive:true});fs.mkdirSync(path.join(root,'scripts/fixtures/physics'),{recursive:true});
 async function run(source:string,expression:string,inputs:unknown[],expected:unknown,patch:Record<string,unknown>={},failure?:RegExp){
  fs.writeFileSync(path.join(root,file),source);const unit=extractFormulaUnits(file,source).find(u=>u.expression===expression);assert.ok(unit,expression);
  const record:PhysicsReferenceRecord={formulaId:unit.formulaId,fixtureFile,productionExport:'calculate',referenceTitle:'Independent exact arithmetic control',referenceUrl:'https://docs.python.org/3/library/fractions.html',referenceVersion:'test',referenceLocator:'Exact integer arithmetic and fresh byte storage'};
  const fixture={schemaVersion:1,formulaId:unit.formulaId,productionExport:'calculate',independentOfImplementation:true,inputs,expected,inputsEncoding:'js-exact-values-v1',expectedEncoding:'js-exact-values-v1',independentCalculation:'Exact large integer plus2, or3*2. View must begin at0 independently on every invocation.',tolerances:{absolute:0,relative:0},referenceSource:{title:record.referenceTitle,url:record.referenceUrl,version:record.referenceVersion,locator:record.referenceLocator},...patch};
  fs.writeFileSync(path.join(root,fixtureFile),JSON.stringify(fixture));if(failure)await assert.rejects(()=>executeReferenceFixture(record,root),failure);else await executeReferenceFixture(record,root);
 }
 const source='export function calculate(x:bigint){return x+2n;}';
 await run(source,'x+2n',[{$bigint:'9007199254740993'}],{$bigint:'9007199254740995'});
 await run(source,'x+2n',[{$bigint:'9007199254740993'}],{$bigint:'9007199254740994'},{},/output value mismatch/);
 await run(source,'x+2n',[{$bigint:'3'}],{$bigint:'5'},{expectedEncoding:'unknown'},/Unknown expected encoding/);
 await run(source,'x+2n',[{$bigint:'3'}],{$bigint:'5'},{inputsEncoding:'unknown'},/Unknown inputs encoding/);
 await run('export function calculate(x:number,view:DataView){if(view.getUint8(0)!==0)throw new Error("dirty");view.setUint8(0,1);return x*2;}','x*2',[3,{$dataView:{bytes:[0],byteOffset:0,byteLength:1}}],6);
 console.log('PASS exact BigInt values above2^53, canonical tags, strict types/malformed markers, bounded DataView bytes/offset/length, fresh baseline/mutant buffers and unchanged exact-node sensitivity. DataView output comparison deliberately unsupported.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
