import type { SimulationBatteryConstraints } from '../engine/simulation24hEngine';

/** Invalid public inputs are rejected before dispatch; never repaired by SOC clipping. */
export class Simulation24hInputError extends RangeError {
  readonly code = 'SIMULATION_24H_INVALID_INPUT';
  constructor(readonly field: string, reason: string) {
    super(`${field}: ${reason}`);
    this.name = 'Simulation24hInputError';
  }
}

function requireRange(field: string, value: number, minimum: number, maximum = Number.MAX_VALUE): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) {
    throw new Simulation24hInputError(field, `expected a finite number in [${minimum}, ${maximum}]`);
  }
}

export interface Simulation24hInput {
  totalPvCapacityKwp: number;
  peakSunHours: number;
  daytimeKwh: number;
  nighttimeKwh: number;
  batteryUsableKwh: number;
  batteryCapacityTotalKwh: number;
  initialBatterySocPct: number;
  daylightHoursDesign?: number;
  effectiveSystemDeratingFactor?: number;
  batteryConstraints?: SimulationBatteryConstraints;
}

/** Compatibility policy: omitted values retain explicitly diagnostic defaults.
 * Supplied invalid values must not silently select those defaults. The current
 * dispatch adapter requires positive derate and positive PCS ratings with a
 * battery. Explicit zero is rejected until a separately verified zero-dispatch
 * contract is adopted; zero-capacity/no-battery simulations remain supported.
 * Initial energy below reserve is allowed, but cannot be discharged further.
 */
export function validateSimulation24hInput(input: Simulation24hInput): void {
  const { totalPvCapacityKwp, peakSunHours, daytimeKwh, nighttimeKwh, batteryUsableKwh,
    batteryCapacityTotalKwh, initialBatterySocPct, daylightHoursDesign,
    effectiveSystemDeratingFactor, batteryConstraints } = input;
  if (batteryConstraints !== undefined && (batteryConstraints === null || typeof batteryConstraints !== 'object' || Array.isArray(batteryConstraints))) {
    throw new Simulation24hInputError('batteryConstraints', 'expected a constraints object');
  }
  // Capacity/usable are stored-energy quantities; hourly charge/discharge are
  // AC-side quantities, converted using their respective stage efficiencies.
  for (const [field, value] of Object.entries({ totalPvCapacityKwp, peakSunHours, daytimeKwh,
    nighttimeKwh, batteryUsableKwh, batteryCapacityTotalKwh })) requireRange(field, value, 0);
  requireRange('batteryUsableKwh', batteryUsableKwh, 0, batteryCapacityTotalKwh);
  requireRange('initialBatterySocPct', initialBatterySocPct, 0, 100);
  if (daylightHoursDesign !== undefined) requireRange('daylightHoursDesign', daylightHoursDesign, 0, 24);
  if (effectiveSystemDeratingFactor !== undefined) requireRange('effectiveSystemDeratingFactor', effectiveSystemDeratingFactor, Number.MIN_VALUE, 1);
  for (const field of ['chargeEfficiencyFraction', 'dischargeEfficiencyFraction'] as const) {
    const value = batteryConstraints?.[field];
    if (value !== undefined) {
      requireRange(field, value, Number.MIN_VALUE, 1);
      if (!Number.isFinite(1 / value)) throw new Simulation24hInputError(field, 'reciprocal must be finite');
    }
  }
  for (const field of ['maxChargePowerKw', 'maxDischargePowerKw'] as const) {
    const value = batteryConstraints?.[field];
    if (value !== undefined) {
      requireRange(field, value, 0);
      if (value === 0 && batteryCapacityTotalKwh > 0) throw new Simulation24hInputError(field, 'zero PCS limit with a nonzero battery is not supported by the legacy dispatch adapter');
    }
  }
  for (const field of ['chargePowerLimitConfirmed', 'dischargePowerLimitConfirmed'] as const) {
    if (batteryConstraints?.[field] !== undefined && typeof batteryConstraints[field] !== 'boolean') {
      throw new Simulation24hInputError(field, 'expected a boolean');
    }
    const limit = field === 'chargePowerLimitConfirmed' ? 'maxChargePowerKw' : 'maxDischargePowerKw';
    if (batteryConstraints?.[field] === true && batteryConstraints[limit] === undefined) {
      throw new Simulation24hInputError(limit, 'a confirmed rating requires an explicit value');
    }
  }
  // Reject finite-but-overflowing energy inputs before they reach hourly dispatch.
  for (const [field, value] of Object.entries({
    batteryWh: batteryCapacityTotalKwh * 1000,
    dailyGenerationKwh: totalPvCapacityKwp * peakSunHours,
    dailyLoadKwh: daytimeKwh + nighttimeKwh,
  })) if (!Number.isFinite(value)) throw new Simulation24hInputError(field, 'derived energy exceeds numeric range');

}
