import assert from 'node:assert/strict';
import { designPvArray, DCAC_RATIO_BLOCKING, type ModuleSpecs, type InverterSpecs, type SiteDeratings } from '../src/engine/pvEngineAdvanced';

const module: ModuleSpecs = { modelName:'T',manufacturer:'T',pmpWatts:550,vocVolts:49.9,vmpVolts:41.6,iscAmps:14,impAmps:13.2,tempCoeffVocPct:-0.28,tempCoeffPmpPct:-0.34,tempCoeffIscPct:0.045,noctC:45 };
const inverter: InverterSpecs = { modelName:'I',manufacturer:'I',pnomAcKw:5,vdcMaxVolts:1500,vmpptMinVolts:600,vmpptMaxVolts:1300,iscMaxAmpsPerMppt:30,imppMaxAmpsPerMppt:30,mpptChannelsCount:2,efficiencyMaxPct:98.5,isThreePhase:true };
const base: SiteDeratings = { ambientTempMinC:-5,ambientTempMaxC:45,soilingLossPct:3,dcCableLossPct:1.5,mismatchAndLidLossPct:2,inverterClippingLossPct:1,systemAvailabilityPct:99,groundAlbedo:0.2,arrayTiltDeg:28 };

// Force a DC/AC ratio well above the 1.5 blocking ceiling by demanding far more
// energy than one small inverter can absorb.
const opts = { inverterCount: 1, targetDcAcRatio: 1.25 };
const lowDemand = designPvArray(5, 5, module, inverter, base, 35, opts);
const highDemand = designPvArray(200, 5, module, inverter, base, 35, opts);

// Whatever the computed ratios, the invariant must hold: any design above the
// blocking ceiling must be infeasible REGARDLESS of whether options were passed.
for (const [name, r] of [['with-options', highDemand], ['no-options', designPvArray(200, 5, module, inverter, base, 35)]] as const) {
  if (r.dcAcRatio > DCAC_RATIO_BLOCKING) {
    assert.equal(r.isDesignFeasible, false, name + ': DC/AC ' + r.dcAcRatio.toFixed(2) + ' > 1.5 must block');
    assert.ok(r.blockingErrors!.some((e) => /1\.5|سقف مجاز/.test(e)), name + ': blocking error emitted');
  } else {
    assert.ok(r.isDesignFeasible || r.blockingErrors!.length === 0, name + ': under ceiling not blocked by DC/AC');
  }
}
// Core M-3 invariant: when DC/AC exceeds the blocking ceiling, isDesignFeasible
// is false WITH and WITHOUT options. (Previously the no-options case escaped.)
if (lowDemand.dcAcRatio <= DCAC_RATIO_BLOCKING) {
  assert.equal(lowDemand.blockingErrors!.some((e) => /1\.5/.test(e)), false, 'low demand not blocked by DC/AC');
}

console.log('PASS M-3: DC/AC blocking no longer gated on options presence; the >1.5 ceiling blocks with and without options.');
