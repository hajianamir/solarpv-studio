import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResearchExecutor} from '../src/server/researchApi';
import {verifyResearchHttp} from './research-http-contract';
import {ResearchRequestSchema,validateResearchResponse} from '../src/studies/researchApi';
const requests=['pvdeg','pvice','optics'].map(name=>ResearchRequestSchema.parse(JSON.parse(readFileSync(`docs/examples/references/${name}.json`,'utf8'))));
for(const request of requests){
 const before=JSON.stringify(request),envelope=await new ResearchExecutor().run(request);validateResearchResponse(envelope,request);assert.equal(JSON.stringify(request),before);
 const mutate=(fn:(o:Record<string,unknown>)=>void)=>{const bad=structuredClone(envelope) as {result:{output:Record<string,unknown>}};fn(bad.result.output);assert.throws(()=>validateResearchResponse(bad,request));};
 if(request.operation==='pvdeg_acceleration'){
  mutate(o=>{o.accelerationFactor=Number(o.accelerationFactor)+1;});mutate(o=>{o.meanFieldRate=Number(o.meanFieldRate)*2;});
 }else if(request.operation==='pvice_massflow'){
  mutate(o=>{(o.trace as {areaM2:number}[])[0].areaM2+=1;});mutate(o=>{(o.trace as {manufacturingInputKg:number}[])[0].manufacturingInputKg+=1;});mutate(o=>{(o.totals as {landfillKg:number}).landfillKg+=1;});
 }else{
  mutate(o=>{(o.trace as {reflectance:number;transmittance:number}[])[0].reflectance+=.01;(o.trace as {transmittance:number}[])[0].transmittance-=.01;});mutate(o=>{o.absorbedWm2=Number(o.absorbedWm2)+1;});
 }
 mutate(o=>{(o.runtime as {version:string}).version='latest';});mutate(o=>{o.referenceHashes={};});
 const bad=structuredClone(envelope) as {result:{projectApproval:string}};bad.result.projectApproval='approved';assert.throws(()=>validateResearchResponse(bad,request));
 assert.throws(()=>ResearchRequestSchema.parse({...request,plan:{...request.plan,extra:1}}));
}
for(const malformed of [{...requests[1],plan:{...requests[1].plan,path:'/etc/passwd'}},{...requests[0],plan:{...requests[0].plan,alreadyAppliedMechanisms:['aging']}},{...requests[2],plan:{...requests[2].plan,polarization:'unknown'}}])assert.throws(()=>ResearchRequestSchema.parse(malformed));
for(const angle of [0,30,60,80])for(const pol of ['s','p','unpolarized']){const raw=structuredClone(requests[2]);assert.equal(raw.operation,'coherent_optics');if(raw.operation!=='coherent_optics')throw new Error('fixture');raw.plan.angleDeg=angle;raw.plan.polarization=pol as 's'|'p'|'unpolarized';const request=ResearchRequestSchema.parse(raw);validateResearchResponse(await new ResearchExecutor().run(request),request);}
const silicon=ResearchRequestSchema.parse(JSON.parse(readFileSync('docs/examples/references/silicon.json','utf8')));validateResearchResponse(await new ResearchExecutor().run(silicon),silicon);
const configured=process.env.PVLIB_REFERENCE_PYTHON;assert.ok(configured,'Set separate PVLIB_REFERENCE_PYTHON');delete process.env.PVLIB_REFERENCE_PYTHON;await assert.rejects(()=>new ResearchExecutor().run(requests[0]),/Optional reference runtime/);process.env.PVLIB_REFERENCE_PYTHON=configured;
await verifyResearchHttp('referenceModelsEnabled', requests, `import json,sys
sys.path.insert(0,'sdk')
from solarpv_sdk import Client
r=Client(sys.argv[1],'science-test',enabled=True).run(json.load(open('docs/examples/references/optics.json')))
assert r['envelope']['result']['output']['runtime']['package']=='tmm'
assert not r['energyAdoption'] and not r['financeMutation']
print('PASS reference SDK real HTTP')`);
console.log('PASS reference adapters actual Python/API, independent ledger/tamper, token-free HTTP, immutable plans and SDK research boundary');
