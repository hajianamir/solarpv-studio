import assert from 'node:assert/strict';
import { designPvArray, type ModuleSpecs, type InverterSpecs, type SiteDeratings } from '../src/engine/pvEngineAdvanced';

const module: ModuleSpecs = { modelName:'T',manufacturer:'T',pmpWatts:550,vocVolts:49.9,vmpVolts:41.6,iscAmps:14,impAmps:13.2,tempCoeffVocPct:-0.28,tempCoeffPmpPct:-0.34,tempCoeffIscPct:0.045,noctC:45 };
const inverter: InverterSpecs = { modelName:'I',manufacturer:'I',pnomAcKw:100,vdcMaxVolts:1500,vmpptMinVolts:600,vmpptMaxVolts:1300,iscMaxAmpsPerMppt:30,imppMaxAmpsPerMppt:30,mpptChannelsCount:2,efficiencyMaxPct:98.5,isThreePhase:true };
const base: SiteDeratings = { ambientTempMinC:-5,ambientTempMaxC:45,soilingLossPct:3,dcCableLossPct:1.5,mismatchAndLidLossPct:2,inverterClippingLossPct:1,systemAvailabilityPct:99,groundAlbedo:0.2,arrayTiltDeg:28 };

const withAmbient = designPvArray(500,5,module,inverter,base,35);
const withCell = designPvArray(500,5,module,inverter,{...base,recordLowCellTempC:-20},35);

// Per-module cold Voc must RISE with a colder reference cell temperature.
const perModAmb = withAmbient.stringVocMaxColdVolts / withAmbient.modulesPerString;
const perModCell = withCell.stringVocMaxColdVolts / withCell.modulesPerString;
assert.ok(perModCell > perModAmb, 'colder cell temp must raise per-module cold Voc');
// The allowed series window must not widen (colder cell -> tighter upper bound).
assert.ok(withCell.maxModulesPerStringAllowed <= withAmbient.maxModulesPerStringAllowed, 'colder cell temp must not raise max modules');
// Default (no new field) uses the ambient-min proxy exactly.
const beta = module.tempCoeffVocPct / 100;
const perModuleVocAmb = module.vocVolts * (1 + beta * (base.ambientTempMinC - 25));
assert.ok(Math.abs(perModAmb - perModuleVocAmb) < 1e-6, 'default uses ambient-min proxy');
// The colder cell path applied the cell temp: per-module Voc reflects -20C reference.
const perModuleVocCell = module.vocVolts * (1 + beta * (-20 - 25));
assert.ok(Math.abs(perModCell - perModuleVocCell) < 1e-6, 'record-low cell temp used directly');

console.log('PASS cold-Voc cell temp: default ambient proxy unchanged (per-module ' + perModAmb.toFixed(2) + 'V), record-low cell temp raises per-module Voc to ' + perModCell.toFixed(2) + 'V and tightens maxModules ' + withAmbient.maxModulesPerStringAllowed + '->' + withCell.maxModulesPerStringAllowed + '.');
