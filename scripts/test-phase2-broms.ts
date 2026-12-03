import assert from 'node:assert/strict';
import {calculateBromsPileSizing} from '../src/engine/geotech/bromsMethod';
import {calculateStructuralAndFoundations} from '../src/engine/structuralEngine';
import {FIXTURE_S1} from '../src/engine/core/structuralContract';
let count=0,legacyPasses=0;
for(const soil of ['medium_clay','loose_sand','dense_sand_gravel'] as const)
for(const lateral of [0,.1,5,10000])for(const lever of [0,.8,2,4])for(const target of [1,1.75,2.5]){
 const r=calculateBromsPileSizing(lateral,lever,.5,soil,250,34,35,18,target);
 assert.equal(r.assessmentStatus,'unassessed');assert.equal(r.isFosSafe,false);assert.match(r.notes,/UNASSESSED.*head restraint/);
 if(r.legacyScreenPassed)legacyPasses++;
 if(r.isSearchLimitExhausted)assert.equal(r.legacyScreenPassed,false);
 assert.equal(JSON.parse(JSON.stringify(r)).isFosSafe,false);count++;
}
assert.ok(legacyPasses>0,'Contains cases which previously asserted a safe design');
const structural=calculateStructuralAndFoundations({...FIXTURE_S1,foundationType:'rammed_steel_pile'});
assert.equal(structural.isStructurallySafe,false);assert.match(structural.safetyReasonEn,/UNASSESSED.*regime/);
assert.equal(structural.isSearchLimitExhausted,false,'Standard fixture must not report an exhausted search');

// Phase-1 modernization (A-1): an exhausted Broms search is a first-class
// blocking state on the aggregate structural result, never a design depth.
// The 4.0 m embedment is a SEARCH FLOOR, not a solved pile sizing.
for(const soil of ['medium_clay','dense_sand_gravel','loose_sand'] as const){
 const capped=calculateBromsPileSizing(10000,2,0.5,soil,250,34,35,18,1.75);
 assert.equal(capped.isSearchLimitExhausted,true,'Extreme lateral shear must exhaust the 4.0m search ceiling');
 assert.equal(capped.embedmentDepthM,4.0,'Capped embedment is the search floor, not a solved depth');
 assert.equal(capped.legacyScreenPassed,false,'An exhausted search can never pass the legacy screen');
 const overloaded=calculateStructuralAndFoundations({...FIXTURE_S1,foundationType:'rammed_steel_pile',basicWindSpeedKmh:400,groundSnowLoadKgM2:0,soilType:soil});
 assert.equal(overloaded.isStructurallySafe,false,'An overloaded lateral case must block structural safety');
 assert.equal(overloaded.certificationStatus,'not_certified','An overloaded lateral case can never be certified');
 assert.ok(overloaded.isSearchLimitExhausted || /FAILED|UNASSESSED|INSUFFICIENT|exceeds|exhaust/i.test(overloaded.safetyReasonEn||''), `Aggregate must surface an explicit blocking reason (soil=${soil}); got: ${overloaded.safetyReasonEn}`);
}
console.log(`PASS Broms containment: ${count} unsupported domain cases cannot assert safety, ${legacyPasses} previous green-screen witnesses retained as diagnostic only; actual structural consumer blocked; exhausted-search propagates as a first-class blocking field.`);
