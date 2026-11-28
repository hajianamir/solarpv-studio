import assert from 'node:assert/strict';
import {calculateKimberSeries, type KimberRequest} from '../src/engine/reference/kimberSeries';
import {evaluateAnnualReferenceLosses, type AnnualReferenceInput} from '../src/engine/reference/annualReferenceLosses';
import {computeConfiguredWaterfall} from '../src/engine/waterfallArgs';

export function request(rain:number[],hours=1):KimberRequest {
 return {timezone:'UTC',weatherQuality:'assumed',parameterQuality:'user_configured',manualWashTimestamps:[],
 parameters:{cleaningThresholdMm:0,lossRatePerDay:.024,gracePeriodDays:.04,maxLossFraction:.9,initialLossFraction:0,rainAccumulationHours:hours},
 steps:rain.map((rainfallMm,i)=>({timestamp:new Date(Date.UTC(2025,0,1)+(i+1)*hours*3600000).toISOString(),rainfallMm,unsoiledEnergyWh:100}))};
}
function values(r:KimberRequest) {const out=calculateKimberSeries(r);assert.equal(out.status,'computed');return out.samples!.map(s=>s.lossFraction);}
// Fraction budget 1e-12; annual sums allow 2e-12 relative (8760 binary64
// additions times machine epsilon). No tolerance is used for event decisions.
function close(a:number,b:number){assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=1e-12+2e-12*Math.abs(b),`${a} != ${b}`);}
// Independent hand arithmetic: both wet hours clean, hour 3 is dry and outside .96h grace.
const minimal=request([.3,.5,0]);
assert.deepEqual(values(minimal),[0,0,.001]);
const drought=request([.3,.5,...Array(240).fill(0)]);
close(values(drought).at(-1)!, .24);
// Strict equality and adjacent binary-representable threshold boundaries; no epsilon.
for(const threshold of [.5-Number.EPSILON,.5,.5+Number.EPSILON]) {
 const r=request([0,.5,0]);r.parameters.cleaningThresholdMm=threshold;
 close(values(r)[1],threshold<.5?0:.001);
}
for(const wet of [Number.MIN_VALUE,1e-200,1e-20,.3,Number.MAX_VALUE]) {
 const r=request([.3,.5,0,wet,0]);r.parameters.initialLossFraction=.1;
 const v=values(r);close(v[2],.001);close(v[3],0);close(v[4],.001);
}
// A large rain event must not permanently hide a subsequent small event.
const mixed=request([1e200,.25,0]);assert.deepEqual(values(mixed),[0,0,.001]);
// Exact binary sum .1+.2 is greater than binary .3: declared IEEE-input policy.
const boundary=request([.1,.2]);boundary.parameters.rainAccumulationHours=2;boundary.parameters.cleaningThresholdMm=.3;
assert.equal(values(boundary)[1],0);
// Independent O(n*window) oracle using exact binary fractions via Number.toString(2),
// deliberately distinct from production bit decoding. Small vectors only.
function units(n:number):bigint {
 const [whole,frac='']=n.toString(2).split('.');
 return BigInt('0b'+whole+frac) << BigInt(1074-frac.length);
}
function oracle(r:KimberRequest):number[] {
 const dt=(Date.parse(r.steps[1].timestamp)-Date.parse(r.steps[0].timestamp))/3600000;
 let raw=r.parameters.initialLossFraction,last:number|null=null;
 return r.steps.map((s,i)=>{
  const rain=r.steps.slice(0,i+1).filter((_,j)=>(i-j)*dt<r.parameters.rainAccumulationHours).reduce((a,s)=>a+units(s.rainfallMm!),0n);
  if(i)raw+=r.parameters.lossRatePerDay*dt/24;
  if(rain>units(r.parameters.cleaningThresholdMm))last=i*dt;
  if((last!==null&&i*dt-last<r.parameters.gracePeriodDays*24)||r.manualWashTimestamps.includes(s.timestamp))raw=0;
  return Math.min(raw,r.parameters.maxLossFraction);
 });
}
let cases=0;
for(const dt of [.25,.5,1,24])for(const window of [dt,dt*3,24])for(const grace of [.04,1,2])for(const threshold of [0,.3,.5,1]) {
 const rain=Array.from({length:80},(_,i)=>[.3,.5,0,0,0,.1,.2,0,0,0,0,0][i%12]);
 const r=request(rain,dt);Object.assign(r.parameters,{rainAccumulationHours:window,gracePeriodDays:grace,cleaningThresholdMm:threshold,initialLossFraction:.02});
 r.manualWashTimestamps=[r.steps[39].timestamp];
 const expected=oracle(r);values(r).forEach((v,i)=>close(v,expected[i]));cases++;
}
export const annual:AnnualReferenceInput={schemaVersion:1,year:2025,site:{latitude:35.6892,longitude:51.389},energyQuality:'assumed',energySource:'Synthetic M-01 regression; no field validation',
 soiling:request([.3,.5,...Array(8758).fill(0)]),energy:[]};
annual.energy=annual.soiling!.steps.map(s=>({timestamp:s.timestamp,cleanDcEnergyWh:100}));
const result=evaluateAnnualReferenceLosses(annual,annual.site);assert.equal(result.status,'computed');
// Independent finite arithmetic sequence capped at .9. No production output as target.
let expectedLost=0;for(let i=0;i<8760;i++)expectedLost+=100*Math.min(.9,Math.max(0,i-1)*.001);
close(result.soilingLossPct!,expectedLost/876000*100);
close(result.metadata!.afterSoilingEnergyWh,876000-expectedLost);
const config={installedCapacityKwp:100,peakSunHours:5,soilingLossPct:0,snowLossPct:0,annualThermalDerateOverridePct:0,referenceSite:annual.site};
const out=computeConfiguredWaterfall({...config,annualReferenceLosses:annual});
const equivalent=computeConfiguredWaterfall({...config,soilingLossPct:expectedLost/876000*100});
close(out.finalEnergyKwh,equivalent.finalEnergyKwh);assert.equal(out.annualReference?.status,'computed');
const quarter=request([.3,.5,...Array(35038).fill(0)],.25);assert.equal(values(quarter).length,35040);
console.log(`PASS M-01: minimal/drought/extreme scales, strict binary threshold, ${cases} exact-rational cadence/window/grace/wash cases, annual energy and configured waterfall, 35040 samples. Not field validation.`);
