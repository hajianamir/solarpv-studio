import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResearchExecutor} from '../src/server/researchApi';
import {verifyResearchHttp} from './research-http-contract';
import {ResearchRequestSchema,validateResearchResponse} from '../src/studies/researchApi';
import {IncoherentRequestSchema} from '../src/studies/incoherentOptics';
const request=IncoherentRequestSchema.parse(JSON.parse(readFileSync('docs/examples/references/incoherent.json','utf8'))),before=JSON.stringify(request),e=validateResearchResponse(await new ResearchExecutor().run(request),request);assert.equal(JSON.stringify(request),before);
const mutate=(fn:(o:Record<string,unknown>)=>void)=>{const bad=structuredClone(e) as {result:{output:Record<string,unknown>}};fn(bad.result.output);assert.throws(()=>validateResearchResponse(bad,request));};
for(const k of ['incidentWm2','reflectedWm2','transmittedWm2','absorbedWm2','residualWm2'])mutate(o=>{o[k]=Number(o[k])+1;});
mutate(o=>{const row=(o.trace as {reflectance:number;transmittance:number}[])[0];row.reflectance+=.01;row.transmittance-=.01;});mutate(o=>{o.referenceHashes={};});mutate(o=>{(o.runtime as {version:string}).version='latest';});
for(const mutate of [(p:typeof request.plan)=>{p.layers[1].n.pop();},(p:typeof request.plan)=>{p.layers[1].thicknessNm=500;},(p:typeof request.plan)=>{p.layers[1].thicknessNm=1e9;},(p:typeof request.plan)=>{p.layers[0].k[0]=.1;}]){const p=structuredClone(request.plan);mutate(p);assert.throws(()=>ResearchRequestSchema.parse({...request,plan:p}));}
assert.throws(()=>ResearchRequestSchema.parse({...request,plan:{...request.plan,path:'/etc/passwd'}}));
for(const count of [1,2,4]){const r=structuredClone(request);r.plan.layers.splice(1,1,...Array.from({length:count},(_,i)=>({...structuredClone(request.plan.layers[1]),n:[1.5+i*.2,1.6+i*.2,1.7+i*.2]})));validateResearchResponse(await new ResearchExecutor().run(r),r);}
const configured=process.env.PVLIB_REFERENCE_PYTHON;assert.ok(configured);delete process.env.PVLIB_REFERENCE_PYTHON;await assert.rejects(()=>new ResearchExecutor().run(request),/Optional reference runtime/);process.env.PVLIB_REFERENCE_PYTHON=configured;
await verifyResearchHttp('incoherentOpticsEnabled', [request], `import json,sys
sys.path.insert(0,'sdk')
from solarpv_sdk import Client
r=Client(sys.argv[1],'incoherent-test',enabled=True).run(json.load(open('docs/examples/references/incoherent.json')))
assert r['envelope']['result']['operation']=='incoherent_optics'
assert not r['energyAdoption'] and not r['financeMutation']
print('PASS incoherent SDK real HTTP')`);
console.log('PASS incoherent actual engine, independent geometric-series/tamper, separate runtime, token-free HTTP and SDK');
