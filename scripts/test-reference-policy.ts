import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ReferenceLossStatus} from '../src/components/ReferenceLossStatus';
import {calculateKimberSeries} from '../src/engine/reference/kimberSeries';
import {evaluateAnnualReferenceLosses,type AnnualReferenceInput} from '../src/engine/reference/annualReferenceLosses';
import {computeConfiguredWaterfall} from '../src/engine/waterfallArgs';
import {ClimateCitySchema} from '../src/engine/core/projectMigration';
import {getDefaultClimateCity} from '../src/engine/climaticData';

const historicalPath='scripts/fixtures/kimber-historical-v1.json';
const historicalBytes=readFileSync(historicalPath);
const sha=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
const historical=JSON.parse(historicalBytes.toString());
assert.equal(historical.expected.modelVersion,'1.0.0');
assert.equal(historical.expected.algorithmPolicy,undefined);
const input=structuredClone(historical.inputs[0]);
const output=calculateKimberSeries(input);
assert.equal(output.modelVersion,'2.0.0');
assert.equal(output.algorithmPolicy,'exact-binary64-rain-window-v1');
assert.match(output.replayPolicy,/recompute-raw-inputs.*not historical-output replay/);
assert.match(output.limitations,/not decimal or guaranteed pandas/);
// Input-only restore means recomputation, never relabel or mutate stored historic output.
assert.equal(historical.expected.modelVersion,'1.0.0');
assert.equal(sha(readFileSync(historicalPath)),sha(historicalBytes));
const invalid=calculateKimberSeries({...input,parameters:{...input.parameters,gracePeriodDays:0}});
assert.equal(invalid.status,'missing_or_unsupported');assert.equal(invalid.modelVersion,'2.0.0');
assert.equal(invalid.algorithmPolicy,output.algorithmPolicy);

// Independent audit's compatibility witness: binary .1+.4 > .5 by 2^-55.
// pandas floating sum rounds to .5; its [.1,.101,.102] is NOT our policy target.
const edge={...input,parameters:{...input.parameters,cleaningThresholdMm:.5,lossRatePerDay:.024,initialLossFraction:.1,maxLossFraction:.9,gracePeriodDays:.04,rainAccumulationHours:2},manualWashTimestamps:[],
 steps:[.1,.4,0].map((rainfallMm,i)=>({timestamp:new Date(Date.UTC(2025,0,1)+(i+1)*3600000).toISOString(),rainfallMm}))};
assert.deepEqual(calculateKimberSeries(edge).samples!.map(s=>s.lossFraction),[.1,0,.001]);

const fixture=JSON.parse(readFileSync('scripts/fixtures/physics/annual-reference-15041e19dc16.json','utf8'));
const raw:AnnualReferenceInput=structuredClone(fixture.inputs[0]);
const restored=ClimateCitySchema.parse({...getDefaultClimateCity(),annualReferenceLosses:JSON.parse(JSON.stringify(raw))});
assert.deepEqual(restored.annualReferenceLosses,raw);
const evaluated=evaluateAnnualReferenceLosses(restored.annualReferenceLosses!);
assert.equal(evaluated.status,'computed');
const report=computeConfiguredWaterfall({installedCapacityKwp:100,peakSunHours:5,annualReferenceLosses:restored.annualReferenceLosses!,referenceSite:raw.site});
const serialized=JSON.parse(JSON.stringify(report));
assert.equal(serialized.annualReference.metadata.soiling.modelVersion,'2.0.0');
assert.equal(serialized.annualReference.metadata.soiling.algorithmPolicy,output.algorithmPolicy);
assert.equal(serialized.annualReference.metadata.soiling.replayPolicy,output.replayPolicy);
assert.match(serialized.annualReference.metadata.soiling.limitations,/restored raw inputs recompute/);
assert.equal(serialized.annualReference.metadata.soiling.samples,undefined);
const stage=serialized.stages.find((s:{id:string})=>s.id==='soiling');
assert.match(stage.descriptionEn,/exact binary-input strict threshold/);assert.match(stage.descriptionEn,/not historical output replay/);
assert.match(stage.descriptionFa,/نه بازپخش خروجی تاریخی/);
for(const lang of ['en','fa'] as const){
 const html=renderToStaticMarkup(React.createElement(ReferenceLossStatus,{evaluation:evaluated,lang}));
 assert.match(html,/data-testid="kimber-policy-disclosure"/);assert.match(html,/2.0.0/);
 assert.match(html,lang==='en'?/not historical output replay/:/نه بازپخش خروجی تاریخی/);
}
console.log('PASS versioned Kimber policy: current/unavailable outputs, historic fixture unchanged, exact-binary compatibility witness, raw project restore/current-policy recomputation, serialized waterfall metadata and English/Persian rendered disclosures. Not historic numeric-output reproduction.');
