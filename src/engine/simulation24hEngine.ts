import { validateSimulation24hInput } from '../contracts/simulation24hInput';
export { Simulation24hInputError } from '../contracts/simulation24hInput';

// 24-Hour Energy Balance Simulation & Hybrid Diesel Generator Sizing

export interface HourlyEnergyStep {
  hour: number;          // 0 to 23
  timeLabel: string;     // e.g. "12:00"
  solarGenKwh: number;
  loadDemandKwh: number;
  batterySocPct: number;
  batteryChargeKwh: number;
  batteryDischargeKwh: number;
  surplusKwh: number;
  deficitKwh: number;
}

export interface SimulationBatteryConstraints {
  /** Confirmed AC-side charge and discharge PCS limits in kW; both are required for an assessed power study. */
  maxChargePowerKw?: number;
  maxDischargePowerKw?: number;
  /** Explicit provenance flags; a calculated or assumed limit is not an assessed equipment rating. */
  chargePowerLimitConfirmed?: boolean;
  dischargePowerLimitConfirmed?: boolean;
  /** Per-stage battery efficiencies; their product should equal the chemistry round-trip efficiency. */
  chargeEfficiencyFraction?: number;
  dischargeEfficiencyFraction?: number;
}

export interface Simulation24hResult {
  hourlySteps: HourlyEnergyStep[];
  totalGeneration24hKwh: number;
  totalConsumption24hKwh: number;
  totalSurplus24hKwh: number;
  totalDeficit24hKwh: number;
  energyNotServedKwh: number;
  lossOfPowerSupplyProbabilityPct: number;
  minBatterySocPct: number;
  maxBatterySocPct: number;
  initialBatterySocPct: number;
  finalBatterySocPct: number;
  reliesOnInitialCharge: boolean;
  isSelfSufficient: boolean;
  effectiveSystemDeratingFactor: number;
  /** False when the simulation had to use the legacy 0.78 illustrative derate. */
  isGenerationDeratingAssessed: boolean;
  isPowerLimitsAssessed: boolean;
  powerLimitAssessmentNote: string;
  effectiveMaxChargePowerKw: number;
  effectiveMaxDischargePowerKw: number;
}

export interface GeneratorSizingResult {
  recommendedCapacityKva: number;
  recommendedCapacityKw: number;
  estimatedCapexUsd: number;
  fuelConsumptionLitersPerHour: number;
  dailyFuelConsumptionLiters: number;
  minFuelTankSizeLiters: number;
  powerFactor: number;
  startingCurrentCapabilityAmps: number;
  notesFa: string;
  notesEn: string;
}

export function simulate24hEnergyBalance(
  totalPvCapacityKwp: number,
  peakSunHours: number,
  daytimeKwh: number,
  nighttimeKwh: number,
  batteryUsableKwh: number,
  batteryCapacityTotalKwh: number,
  initialBatterySocPct: number = 50.0,
  daylightHoursDesign?: number,
  effectiveSystemDeratingFactor?: number,
  batteryConstraints?: SimulationBatteryConstraints
): Simulation24hResult {
  validateSimulation24hInput({ totalPvCapacityKwp, peakSunHours, daytimeKwh, nighttimeKwh,
    batteryUsableKwh, batteryCapacityTotalKwh, initialBatterySocPct, daylightHoursDesign,
    effectiveSystemDeratingFactor, batteryConstraints });
  const steps: HourlyEnergyStep[] = [];
  const maxBatteryWh = batteryCapacityTotalKwh * 1000.0;
  const hasBattery = maxBatteryWh > 1e-6; // guard zero-capacity BESS
  const minAllowedBatteryWh = (batteryCapacityTotalKwh - batteryUsableKwh) * 1000.0;
  let currentBatteryWh = hasBattery ? (maxBatteryWh * (initialBatterySocPct / 100.0)) : 0;

  // Site Daylight Window around solar noon (12:00)
  // Supports full physical astronomical range [0.0, 24.0] hours (polar night to midnight sun)
  const D = daylightHoursDesign !== undefined
    ? Math.max(0.0, Math.min(24.0, Number(daylightHoursDesign)))
    : 12.0;
  const tSunrise = 12.0 - D / 2.0;
  const tSunset = 12.0 + D / 2.0;

  // Compute astronomical solar generation curve based on site daylight window
  const solarWeights: number[] = new Array(24).fill(0);
  const dayFracs: number[] = new Array(24).fill(0);
  const nightFracs: number[] = new Array(24).fill(0);

  for (let h = 0; h < 24; h++) {
    const hStart = h;
    const hEnd = h + 1;
    const overlapStart = Math.max(hStart, tSunrise);
    const overlapEnd = Math.min(hEnd, tSunset);
    const dayFrac = Math.max(0, overlapEnd - overlapStart);
    dayFracs[h] = dayFrac;
    nightFracs[h] = 1.0 - dayFrac;

    if (dayFrac > 0 && D > 0) {
      const tMid = (overlapStart + overlapEnd) / 2.0;
      const angle = (Math.PI * (tMid - tSunrise)) / D;
      solarWeights[h] = dayFrac * Math.sin(Math.max(0, Math.min(Math.PI, angle)));
    }
  }

  const sumSolarWeights = solarWeights.reduce((a, b) => a + b, 0);
  const isGenerationDeratingAssessed =
    typeof effectiveSystemDeratingFactor === 'number' &&
    Number.isFinite(effectiveSystemDeratingFactor) &&
    effectiveSystemDeratingFactor > 0 && effectiveSystemDeratingFactor <= 1;
  const derateFactor = isGenerationDeratingAssessed ? effectiveSystemDeratingFactor : 0.78;
  const totalDailyGenerationKwh = D > 0 ? totalPvCapacityKwp * peakSunHours * derateFactor : 0;

  // Calculate day and night load hourly distributions with strict conservation:
  // Daytime load weights: midday peak (12:00-14:00) 1.3, standard 0.9
  const dayLoadWeights: number[] = new Array(24).fill(0);
  for (let h = 0; h < 24; h++) {
    if (dayFracs[h] > 0) {
      const middayBoost = (h >= 12 && h <= 14) ? 1.3 : 0.9;
      dayLoadWeights[h] = dayFracs[h] * middayBoost;
    }
  }
  const sumDayLoadWeights = dayLoadWeights.reduce((a, b) => a + b, 0);

  // Nighttime load weights: evening peak (18:00-22:00) 1.4, deep night 0.7
  const nightLoadWeights: number[] = new Array(24).fill(0);
  for (let h = 0; h < 24; h++) {
    if (nightFracs[h] > 0) {
      const eveningBoost = (h >= 18 && h <= 22) ? 1.4 : 0.7;
      nightLoadWeights[h] = nightFracs[h] * eveningBoost;
    }
  }
  const sumNightLoadWeights = nightLoadWeights.reduce((a, b) => a + b, 0);

  let minSoc = 100;
  let maxSoc = 0;

  const chargeEffCandidate = batteryConstraints?.chargeEfficiencyFraction;
  const dischargeEffCandidate = batteryConstraints?.dischargeEfficiencyFraction;
  const chargeEff = typeof chargeEffCandidate === 'number' && Number.isFinite(chargeEffCandidate) && chargeEffCandidate > 0 && chargeEffCandidate <= 1
    ? chargeEffCandidate : 0.95;
  const dischargeEff = typeof dischargeEffCandidate === 'number' && Number.isFinite(dischargeEffCandidate) && dischargeEffCandidate > 0 && dischargeEffCandidate <= 1
    ? dischargeEffCandidate : 0.95;
  const validChargeLimit = typeof batteryConstraints?.maxChargePowerKw === 'number'
    && Number.isFinite(batteryConstraints.maxChargePowerKw) && batteryConstraints.maxChargePowerKw > 0;
  const validDischargeLimit = typeof batteryConstraints?.maxDischargePowerKw === 'number'
    && Number.isFinite(batteryConstraints.maxDischargePowerKw) && batteryConstraints.maxDischargePowerKw > 0;
  const chargePowerLimitConfirmed = validChargeLimit && batteryConstraints?.chargePowerLimitConfirmed === true;
  const dischargePowerLimitConfirmed = validDischargeLimit && batteryConstraints?.dischargePowerLimitConfirmed === true;
  const isPowerLimitsAssessed = chargePowerLimitConfirmed && dischargePowerLimitConfirmed;
  // If ratings are absent, retain the historical 1C behavior only as a labeled diagnostic fallback.
  const effectiveMaxChargePowerKw = validChargeLimit ? batteryConstraints!.maxChargePowerKw! : batteryCapacityTotalKwh;
  const effectiveMaxDischargePowerKw = validDischargeLimit ? batteryConstraints!.maxDischargePowerKw! : batteryCapacityTotalKwh;
  const powerLimitAssessmentNote = isPowerLimitsAssessed
    ? 'Confirmed charge/discharge equipment power limits supplied.'
    : `Power limits NOT ASSESSED: ${!validChargeLimit ? 'PCS charge rating missing; ' : !chargePowerLimitConfirmed ? 'charge limit is not confirmed; ' : ''}${!validDischargeLimit ? 'PCS/discharge rating missing; ' : !dischargePowerLimitConfirmed ? 'discharge limit is not confirmed; ' : ''}${!validChargeLimit || !validDischargeLimit ? '1C fallback is used for missing limits; ' : ''}hourly flows are diagnostic only.`;

  // Pre-calculate full-precision hourly loads and distribute any floating residual
  // BEFORE the simulation loop, guaranteeing conservation without rounding published energy.
  const targetTotalLoad = daytimeKwh + nighttimeKwh;
  const hourlyLoadsKwh: number[] = new Array(24).fill(0);
  for (let h = 0; h < 24; h++) {
    const loadDayKwh = sumDayLoadWeights > 0 ? (dayLoadWeights[h] / sumDayLoadWeights) * daytimeKwh : (daytimeKwh / 24.0);
    const loadNightKwh = sumNightLoadWeights > 0 ? (nightLoadWeights[h] / sumNightLoadWeights) * nighttimeKwh : (nighttimeKwh / 24.0);
    hourlyLoadsKwh[h] = loadDayKwh + loadNightKwh;
  }
  const preSum = hourlyLoadsKwh.reduce((sum, v) => sum + v, 0);
  let preResidual = targetTotalLoad - preSum;

  if (preResidual !== 0) {
    // Sort hours by load descending so the largest load absorbs the residual without turning negative
    const candidateIndices = Array.from({ length: 24 }, (_, i) => i)
      .sort((a, b) => hourlyLoadsKwh[b] - hourlyLoadsKwh[a]);

    for (const h of candidateIndices) {
      if (hourlyLoadsKwh[h] + preResidual >= 0) {
        hourlyLoadsKwh[h] += preResidual;
        preResidual = 0;
        break;
      } else if (hourlyLoadsKwh[h] > 0) {
        const absorb = hourlyLoadsKwh[h];
        preResidual += absorb;
        hourlyLoadsKwh[h] = 0;
      }
    }
  }

  for (let h = 0; h < 24; h++) {
    const solarKwh = sumSolarWeights > 0
      ? (solarWeights[h] / sumSolarWeights) * totalDailyGenerationKwh
      : 0;

    // Load partition: exactly conserves daytimeKwh and nighttimeKwh
    const loadKwh = hourlyLoadsKwh[h];

    const netKwh = solarKwh - loadKwh;
    let chargeKwh = 0;
    let dischargeKwh = 0;
    let surplusKwh = 0;
    let deficitKwh = 0;

    if (netKwh > 0) {
      if (hasBattery) {
        // Solar surplus charges battery up to available capacity and PCS rating
        const spaceInBatWh = Math.max(0, maxBatteryWh - currentBatteryWh);
        const maxAbsorbKwh = (spaceInBatWh / chargeEff) / 1000.0;
        const allowedChargeKwh = Math.min(netKwh, maxAbsorbKwh, effectiveMaxChargePowerKw);
        chargeKwh = Math.max(0, allowedChargeKwh);
        currentBatteryWh += chargeKwh * 1000.0 * chargeEff;
        // Surplus is remainder solar that does NOT enter battery; strictly unpenalized by battery efficiency
        surplusKwh = netKwh - chargeKwh;
      } else {
        chargeKwh = 0;
        surplusKwh = netKwh;
      }
    } else {
      const neededKwh = Math.abs(netKwh);
      if (hasBattery) {
        // Net deficit discharges battery down to minimum allowable reserve
        const availableWh = Math.max(0, currentBatteryWh - minAllowedBatteryWh);
        const maxDeliverableKwh = (availableWh * dischargeEff) / 1000.0;
        const allowedDischargeKwh = Math.min(neededKwh, maxDeliverableKwh, effectiveMaxDischargePowerKw);
        dischargeKwh = Math.max(0, allowedDischargeKwh);
        currentBatteryWh -= (dischargeKwh * 1000.0) / dischargeEff;
        deficitKwh = neededKwh - dischargeKwh;
      } else {
        dischargeKwh = 0;
        deficitKwh = neededKwh;
      }
    }

    const socPct = hasBattery
      ? Math.round((currentBatteryWh / maxBatteryWh) * 100)
      : 100;
    if (hasBattery) {
      if (socPct < minSoc) minSoc = socPct;
      if (socPct > maxSoc) maxSoc = socPct;
    }

    steps.push({
      hour: h,
      timeLabel: `${h.toString().padStart(2, '0')}:00`,
      solarGenKwh: solarKwh,
      loadDemandKwh: loadKwh,
      batterySocPct: socPct,
      batteryChargeKwh: chargeKwh,
      batteryDischargeKwh: dischargeKwh,
      surplusKwh,
      deficitKwh,
    });
  }

  const sumGenKwh = steps.reduce((sum, step) => sum + step.solarGenKwh, 0);
  const sumConsumptionKwh = steps.reduce((sum, step) => sum + step.loadDemandKwh, 0);
  const sumSurplusKwh = steps.reduce((sum, step) => sum + step.surplusKwh, 0);
  const sumDeficitKwh = steps.reduce((sum, step) => sum + step.deficitKwh, 0);
  const lpspPct = sumConsumptionKwh > 0 ? Number(((sumDeficitKwh / sumConsumptionKwh) * 100).toFixed(2)) : 0;
  const initialWh = hasBattery ? maxBatteryWh * (initialBatterySocPct / 100.0) : 0;
  const finalSoc = hasBattery ? Math.round((currentBatteryWh / maxBatteryWh) * 100) : 100;
  // A fixed 0.1 kWh tolerance incorrectly marked small, completely unserved
  // loads as self-sufficient. Deficits are accumulated from non-negative flows;
  // any positive unserved demand must prevent that claim.
  const hasUnservedDemand = sumDeficitKwh > 0;
  const batteryRoundoffWh = Number.EPSILON * Math.max(1, Math.abs(initialWh), Math.abs(currentBatteryWh)) * steps.length * 8;
  const reliesOnInitialCharge = hasBattery && initialWh - currentBatteryWh > batteryRoundoffWh;
  // Do not make a supply-adequacy claim when generation derating or PCS limits used
  // by this simulation are assumptions rather than supplied equipment/design data.
  const isSelfSufficient = !hasUnservedDemand && !reliesOnInitialCharge
    && isGenerationDeratingAssessed && isPowerLimitsAssessed;

  return {
    hourlySteps: steps,
    totalGeneration24hKwh: sumGenKwh,
    totalConsumption24hKwh: sumConsumptionKwh,
    totalSurplus24hKwh: sumSurplusKwh,
    totalDeficit24hKwh: sumDeficitKwh,
    energyNotServedKwh: sumDeficitKwh,
    lossOfPowerSupplyProbabilityPct: lpspPct,
    minBatterySocPct: hasBattery ? minSoc : 100,
    maxBatterySocPct: hasBattery ? maxSoc : 100,
    initialBatterySocPct,
    finalBatterySocPct: finalSoc,
    reliesOnInitialCharge,
    isSelfSufficient,
    effectiveSystemDeratingFactor: derateFactor,
    isGenerationDeratingAssessed,
    isPowerLimitsAssessed,
    powerLimitAssessmentNote,
    effectiveMaxChargePowerKw,
    effectiveMaxDischargePowerKw,
  };
}

export function sizeDieselGenerator(
  continuousLoadWatts: number,
  peakSurgeWatts: number,
  continuousOutageHours: number = 24
): GeneratorSizingResult {
  if (![continuousLoadWatts, peakSurgeWatts, continuousOutageHours].every(value=>Number.isFinite(value)&&value>=0)) throw new RangeError('Generator loads and hours must be finite and non-negative');
  const continuousKw = continuousLoadWatts / 1000.0;
  const peakKw = peakSurgeWatts / 1000.0;

  // Generator sizing rules:
  // 1. Run at max 75-80% load for prime continuous service
  // 2. Motor starting surge capacity: genset can briefly supply ~1.3-1.5x kVA
  const requiredPrimeKw = Math.max(continuousKw * 1.30, peakKw / 1.5);
  const powerFactor = 0.8;
  const recommendedKva = Math.ceil((requiredPrimeKw / powerFactor) / 2.5) * 2.5;
  const recommendedKw = recommendedKva * powerFactor;

  // Fuel consumption estimate: ~0.26 to 0.28 liters per kWh of generated power
  const averageHourlyLoadKw = continuousKw * 0.85;
  const fuelConsumptionLitersPerHour = averageHourlyLoadKw * 0.27;
  const dailyFuelConsumptionLiters = fuelConsumptionLitersPerHour * 24;

  // Minimum fuel tank size based on user outage hours + 20% reserve
  const minFuelTankSizeLiters = Math.ceil(fuelConsumptionLitersPerHour * continuousOutageHours * 1.20);

  const startingCurrentCapabilityAmps = Math.round((recommendedKva * 1000.0) / (Math.sqrt(3) * 400.0) * 1.8);

  const notesFa = `دیزل ژنراتور کمکی با توان نامی ${recommendedKva} kVA (${recommendedKw.toFixed(1)} kW) جهت شارژ اضطراری باتری‌ها و راه‌اندازی بارهای القایی هجومی. مصرف میانگین سوخت حدود ${fuelConsumptionLitersPerHour} لیتر در ساعت.`;
  const notesEn = `Auxiliary diesel backup generator rated at ${recommendedKva} kVA (${recommendedKw.toFixed(1)} kW) for emergency battery charging, substation auxiliary power, and motor inrush handling. Estimated average diesel fuel burn is ~${fuelConsumptionLitersPerHour} L/h.`;

  return {
    recommendedCapacityKva: recommendedKva,
    recommendedCapacityKw: recommendedKw,
    estimatedCapexUsd: Math.round(recommendedKw * 380),
    fuelConsumptionLitersPerHour,
    dailyFuelConsumptionLiters,
    minFuelTankSizeLiters,
    powerFactor,
    startingCurrentCapabilityAmps,
    notesFa,
    notesEn,
  };
}
