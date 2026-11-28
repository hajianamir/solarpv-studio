import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {calculateKimberSeries,type KimberRequest} from '../src/engine/reference/kimberSeries';
const source=fs.readFileSync('docs/audit/m02-kimber-helper-evidence/baseline-source.txt','utf8');
const file=path.resolve(`src/engine/reference/kimber-baseline-${randomUUID()}.ts`);fs.writeFileSync(file,source);
try{
 const before=(await import(pathToFileURL(file).href)).calculateKimberSeries as typeof calculateKimberSeries;
 const cases:{name:string;input:KimberRequest}[]=[];
 function request(rain:number[],dt=1,window=1,threshold=0,grace=.04):KimberRequest{return {timezone:'UTC',weatherQuality:'assumed',parameterQuality:'user_configured',manualWashTimestamps:[],parameters:{cleaningThresholdMm:threshold,lossRatePerDay:.024,gracePeriodDays:grace,maxLossFraction:.9,initialLossFraction:.1,rainAccumulationHours:window},steps:rain.map((rainfallMm,i)=>({timestamp:new Date(Date.UTC(2025,0,1)+(i+1)*dt*3600000).toISOString(),rainfallMm,unsoiledEnergyWh:100}))};}
 for(const dt of [.25,.5,1,24])for(const window of [dt,3*dt,24])for(const threshold of [0,.5,.3])for(const grace of [.04,1,2])cases.push({name:`grid:${dt}/${window}/${threshold}/${grace}`,input:request([.3,.5,0,Number.MIN_VALUE,Number.MAX_VALUE,0,.1,.4,0,0],dt,window,threshold,grace)});
 cases.push({name:'policy-binary-threshold',input:request([.1,.4,0],1,2,.5)},{name:'annual',input:request([.3,.5,...Array(8758).fill(0)])},{name:'drought',input:request([.3,.5,...Array(240).fill(0)])});
 for(const mutate of [(r:KimberRequest)=>{r.steps[0].rainfallMm=-1;},(r:KimberRequest)=>{r.steps[0].rainfallMm=NaN;},(r:KimberRequest)=>{r.steps[0].unsoiledEnergyWh=undefined;},(r:KimberRequest)=>{r.manualWashTimestamps=[r.steps[1].timestamp];},(r:KimberRequest)=>{r.parameters.gracePeriodDays=0;}]){const input=request([.3,.5,0]);mutate(input);cases.push({name:'boundary-contract',input});}
 for(const name of fs.readdirSync('scripts/fixtures/physics').filter(n=>/^kimber-0131-.*\.json$/.test(n)))cases.push({name,input:JSON.parse(fs.readFileSync(`scripts/fixtures/physics/${name}`,'utf8')).inputs[0]});
 const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
 const rows=cases.map(c=>{const original=before(structuredClone(c.input)),candidate=calculateKimberSeries(structuredClone(c.input));assert.deepEqual(candidate,original,c.name);return {name:c.name,status:original.status,sampleCount:original.samples?.length??0,resultSha256:sha(JSON.stringify(original))};});
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({baselineSha256:sha(source),comparison:'Exact in-memory deep equality including undefined fields; serialized hashes are supplemental only',cases:rows},null,2)+'\n');
 console.log(`PASS${cases.length} exact original/candidate full-object comparisons, including annual,binary threshold,subnormal/extreme rain,manual wash,invalid and historical fixture inputs. Not independent physical validation.`);
}finally{fs.rmSync(file,{force:true});}
