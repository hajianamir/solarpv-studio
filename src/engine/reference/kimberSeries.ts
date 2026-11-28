/**
 * Kimber time-series algorithm with bounded pvlib-python 0.13.1 comparisons.
 * Rolling rain uses exact IEEE754-input sums; pandas threshold-edge rounding
 * is not reproduced. See docs/adr/ADR-036-kimber-exact-rain-window.md.
 * Reference: pvlib/soiling.py@v0.13.1, kimber; Kimber et al. (2006),
 * DOI 10.1109/WCPEC.2006.279690. Software equivalence is NOT field validation.
 * Rain/grace windows: (t-window,t]; strict rain > threshold; first sample is
 * initial loss. Positive grace only; regular complete rainfall, <=24 h steps.
 * This API never generates weather and is NOT automatically wired to waterfall.
 */
import { checkKimberInput, type KimberRequest } from '../../referenceModels/kimberInput';
export type { KimberRequest, KimberParameters } from '../../referenceModels/kimberInput';
/** Exact units of2^-1074mm for an already validated finite nonnegative input.
 * Scratch storage is request-owned, reused, and fully overwritten on each call.
 * Exported for exact independent evidence, not a new validated public input API.
 */
export function calculateKimberRainUnits(value: number, bits: DataView): bigint {
  bits.setFloat64(0, value);
  const word = bits.getBigUint64(0);
  const exponent = Number((word >> 52n) & 0x7ffn);
  const fraction = word & ((1n << 52n) - 1n);
  return exponent === 0 ? fraction : ((1n << 52n) | fraction) << BigInt(exponent - 1);
}

export function calculateKimberSeries(input: KimberRequest) {
  const checked = checkKimberInput(input);
  const metadata = {
    modelId: 'soiling_kimber_pvlib_0131', modelVersion: '2.0.0',
    algorithmPolicy: 'exact-binary64-rain-window-v1',
    replayPolicy: 'recompute-raw-inputs-with-current-policy; not historical-output replay',
    referenceSoftware: 'pvlib-python 0.13.1', validationStatus: 'not_field_validated',
    units: { loss: 'fraction', rainfall: 'mm/interval', energy: 'Wh' },
    limitations: 'Site parameters required; positive grace; regular intervals; no missing-rain inference; no annual claim without a full-year energy series; strict threshold uses exact binary64 input sums, not decimal or guaranteed pandas rounding; restored raw inputs recompute under current policy',
  };
  if (!checked.ok) return { ...metadata, status: 'missing_or_unsupported' as const, quality: 'missing', reason: checked.reason, period: null, appliedParameters: null, parameterQuality: 'missing', timezone: input?.timezone ?? null, samples: null, energyWeightedLossFraction: null };
  const p = input.parameters;
  const samples: { timestamp: string; lossFraction: number }[] = [];
  let rawLoss = p.initialLossFraction;
  let lastRainTime: number | null = null;
  let first = true;
  let weightedLoss = 0;
  let totalEnergy = 0;
  const washes = new Set(input.manualWashTimestamps);
  let left = 0, accumulatedRain = 0n;
  // Exact bookkeeping in units of the smallest binary64 value (2^-1074 mm).
  // Validation guarantees finite nonnegative numbers. No epsilon or rounding:
  // dry windows are exactly zero and even subnormal positive rain is preserved.
  // Strict comparison is of represented IEEE754 inputs, not decimal strings;
  // boundary classifications can differ from pandas' floating rolling sum.
  const bits = new DataView(new ArrayBuffer(8));

  const threshold = calculateKimberRainUnits(p.cleaningThresholdMm, bits);
  for (const [index, step] of input.steps.entries()) {
    const now = checked.timeHours[index];
    accumulatedRain += calculateKimberRainUnits(step.rainfallMm!, bits);
    while (checked.timeHours[left] <= now - p.rainAccumulationHours) {
      accumulatedRain -= calculateKimberRainUnits(input.steps[left].rainfallMm!, bits);
      left++;
    }
    if (!first) rawLoss += p.lossRatePerDay * checked.stepDays;
    first = false;
    if (accumulatedRain > threshold) lastRainTime = now;
    const inGrace = lastRainTime !== null && now - lastRainTime < p.gracePeriodDays * 24;
    if (inGrace || washes.has(step.timestamp)) rawLoss = 0;
    const lossFraction = Math.min(rawLoss, p.maxLossFraction);
    samples.push({ timestamp: step.timestamp, lossFraction });
    if (checked.energyComplete) {
      weightedLoss += lossFraction * step.unsoiledEnergyWh!;
      totalEnergy += step.unsoiledEnergyWh!;
    }
  }
  return {
    ...metadata, status: 'computed' as const, quality: input.weatherQuality,
    parameterQuality: input.parameterQuality, timezone: input.timezone,
    period: { start: input.steps[0].timestamp, end: input.steps.at(-1)!.timestamp },
    appliedParameters: { ...p }, samples,
    energyWeightedLossFraction: checked.energyComplete && totalEnergy > 0 ? weightedLoss / totalEnergy : null,
    energyQuality: checked.energyComplete && totalEnergy > 0 ? 'provided_complete' : 'missing_or_zero_weight',
  };
}
