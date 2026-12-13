import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResearchExecutor} from '../src/server/researchApi';
import {verifyResearchHttp} from './research-http-contract';
import {ResearchRequestSchema,validateResearchResponse} from '../src/studies/researchApi';
import {CouplingRequestSchema} from '../src/studies/pvtPemCoupling';
const request=CouplingRequestSchema.parse(JSON.parse(readFileSync('docs/examples/science-c/coupled.request.json','utf8'))),before=JSON.stringify(request),e=validateResearchResponse(await new ResearchExecutor().run(request),request);assert.equal(JSON.stringify(request),before);
const mutate=(fn:(o:Record<string,unknown>)=>void)=>{const bad=structuredClone(e) as {result:{output:Record<string,unknown>}};fn(bad.result.output);assert.throws(()=>validateResearchResponse(bad,request));};
mutate(o=>{(o.trace as {transferredJ:number}[])[0].transferredJ+=1;});mutate(o=>{(o.totals as {combinedResidualJ:number}).combinedResidualJ+=1;});mutate(o=>{o.thermalFeedback=true;});mutate(o=>{o.hydrogenDeltaKg=1;});mutate(o=>{o.numericalGate='failed_refinement';});
mutate(o=>{const r=o.finePemResult as {plan:{records:{availableW:number}[]}};r.plan.records[0].availableW+=1;});mutate(o=>{const r=o.collectorResult as {output:{fine:{trace:{electricalJm2:number}[]}}};r.output.fine.trace[0].electricalJm2+=1;});
assert.throws(()=>ResearchRequestSchema.parse({...request,plan:{...request.plan,electrolyzer:{...request.plan.electrolyzer,records:[]}}}));assert.throws(()=>ResearchRequestSchema.parse({...request,plan:{...request.plan,areaM2:0}}));const bad=structuredClone(request);bad.plan.electrolyzer.contextSha256='a'.repeat(64);assert.throws(()=>ResearchRequestSchema.parse(bad));
for(const efficiency of [0,1]){const r=structuredClone(request);r.plan.transferEfficiency=efficiency;validateResearchResponse(await new ResearchExecutor().run(r),r);}
const refined=structuredClone(request);Object.assign(refined.plan.collector,{gammaPerK:-.004,initialC:25,massKgM2:10,stepS:100,temperatureToleranceC:2,ambientLossWm2K:20});refined.plan.collector.records[0].solarWm2=1000;refined.plan.electrolyzer.maximumCurrentA=1000;refined.plan.hydrogenToleranceKg=1e-12;validateResearchResponse(await new ResearchExecutor().run(refined),refined);
const configured=process.env.PVLIB_REFERENCE_PYTHON;delete process.env.PVLIB_REFERENCE_PYTHON;validateResearchResponse(await new ResearchExecutor().run(request),request);if(configured)process.env.PVLIB_REFERENCE_PYTHON=configured;
await verifyResearchHttp('pvtPemCouplingEnabled', [request], `import json,sys
sys.path.insert(0,'sdk')
from solarpv_sdk import Client
r=Client(sys.argv[1],'coupling-test',enabled=True).run(json.load(open('docs/examples/science-c/coupled.request.json')))
assert r['envelope']['result']['operation']=='pvt_pem_coupled'
assert not r['energyAdoption'] and not r['financeMutation']
print('PASS coupling SDK real HTTP')`);
console.log('PASS coupling actual kernels, independent transfer/Faraday/energy witnesses, failed-refinement, token-free HTTP, SDK');
