import assert from 'node:assert/strict';
import fs from 'node:fs';
import {assessDrainageAndGroundwater,assessSaltCorrosion,classifyCorrosionCategory,screeningInputProvenance} from '../src/engine/corrosion/saltCorrosionEngine';
import {requireFinancialTrialLcoeMwh} from '../src/engine/core/uncertaintyPropagation';
import {SiteGeotechnicalOverridesSchema} from '../src/engine/core/projectMigration';
for(const v of [NaN,Infinity,-Infinity,-1]){
 assert.throws(()=>classifyCorrosionCategory(v),/INVALID_COASTLINE_DISTANCE/);
 await assert.rejects(assessSaltCorrosion({latitude:25,longitude:55,distanceToSeaKm:v,resolveDistance:true}),/INVALID_COASTLINE_DISTANCE/);
 assert.equal(SiteGeotechnicalOverridesSchema.safeParse({distanceToCoastKm:v}).success,false);
}
for(const v of [0,1,3,60])assert.equal(SiteGeotechnicalOverridesSchema.safeParse({distanceToCoastKm:v}).success,true);
assert.equal(classifyCorrosionCategory(0),'C5');assert.equal(classifyCorrosionCategory(60),'C1');
assert.equal(requireFinancialTrialLcoeMwh(2),2000);assert.equal(requireFinancialTrialLcoeMwh(0),0);
for(const v of [null,NaN,Infinity,Number.MAX_VALUE])assert.throws(()=>requireFinancialTrialLcoeMwh(v),/UQ_LCOE_UNDEFINED/);
assert.equal(screeningInputProvenance(undefined),'default_assumption');assert.equal(screeningInputProvenance(5),'supplied_unverified');
for(const params of [{},{groundwaterDepthM:1},{drainageCondition:'poor_flood_prone' as const},{drainageCondition:'well_drained' as const,groundwaterDepthM:5}]){
 const r=assessDrainageAndGroundwater(params);
 assert.equal(r.assessmentStatus,'unassessed_screening_only');
 assert.equal(r.inputProvenance.groundwaterDepthM,params.groundwaterDepthM===undefined?'default_assumption':'supplied_unverified');
 const text=JSON.stringify(r);assert.ok(!text.includes('15-20%'));assert.ok(!text.includes('no heavy civil ditching required'));assert.ok(!text.includes('50-year'));assert.match(text,/site investigation/);
 assert.deepEqual(JSON.parse(JSON.stringify(r)),r);
}
// Capture only actual stochastic-pipeline inputs/outputs for separate SciPy
// verification, not as independent targets. No result substitution or mocks.
const file='src/engine/core/uncertaintyPropagation.ts';const tmp='src/engine/core/uncertaintyPropagation.continuation-probe.ts';
const source=fs.readFileSync(file,'utf8');const needle='    genMwhSamples.push(trialYieldKwh / 1000.0);';assert.equal(source.split(needle).length,2);
const rows:unknown[]=[];const key='__continuationSoilingProbe';Reflect.set(globalThis,key,(row:unknown)=>rows.push(row));
try{
 fs.writeFileSync(tmp,source.replace(needle,`    Reflect.get(globalThis,'${key}')({p:copulaSamples[i].u2,soilingPct,ghiFactor,soilingDerateRatio,trialYieldKwh});\n`+needle));
 const module=await import('../'+tmp);
 const {DEFAULT_FINANCIAL_PRICING}=await import('../src/engine/financialEngine');
 module.runFinancialUncertaintyPropagation({plantCapacityKwp:1,inverterCapacityKw:1,baseAnnualYieldKwh:1800,basePricing:DEFAULT_FINANCIAL_PRICING,sampleSize:2000,seed:42});
 assert.equal(rows.length,2000);fs.mkdirSync('.cache',{recursive:true});fs.writeFileSync('.cache/continuation-soiling-observed.json',JSON.stringify(rows));
}finally{fs.rmSync(tmp,{force:true});Reflect.deleteProperty(globalThis,key);}
console.log('PASS continuation boundaries, import finite/nonnegative checks, drainage provenance/withheld design, 2000 actual pipeline samples captured for separate independent SciPy comparison');

// Workflow structure regression: the full matrix audit must retain both bases.
const ci=fs.readFileSync('.github/workflows/ci.yml','utf8');
const matrixJob=ci.split('  build-and-test:')[1].split('\n  windows-')[0];
const checkoutStep=matrixJob.split('\n      - ').find(step=>step.startsWith('uses: actions/checkout@'));
assert.ok(checkoutStep);
assert.match(checkoutStep,/^uses: actions\/checkout@[0-9a-f]{40}\b/);
assert.match(checkoutStep,/^          fetch-depth: 0\s*$/m);
for(const base of ['53d382174fe660313d8a2bae9d1cec2e30705b64','935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b'])assert.ok(matrixJob.includes(`git cat-file -e ${base}^{commit}`));
assert.ok(matrixJob.includes('node scripts/ci-command.mjs npm run test:audit'));
console.log('PASS static workflow contract: full-history checkout and explicit required-object preflight for matrix audit; not a remote CI pass');
