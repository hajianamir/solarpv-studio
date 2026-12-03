import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exceedsMpptOperatingLimit,exceedsLegacyMpptShortCircuitLimit} from '../src/engine/core/mpptCurrentComparison';
import {evaluateMpptCompatibility,resolveElectricalSystemSizing} from '../src/engine/core/electricalSizingContract';
import {designPvArray,DCAC_RATIO_TARGET,DCAC_RATIO_ADVISORY,DCAC_RATIO_BLOCKING} from '../src/engine/pvEngineAdvanced';
const fixture=JSON.parse(readFileSync('scripts/fixtures/physics/mppt-current-boundaries-decimal.json','utf8'));
const functions={exceedsMpptOperatingLimit,exceedsLegacyMpptShortCircuitLimit};
for(const c of fixture.cases)assert.equal(functions[c.owner as keyof typeof functions](...c.inputs as [number,number,number]),c.expected);
for(const fn of Object.values(functions))for(const inputs of [[-1,10,20],[1.5,10,20],[1,NaN,20],[1,-1,20],[1,10,Infinity],[1,10,0]])assert.throws(()=>fn(...inputs as [number,number,number]),RangeError);
const above=fixture.cases.find((c:{inputs:number[];expected:boolean})=>c.inputs[0]===1&&c.inputs[1]>20&&c.inputs[1]<20.0001).inputs[1];
const base=JSON.parse(readFileSync('scripts/fixtures/physics/mppt-hot-owner-independent.json','utf8')).inputs[0];
for(const kind of ['operating','short_circuit'] as const) {
 const input={...base,moduleImp:kind==='operating'?above:10,moduleIsc:kind==='short_circuit'?above:25,inverterImppMaxPerMppt:kind==='operating'?20:100,inverterIscMaxPerMppt:kind==='short_circuit'?25:100};
 const result=evaluateMpptCompatibility(input);
 assert.equal(result.isCurrentFeasible,false);assert.equal(result.isCompliant,false);
 assert.ok(result.blockingErrors.some(e=>e.includes('unrounded per-channel')));
 assert.equal(kind==='operating'?result.operatingCurrentAmps:result.shortCircuitCurrentAmps,kind==='operating'?20:25,'Rounded presentation reproduces the exact old false-pass witness');
 assert.ok(Number(((kind==='operating'?input.moduleImp:input.moduleIsc*1.25)).toFixed(2)) <= (kind==='operating'?input.inverterImppMaxPerMppt:input.inverterIscMaxPerMppt));
 const module={manufacturer:'SYNTHETIC',modelName:'Adjacent-float current fixture',pmpWatts:kind==='operating'?800:400,vocVolts:50,vmpVolts:40,iscAmps:input.moduleIsc,impAmps:input.moduleImp,tempCoeffVocPct:-.2,tempCoeffPmpPct:-.3,tempCoeffVmpPct:-.3,noctC:42,lengthM:2,widthM:1};
 const inverter={manufacturer:'SYNTHETIC',modelName:'No manufacturer applicability asserted',pnomAcKw:5,vdcMaxVolts:100,vmpptMinVolts:1,vmpptMaxVolts:90,iscMaxAmpsPerMppt:input.inverterIscMaxPerMppt,imppMaxAmpsPerMppt:input.inverterImppMaxPerMppt,mpptChannelsCount:1,isThreePhase:false,efficiencyMaxPct:98};
 const deratings={ambientTempMinC:0,ambientTempMaxC:40,soilingLossPct:2,dcCableLossPct:1,mismatchAndLidLossPct:1,inverterClippingLossPct:0,systemAvailabilityPct:100,groundAlbedo:.2,arrayTiltDeg:30};
 const array=designPvArray(1,5,module,inverter,deratings,35,{inverterCount:1,stringsPerMpptAllocation:[1]});
 assert.equal(array.stringsPerMppt,1);assert.equal(array.isMpptCurrentCompliant,false);
 assert.equal(array.electricalReadiness.status,'unassessed','Precise arithmetic must not manufacture rating evidence');
 const central=resolveElectricalSystemSizing({targetCapacityKw:1,requiredDailyEnergyKwh:1,module,inverter,deratings,latitudeDeg:35,peakSunHours:5,ambientTempMinC:0,ambientTempMaxC:40,customInverterCount:1});
 assert.equal(central.arrayDesign.isMpptCurrentCompliant,false,'Central sizing facade must use the same raw-current boundary');
 const equalModule={...module,impAmps:kind==='operating'?20:module.impAmps,iscAmps:kind==='short_circuit'?20:module.iscAmps};
 const equal=designPvArray(1,5,equalModule,inverter,deratings,35,{inverterCount:1,stringsPerMpptAllocation:[1]});
 assert.equal(equal.isMpptCurrentCompliant,true,'Exactly equal raw current remains numerically within its declared limit');
}
// Phase-2 modernization (B-1 / audit finding F-03): the DC/AC (ILR) advisory
// tiers are single-sourced named constants. The warning trigger, its message
// text and the blocking feasibility gate must all derive from them, so the
// former 1.4-trigger / 1.35-message / 1.5-block mismatch cannot recur.
assert.equal(DCAC_RATIO_TARGET, 1.25);
assert.equal(DCAC_RATIO_ADVISORY, 1.35);
assert.equal(DCAC_RATIO_BLOCKING, 1.5);
assert.ok(DCAC_RATIO_TARGET < DCAC_RATIO_ADVISORY && DCAC_RATIO_ADVISORY < DCAC_RATIO_BLOCKING,
  'Target < advisory < blocking tiers must be strictly ordered');
// A fleet design above the blocking tier must be refused and must surface both
// the advisory warning and the blocking error (message now names the advisory tier).
const tierModule={manufacturer:'SYNTHETIC',modelName:'DC/AC tier fixture',pmpWatts:800,vocVolts:50,vmpVolts:40,iscAmps:20,impAmps:20,tempCoeffVocPct:-.2,tempCoeffPmpPct:-.3,tempCoeffVmpPct:-.3,noctC:42,lengthM:2,widthM:1};
const tierInverter={manufacturer:'SYNTHETIC',modelName:'Single-unit tier fixture',pnomAcKw:5,vdcMaxVolts:100,vmpptMinVolts:1,vmpptMaxVolts:90,iscMaxAmpsPerMppt:100,imppMaxAmpsPerMppt:100,mpptChannelsCount:1,isThreePhase:false,efficiencyMaxPct:98};
const tierDeratings={ambientTempMinC:0,ambientTempMaxC:40,soilingLossPct:2,dcCableLossPct:1,mismatchAndLidLossPct:1,inverterClippingLossPct:0,systemAvailabilityPct:100,groundAlbedo:.2,arrayTiltDeg:30};
const oversized = designPvArray(200, 5, tierModule, tierInverter, tierDeratings, 35, {inverterCount: 1});
assert.ok(oversized.dcAcRatio > DCAC_RATIO_BLOCKING, 'Fixture must exceed the blocking DC/AC tier');
assert.equal(oversized.isDesignFeasible, false, 'Over-blocking-tier fleet design is infeasible');
assert.ok((oversized.blockingErrors ?? []).some(e => e.includes(DCAC_RATIO_BLOCKING.toFixed(2))),
  'Blocking error must cite the named blocking tier');
assert.ok(oversized.warnings.some(e => e.includes(DCAC_RATIO_ADVISORY.toFixed(2))),
  'Warning must cite the named advisory tier (message/threshold now agree)');
console.log(`PASS MPPT raw thresholds: ${fixture.cases.length} independent exact Decimal comparisons, adjacent-float direct/array/central-facade false-pass witnesses, exact-limit acceptance, invalid inputs, and DC/AC tier constants (target ${DCAC_RATIO_TARGET}/advisory ${DCAC_RATIO_ADVISORY}/blocking ${DCAC_RATIO_BLOCKING}) with matching message+gate; rating evidence remains separately unassessed.`);
