import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {calculateSolarPosition} from '../src/engine/solarPvEngine';
import {evaluateReferenceDiode} from '../src/engine/core/referenceDiodeSolver';
const file=process.argv[2];assert.ok(file,'Independent corpus path required');const bytes=fs.readFileSync(file);
const data=JSON.parse(bytes.toString()) as {referenceVersion:string;solar:{inputs:Parameters<typeof calculateSolarPosition>;zenithDeg:number;azimuthDeg:number}[];diode:{inputs:unknown;expected:Record<'voc'|'isc'|'vmp'|'imp'|'pmp',number>}[]};
assert.equal(data.referenceVersion,'0.13.1');
const vector=(z:number,a:number)=>{const r=Math.PI/180;return [Math.sin(z*r)*Math.sin(a*r),Math.sin(z*r)*Math.cos(a*r),Math.cos(z*r)];};
let maxSeparation=0,maxZenith=0,maxAzimuth=0;let worstSolar:unknown;const solarFailures=[];
for(const c of data.solar){
 const actual=calculateSolarPosition(...c.inputs);for(const value of Object.values(actual))assert.ok(Number.isFinite(value));
 assert.ok(actual.azimuthDeg>=0&&actual.azimuthDeg<360);
 const u=vector(actual.zenithDeg,actual.azimuthDeg),v=vector(c.zenithDeg,c.azimuthDeg);
 const chord=Math.hypot(...u.map((x,i)=>x-v[i]));const angle=2*Math.asin(Math.min(1,chord/2))*180/Math.PI;
 if(angle>maxSeparation){maxSeparation=angle;worstSolar={inputs:c.inputs,actual,reference:c,vectorSeparationDeg:angle};}
 maxZenith=Math.max(maxZenith,Math.abs(actual.zenithDeg-c.zenithDeg));maxAzimuth=Math.max(maxAzimuth,Math.abs(((actual.azimuthDeg-c.azimuthDeg+540)%360)-180));
 // Existing simplified NOAA comparison budget0.1deg;NOT SPA's own accuracy.
 // Vector separation remains meaningful when azimuth is singular near zenith.
 if(angle>.1)solarFailures.push({inputs:c.inputs,angle});
}
const maxima={voc:0,isc:0,vmp:0,imp:0,pmp:0};const diodeFailures=[];
for(const c of data.diode){const a=evaluateReferenceDiode(c.inputs);if(a.status!=='available'){diodeFailures.push({input:c.inputs,result:a});continue;}
 assert.equal(a.financialAdoptionEligible,false);
 for(const k of Object.keys(maxima) as (keyof typeof maxima)[]){const delta=Math.abs(a[k]-c.expected[k]);maxima[k]=Math.max(maxima[k],delta);
 //0.00001unit absolute plus1e-8relative: bounded solver vs LambertW
 // component comparison budget,not a manufacturer or field accuracy claim.
 if(!Number.isFinite(delta)||delta>1e-5+1e-8*Math.abs(c.expected[k]))diodeFailures.push({input:c.inputs,quantity:k,actual:a[k],reference:c.expected[k],delta});}
}
const result={referenceVersion:data.referenceVersion,corpusSha256:createHash('sha256').update(bytes).digest('hex'),scope:'Independent implementation component comparison,not field/whole-system validation',solar:{count:data.solar.length,maxSeparation,maxZenith,maxAzimuth,worstSolar,failures:solarFailures},diode:{count:data.diode.length,maxAbsoluteDifferences:maxima,failures:diodeFailures}};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));assert.equal(solarFailures.length,0,'Solar vector comparison exceeds declared existing approximation budget');assert.equal(diodeFailures.length,0,'Diode component comparison outside declared numerical budget');
