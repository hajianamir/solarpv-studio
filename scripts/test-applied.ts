import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResearchExecutor} from '../src/server/researchApi';
import {verifyResearchHttp} from './research-http-contract';
import {ResearchRequestSchema,validateResearchResponse} from '../src/studies/researchApi';
const requests=['local','pv'].map(n=>ResearchRequestSchema.parse(JSON.parse(readFileSync(`docs/examples/applied/${n}.json`,'utf8'))));
for(const request of requests){
 const before=JSON.stringify(request),e=await new ResearchExecutor().run(request);validateResearchResponse(e,request);assert.equal(JSON.stringify(request),before);
 const bad=structuredClone(e) as {result:{output:Record<string,unknown>}};
 if(request.operation==='bill_local_ensemble'){
  const o=bad.result.output as {members:{records:{energyKwh:number;offsetMinutes:number}[]}[]};o.members[0].records[0].energyKwh+=1;assert.throws(()=>validateResearchResponse(bad,request));o.members[0].records[0].energyKwh-=1;o.members[0].records[0].offsetMinutes+=60;
 }else{const o=bad.result.output as {scenarios:{lcoe:number}[]};o.scenarios[0].lcoe+=1;}
 assert.throws(()=>validateResearchResponse(bad,request));assert.throws(()=>ResearchRequestSchema.parse({...request,plan:{...request.plan,extra:1}}));
}
await verifyResearchHttp('appliedResearchEnabled', requests, `import json,sys
sys.path.insert(0,'sdk')
from solarpv_sdk import Client
r=Client(sys.argv[1],'applied-test',enabled=True).run(json.load(open('docs/examples/applied/pv.json')))
assert r['envelope']['result']['operation']=='pv_lcoe_scenarios'
assert not r['energyAdoption'] and not r['financeMutation']
print('PASS applied SDK real HTTP')`);
console.log('PASS applied actual Python, independent witnesses/tamper, token-free HTTP and SDK');
