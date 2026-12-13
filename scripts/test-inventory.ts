import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResearchExecutor} from '../src/server/researchApi';
import {verifyResearchHttp} from './research-http-contract';
import {ResearchRequestSchema,validateResearchResponse} from '../src/studies/researchApi';
import {MaterialInventoryRequestSchema} from '../src/studies/materialInventory';
const request=MaterialInventoryRequestSchema.parse(JSON.parse(readFileSync('docs/examples/references/inventory.json','utf8'))),before=JSON.stringify(request),e=validateResearchResponse(await new ResearchExecutor().run(request),request);assert.equal(JSON.stringify(request),before);
const mutate=(fn:(o:Record<string,unknown>)=>void)=>{const bad=structuredClone(e) as {result:{output:Record<string,unknown>}};fn(bad.result.output);assert.throws(()=>validateResearchResponse(bad,request));};
mutate(o=>{const m=(o.materials as {trace:{usedInModulesKg:number}[]}[])[0];m.trace[0].usedInModulesKg+=1;});
mutate(o=>{(o.selectedMaterialTotals as {landfillKg:number}).landfillKg+=1;});
mutate(o=>{(o.reconciliation as {status:string}).status='outside_declared_tolerance';});
mutate(o=>{(o.reconciliation as {comparisons:{residualKg:number}[]}).comparisons[0].residualKg+=1;});
mutate(o=>{o.referenceHashes={};});mutate(o=>{(o.runtime as {version:string}).version='latest';});
assert.throws(()=>ResearchRequestSchema.parse({...request,plan:{...request.plan,path:'/etc/passwd'}}));
assert.throws(()=>ResearchRequestSchema.parse({...request,plan:{...request.plan,materials:['glass','glass']}}));
for(const context of ['b'.repeat(64),null]){const r=structuredClone(request);if(context===null)r.plan.inventory=null;else r.plan.inventory!.contextSha256=context;validateResearchResponse(await new ResearchExecutor().run(r),r);}
const configured=process.env.PVLIB_REFERENCE_PYTHON;assert.ok(configured);delete process.env.PVLIB_REFERENCE_PYTHON;await assert.rejects(()=>new ResearchExecutor().run(request),/Optional reference runtime/);process.env.PVLIB_REFERENCE_PYTHON=configured;
await verifyResearchHttp('materialInventoryEnabled', [request], `import json,sys
sys.path.insert(0,'sdk')
from solarpv_sdk import Client
r=Client(sys.argv[1],'inventory-test',enabled=True).run(json.load(open('docs/examples/references/inventory.json')))
assert r['envelope']['result']['operation']=='pvice_inventory'
assert not r['energyAdoption'] and not r['financeMutation']
print('PASS inventory SDK real HTTP')`);
console.log('PASS inventory actual engine, independent material-ledger/tamper, separate runtime, token-free HTTP and SDK');
