import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { historicalSource } from './historical-source';
import { simulate24hEnergyBalance, Simulation24hInputError, type SimulationBatteryConstraints } from '../src/engine/simulation24hEngine';
import { sizeBatteryBank } from '../src/engine/batteryEngine';

// Compare whole valid-domain results to the exact audited source, not a copied
// expected model. This is compatibility evidence, not an independent oracle.
const temporary = mkdtempSync(join(tmpdir(), 'battery-contract-baseline-'));
const baselinePath = join(temporary, 'simulation24hEngine.mts');
writeFileSync(baselinePath, historicalSource('0d39bd2e2a75cf67253c27fcb9eaa68c41b652e1:src/engine/simulation24hEngine.ts'));
const audited = await import(pathToFileURL(baselinePath).href) as typeof import('../src/engine/simulation24hEngine');
rmSync(temporary, { recursive: true, force: true });

type Args = Parameters<typeof simulate24hEnergyBalance>;
const base: Args = [10, 5, 20, 30, 80, 100, 50, 12, .78];
function withConstraints(constraints: SimulationBatteryConstraints): Args {
  const args: Args = [...base];
  args[9] = constraints;
  return args;
}
function invalid(args: Args) {
  assert.throws(() => simulate24hEnergyBalance(...args), (error: unknown) =>
    error instanceof Simulation24hInputError && error.code === 'SIMULATION_24H_INVALID_INPUT');
}
for (const index of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
  for (const value of [NaN, Infinity, -Infinity, -1, '1', null]) {
    const args = [...base] as Args;
    (args as unknown[])[index] = value;
    invalid(args);
  }
}
for (const [index, value] of [[4, 101], [6, 100.00001], [7, 24.001], [8, 1.001]] as const) {
  const args = [...base] as Args; args[index] = value; invalid(args);
}
for (const constraints of [null, [], 'constraints']) {
  const args = [...base] as Args;
  (args as unknown[])[9] = constraints;
  invalid(args);
}
invalid([0, 0, 0, 100, 200, 100, 50]);
invalid([0, 0, 0, 0, 10, 100, 150]);
invalid([Number.MAX_VALUE, 2, 0, 0, 0, 0]);
invalid([0, 0, Number.MAX_VALUE, Number.MAX_VALUE, 0, 0]);
invalid([0, 0, 0, 0, 0, Number.MAX_VALUE]);
for (const field of ['chargeEfficiencyFraction', 'dischargeEfficiencyFraction'] as const) {
  for (const value of [0, -1, 1.01, NaN, Infinity, Number.MIN_VALUE]) {
    invalid(withConstraints({ [field]: value }));
  }
}
for (const field of ['maxChargePowerKw', 'maxDischargePowerKw'] as const) {
  for (const value of [-1, NaN, Infinity]) invalid(withConstraints({ [field]: value }));
}
invalid(withConstraints({ chargePowerLimitConfirmed: true }));
invalid(withConstraints({ dischargePowerLimitConfirmed: true }));
for (const field of ['chargePowerLimitConfirmed', 'dischargePowerLimitConfirmed'] as const) {
  for (const value of ['true', 1, null]) {
    const constraints = { [field]: value } as unknown as SimulationBatteryConstraints;
    invalid(withConstraints(constraints));
  }
}


function verify(args: Args) {
  const result = simulate24hEnergyBalance(...args);
  assert.deepEqual(result, audited.simulate24hEnergyBalance(...args), 'valid dispatch output must remain compatible with the audited snapshot');
  const constraints = args[9];
  const chargeEff = constraints?.chargeEfficiencyFraction ?? .95;
  const dischargeEff = constraints?.dischargeEfficiencyFraction ?? .95;
  let energy = args[5] * (args[6] ?? 50) / 100;
  for (const step of result.hourlySteps) {
    assert.ok(step.batterySocPct >= 0 && step.batterySocPct <= 100);
    for (const value of [step.solarGenKwh, step.loadDemandKwh, step.batteryChargeKwh, step.batteryDischargeKwh, step.deficitKwh, step.surplusKwh]) assert.ok(Number.isFinite(value) && value >= 0);
    assert.ok(Math.abs(step.solarGenKwh + step.batteryDischargeKwh + step.deficitKwh - step.loadDemandKwh - step.batteryChargeKwh - step.surplusKwh) < 1e-8);
    const previous = energy;
    energy += step.batteryChargeKwh * chargeEff - step.batteryDischargeKwh / dischargeEff;
    assert.ok(energy >= -1e-8 && energy <= args[5] + 1e-8);
    // Initial SOC below reserve is allowed, but discharge cannot deplete it further.
    assert.ok(energy >= Math.min(previous, args[5] - args[4]) - 1e-8);
    assert.ok(step.batteryChargeKwh <= result.effectiveMaxChargePowerKw + 1e-9);
    assert.ok(step.batteryDischargeKwh <= result.effectiveMaxDischargePowerKw + 1e-9);
  }
  assert.ok(Math.abs(result.totalConsumption24hKwh - args[2] - args[3]) < 1e-8);
  assert.equal(result.energyNotServedKwh, result.hourlySteps.reduce((sum, step) => sum + step.deficitKwh, 0));
  return result;
}
for (const usable of [0, 80, 100]) for (const soc of [0, 20, 50, 100]) for (const daylight of [0, 12, 24]) {
  verify([10, 5, 20, 30, usable, 100, soc, daylight, .78]);
}
verify([0, 0, 20, 30, 0, 0, 0, 0, 1]);
const reserve = verify([0, 0, 0, 100, 80, 100, 20, 0, 1]);
assert.equal(reserve.energyNotServedKwh, 100);
assert.equal(reserve.finalBatterySocPct, 20);
const empty = verify([0, 0, 0, 100, 80, 100, 0, 0, 1]);
assert.equal(empty.energyNotServedKwh, 100);
const exhausted = verify([0, 0, 0, 100, 80, 100, 100, 0, 1, { dischargeEfficiencyFraction: .8 }]);
assert.ok(Math.abs(exhausted.energyNotServedKwh - 36) < 1e-9, '80 stored kWh delivers 64 AC kWh; 36 unserved');
invalid(withConstraints({ maxChargePowerKw: 0 }));
invalid(withConstraints({ maxDischargePowerKw: 0 }));
invalid([10, 5, 20, 30, 80, 100, 50, 12, 0]);
verify([0, 0, 20, 30, 0, 0, 0, 0, 1, { maxDischargePowerKw: 0 }]);

const noSun = verify([10, 0, 20, 30, 0, 0, 50, 12, undefined]);
assert.equal(noSun.totalGeneration24hKwh, 0);
assert.equal(noSun.isGenerationDeratingAssessed, false);
assert.equal(noSun.isSelfSufficient, false);

// App uses nominal-DoD stored usable energy, not the deliverable AC usable field.
const app = readFileSync('src/App.tsx', 'utf8');
assert.match(app, /city\.peakSunHours === 0 \? undefined : arrayDesign\.effectiveDeratingFactor/);
assert.match(app, /simulate24hEnergyBalance\([\s\S]*?batterySizing\.nominalDoDUsableCapacityKwh,\s*batterySizing\.grossCapacityKwh,/);
let callerCases = 0;
for (const chemistry of ['lifepo4', 'gel_deep_cycle', 'agm_flooded', 'ternary_ncm']) {
  for (const demand of [0, .01, 5, 100]) for (const temp of [-20, 20, 45]) {
    const sizing = sizeBatteryBank(demand, 1, chemistry, 48, 5000, 3000, temp, 100);
    assert.ok(sizing.nominalDoDUsableCapacityKwh >= 0 && sizing.nominalDoDUsableCapacityKwh <= sizing.grossCapacityKwh);
    verify([10, 5, demand / 2, demand / 2, sizing.nominalDoDUsableCapacityKwh, sizing.grossCapacityKwh, 50, 12, .78, {
      chargeEfficiencyFraction: sizing.chargeEfficiencyFraction, dischargeEfficiencyFraction: sizing.dischargeEfficiencyFraction,
      maxDischargePowerKw: Math.min(3, sizing.totalCapacityAh * sizing.chemistry.maxContinuousCRate * sizing.systemVoltageVdc * .93 / 1000),
      dischargePowerLimitConfirmed: false,
    }]);
    callerCases++;
  }
}
console.log(`PASS battery input contract: invalid domain rejected, SOC/reserve/AC energy conservation, efficiency/explicit-zero rejection/no-battery; ${callerCases} actual battery-sizing-to-App-argument cases. Not storage adequacy or equipment validation.`);
