import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResearchExecutor} from '../src/server/researchApi';
import {verifyResearchHttp} from './research-http-contract';
import {ResearchRequestSchema,validateResearchResponse} from '../src/studies/researchApi';
import {BatteryProtocolRequestSchema} from '../src/studies/batteryProtocol';
const request=BatteryProtocolRequestSchema.parse(JSON.parse(readFileSync('docs/examples/science-b/protocol.synthetic.json','utf8'))),before=JSON.stringify(request),e=validateResearchResponse(await new ResearchExecutor().run(request),request);assert.equal(JSON.stringify(request),before);
type Output={runs:{meshPoints:number;maxTimeStepS:number;segments:{trace:{capacityAh:number;temperatureK:number;currentA:number;timeS:number;totalHeatingWm3:number}[]}[]}[];capacityLedgerErrorAh:number;timeDelta:{voltageV:number};netDischargeAh:number;referenceHashes:unknown;numericalGate:string};
const mutate=(fn:(o:Output)=>void)=>{const bad=structuredClone(e) as unknown as {result:{output:Output}};fn(bad.result.output);assert.throws(()=>validateResearchResponse(bad,request));};
mutate(o=>{o.runs[0].segments[1].trace[0].capacityAh+=1;});mutate(o=>{o.runs[0].segments[0].trace[1].totalHeatingWm3+=1;});mutate(o=>{o.runs[0].segments[0].trace[1].currentA=0;});mutate(o=>{o.runs[3].maxTimeStepS*=2;});mutate(o=>{o.runs[1].meshPoints++;});mutate(o=>{o.runs[0].segments[0].trace[1].timeS++;});mutate(o=>{o.timeDelta.voltageV++;});mutate(o=>{o.netDischargeAh++;});mutate(o=>{o.referenceHashes={};});mutate(o=>{o.numericalGate='failed_convergence';});
for(const update of [{extra:1},{steps:[]},{sei:true},{steps:[{currentA:11,durationS:30}]},{steps:[{currentA:1,durationS:600},{currentA:1,durationS:600},{currentA:1,durationS:600},{currentA:1,durationS:600}]}])assert.throws(()=>ResearchRequestSchema.parse({...request,plan:{...request.plan,...update}}));
await verifyResearchHttp('batteryProtocolEnabled', [request], `import json,sys
sys.path.insert(0,'sdk')
from solarpv_sdk import Client
r=Client(sys.argv[1],'battery-protocol-test',enabled=True).run(json.load(open('docs/examples/science-b/protocol.synthetic.json')))
assert r['envelope']['result']['operation']=='battery_protocol'
assert not r['energyAdoption'] and not r['financeMutation']
print('PASS battery protocol SDK real HTTP')`, { sdkTimeoutMs: 90_000 });
console.log('PASS battery protocol actual kernels, independent ledgers, tamper rejection, token-free HTTP, SDK');
