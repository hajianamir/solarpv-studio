import { qualifyReactiveRating } from '../contracts/reactiveRating';

// Utility Powerplant Harmonics & Upstream Grid Screening Engine
// Simplified screening relations only; not a standards-conformity or interconnection study.

export interface HarmonicOrder {
  order: number;
  freqHz: number;
  currentPct: number;      // % of fundamental current
  currentAmps: number;
  voltagePct: number;      // % voltage distortion at PCC
  ieeeLimitPct: number;    // Approximate internal reference threshold; edition/jurisdiction must be verified
  withinReferenceLimit: boolean; // Screening comparison only, not a compliance result
}

export interface HarmonicsAnalysisResult {
  fundamentalFreqHz: number;
  ratedCurrentAmps: number;
  maxDemandCurrentAmps: number;
  iscToIlRatio: number;
  tddCurrentPct: number;
  tddCurrentLimitPct: number;
  thdCurrentPct: number;
  thdCurrentLimitPct: number;
  thdVoltagePct: number;
  thdVoltageLimitPct: number;
  /** No compliance determination is available from the simplified inputs/model. */
  isThdCompliant: null;
  isTddCompliant: null;
  thdScreenPassed: boolean;
  tddScreenPassed: boolean;
  individualHarmonics: HarmonicOrder[];
  recommendedFilterType: 'none' | 'lcl_trap' | 'active_harmonic_filter';
  recommendedAhfCurrentAmps: number;
}

export interface UpstreamGridConditionsInput {
  plantCapacityMw: number; // Active P in MW, NOT apparent nameplate S in MVA.
  gridVoltageKv: number;          // e.g. 20, 33, 63 kV
  gridShortCircuitMva: number;    // e.g. 300 MVA
  gridXrRatio: number;            // e.g. 8.0
  inverterPowerFactor: number;    // e.g. 0.98 or 1.0 (cos phi)
  isPowerFactorLagging: boolean;  // inductive vs capacitive
}

export type LvrtEvaluationStatus = 'compliant' | 'non_compliant' | 'screening_only' | 'not_evaluated';

export interface LvrtComplianceInfo {
  zeroVoltageRideThroughMs: number;
  recoveryTimeSec: number;
  status: LvrtEvaluationStatus;
  statusFa: string;
  statusEn: string;
  complianceBasis: string;
}

export interface UpstreamGridAnalysisResult {
  shortCircuitRatioScr: number;
  gridStrengthCategory: 'strong' | 'moderate' | 'weak';
  gridStrengthDescriptionFa: string;
  gridStrengthDescriptionEn: string;
  theveninImpedanceZgOhm: number;
  theveninResistanceRgOhm: number;
  theveninReactanceXgOhm: number;
  upstreamShortCircuitCurrentKa: number;
  pccVoltageRisePct: number;
  pccVoltageRiseCompliant: null;
  pccVoltageRiseScreenPassed: boolean;
  maxAllowablePlantCapacityMw: number;
  /** Qualified capability is unavailable; the legacy range below is diagnostic. */
  reactiveRatingAssessment: ReturnType<typeof qualifyReactiveRating>;
  reactivePowerRangeMvar: {
    maxAbsorbingInductiveMvar: number;
    maxInjectingCapacitiveMvar: number;
  };
  flickerShortTermPst: number;
  flickerLongTermPlt: number;
  isFlickerCompliant: null;
  flickerScreenPassed: boolean;
  lvrtCompliance: LvrtComplianceInfo;
}

export function analyzePowerplantHarmonics(
  plantCapacityMw: number,
  gridVoltageKv: number,
  shortCircuitRatio: number,
  operatingPowerMw?: number,
  maxDemandCurrentAmps?: number
): HarmonicsAnalysisResult {
  // Fundamental rated current at grid voltage
  const ratedCurrentAmps = (plantCapacityMw * 1000) / (Math.sqrt(3) * gridVoltageKv);
  // Maximum demand load current (fundamental frequency), defaults to plant rated current
  const demandCurrentAmps = maxDemandCurrentAmps && maxDemandCurrentAmps > 0
    ? maxDemandCurrentAmps
    : ratedCurrentAmps;

  // Operating current at actual generation level (e.g. partial load or shutdown)
  // Fix M18: 0 MW operating power must NOT fall back to plantCapacityMw
  const actualPowerMw = operatingPowerMw !== undefined ? Math.max(0, operatingPowerMw) : plantCapacityMw;
  const fundamentalOperatingCurrentAmps = (actualPowerMw * 1000) / (Math.sqrt(3) * gridVoltageKv);

  // Isc / IL ratio proxy for internal screening; site and adopted-standard inputs are not verified:
  // SCR = S_sc / P_plant => I_sc / I_L = SCR * (ratedCurrentAmps / demandCurrentAmps)
  const iscToIlRatio = Number((shortCircuitRatio * (ratedCurrentAmps / demandCurrentAmps)).toFixed(1));

  // Standard multi-level modern central/string inverter harmonic spectrum (typical PWM with LCL filter)
  const baseHarmonics = [
    { order: 3, pct: 0.45 },
    { order: 5, pct: 2.10 },
    { order: 7, pct: 1.45 },
    { order: 9, pct: 0.30 },
    { order: 11, pct: 1.15 },
    { order: 13, pct: 0.85 },
    { order: 15, pct: 0.20 },
    { order: 17, pct: 0.55 },
    { order: 19, pct: 0.40 },
    { order: 23, pct: 0.32 },
    { order: 25, pct: 0.25 },
  ];

  // Illustrative internal current-threshold table keyed to Isc/IL; not an IEEE 519 compliance implementation.
  let tddLimit = 5.0;
  let individualLimit = 4.0;
  if (iscToIlRatio >= 1000) {
    tddLimit = 20.0;
    individualLimit = 15.0;
  } else if (iscToIlRatio >= 100) {
    tddLimit = 15.0;
    individualLimit = 12.0;
  } else if (iscToIlRatio >= 50) {
    tddLimit = 12.0;
    individualLimit = 10.0;
  } else if (iscToIlRatio >= 20) {
    tddLimit = 8.0;
    individualLimit = 7.0;
  } else {
    tddLimit = 5.0;
    individualLimit = 4.0;
  }

  let sumCurrentSq = 0;
  let sumVoltageSq = 0;

  const individualHarmonics: HarmonicOrder[] = baseHarmonics.map((h) => {
    // Current harmonic relative to operating fundamental current
    const currentAmps = (h.pct / 100.0) * fundamentalOperatingCurrentAmps;
    sumCurrentSq += Math.pow(currentAmps, 2);

    // Approximate harmonic voltage distortion at PCC.
    // IEEE 519: Vh% = h * (Ih/I1) / SCR * 100, where Ih/I1 = h.pct/100 and
    // SCR = S_sc / P (short-circuit ratio). Since h.pct already carries the
    // percent scale, Vh% = h.order * h.pct / SCR.
    //
    // FIX H-1 (non-conservative): the previous divisor Math.max(10, SCR * 1.8)
    // inflated the denominator by 1.8x and clamped any SCR below 5.56 to 10, so
    // the V-THD screen passed too easily on weak grids. Divide by the SCR
    // directly (guarded against a zero/negative SCR).
    const voltPct = fundamentalOperatingCurrentAmps > 0 && shortCircuitRatio > 0
      ? (h.pct * h.order) / shortCircuitRatio
      : 0;
    sumVoltageSq += Math.pow(voltPct, 2);

    // Illustrative internal reference thresholds; not a standards-limit implementation:
    const limit =
      h.order < 11 ? individualLimit
      : h.order < 17 ? individualLimit * 0.50
      : h.order < 23 ? individualLimit * 0.375
      : h.order < 35 ? individualLimit * 0.15
      : individualLimit * 0.075;

    // Harmonic demand distortion relative to IL:
    const harmonicDemandPct = (currentAmps / demandCurrentAmps) * 100.0;

    return {
      order: h.order,
      freqHz: h.order * 50,
      currentPct: h.pct,
      currentAmps: Number(currentAmps.toFixed(2)),
      voltagePct: Number(voltPct.toFixed(3)),
      ieeeLimitPct: Number(limit.toFixed(2)),
      withinReferenceLimit: harmonicDemandPct <= limit,
    };
  });

  const totalHarmonicCurrentRms = Math.sqrt(sumCurrentSq);
  // THD_I = (I_harmonic_rms / I_fundamental) * 100%
  const thdCurrentPct = Number(
    ((totalHarmonicCurrentRms / Math.max(0.1, fundamentalOperatingCurrentAmps)) * 100.0).toFixed(2)
  );
  // TDD proxy = (I_harmonic_rms / I_L) * 100%; this does not establish standards compliance.
  const tddCurrentPct = Number(
    ((totalHarmonicCurrentRms / Math.max(0.1, demandCurrentAmps)) * 100.0).toFixed(2)
  );
  const thdVoltagePct = Number(Math.sqrt(sumVoltageSq).toFixed(2));

  const thdVoltageLimitPct = gridVoltageKv <= 69 ? 5.0 : 2.5;
  const tddScreenPassed = tddCurrentPct <= tddLimit;
  const thdScreenPassed = tddScreenPassed && thdVoltagePct <= thdVoltageLimitPct;

  let recommendedFilterType: 'none' | 'lcl_trap' | 'active_harmonic_filter' = 'none';
  let recommendedAhfCurrentAmps = 0;

  if (!thdScreenPassed) {
    recommendedFilterType = 'active_harmonic_filter';
    // Size AHF for harmonic current RMS
    recommendedAhfCurrentAmps = Math.ceil(totalHarmonicCurrentRms * 1.25);
  } else if (tddCurrentPct > 3.0) {
    recommendedFilterType = 'lcl_trap';
  }

  return {
    fundamentalFreqHz: 50,
    ratedCurrentAmps: Number(ratedCurrentAmps.toFixed(1)),
    maxDemandCurrentAmps: Number(demandCurrentAmps.toFixed(1)),
    iscToIlRatio,
    tddCurrentPct,
    tddCurrentLimitPct: tddLimit,
    thdCurrentPct,
    thdCurrentLimitPct: tddLimit,
    thdVoltagePct,
    thdVoltageLimitPct,
    isThdCompliant: null,
    isTddCompliant: null,
    thdScreenPassed,
    tddScreenPassed,
    individualHarmonics,
    recommendedFilterType,
    recommendedAhfCurrentAmps,
  };
}

export function analyzeUpstreamGridConditions(
  input: UpstreamGridConditionsInput
): UpstreamGridAnalysisResult {
  const {
    plantCapacityMw,
    gridVoltageKv,
    gridShortCircuitMva,
    gridXrRatio,
    inverterPowerFactor,
    isPowerFactorLagging,
  } = input;

  // Short-Circuit Ratio (SCR) = S_sc / P_pv
  const shortCircuitRatioScr = Number((gridShortCircuitMva / Math.max(0.01, plantCapacityMw)).toFixed(2));

  let gridStrengthCategory: 'strong' | 'moderate' | 'weak' = 'strong';
  let gridStrengthDescriptionFa = 'شبکه بالادست قوی و صلب (Strong Grid) — پایداری ولتاژ عالی بدون ریسک رزونانس زیرسنکرون';
  let gridStrengthDescriptionEn = 'Strong Grid — High voltage stability, minimal risk of control interaction';

  if (shortCircuitRatioScr < 3.0) {
    gridStrengthCategory = 'weak';
    gridStrengthDescriptionFa = 'شبکه بالادست ضعیف (Weak Grid, SCR < 3) — نیاز به اینورترهای Grid-Forming یا جبران‌ساز STATCOM';
    gridStrengthDescriptionEn = 'Weak Grid (SCR < 3.0) — Requires Grid-Forming inverters or STATCOM compensation';
  } else if (shortCircuitRatioScr < 5.0) {
    gridStrengthCategory = 'moderate';
    gridStrengthDescriptionFa = 'شبکه با قدرت متوسط (Moderate Grid, 3 ≤ SCR ≤ 5) — کنترل توان راکتیو Q(U) الزامی است';
    gridStrengthDescriptionEn = 'Moderate Grid (3.0 ≤ SCR ≤ 5.0) — Q(U) voltage droop control is mandatory';
  }

  // Thevenin Grid Impedance at Point of Common Coupling (PCC)
  // Z_g = V^2 / S_sc
  const theveninImpedanceZgOhm = Math.pow(gridVoltageKv, 2) / gridShortCircuitMva;
  // X_g = Z_g * (X/R) / sqrt(1 + (X/R)^2)
  const theveninReactanceXgOhm = theveninImpedanceZgOhm * (gridXrRatio / Math.sqrt(1 + Math.pow(gridXrRatio, 2)));
  const theveninResistanceRgOhm = theveninReactanceXgOhm / gridXrRatio;

  // Upstream Short-Circuit Current
  const upstreamShortCircuitCurrentKa = Number(
    (gridShortCircuitMva / (Math.sqrt(3) * gridVoltageKv)).toFixed(2)
  );

  // Active and Reactive Power calculation
  // Fix M03: plantCapacityMw is active power P in MW.
  // Apparent power S = P / cosPhi (MVA).
  // Reactive power Q = P * tan(phi) = P * (sinPhi / cosPhi) (Mvar).
  const cosPhi = Math.max(0.7, Math.min(1.0, inverterPowerFactor));
  const sinPhi = Math.sqrt(Math.max(0, 1 - Math.pow(cosPhi, 2)));
  const pMw = plantCapacityMw;
  // Q in Mvar: positive if injecting capacitive (leading), negative if absorbing inductive (lagging)
  const qMvar = pMw * (sinPhi / cosPhi) * (isPowerFactorLagging ? -1 : 1);

  // Approximate PCC Voltage Rise: Delta V% = (P * R_g + Q * X_g) / V_grid^2 * 100
  const deltaVVolts = (pMw * theveninResistanceRgOhm + qMvar * theveninReactanceXgOhm) / Math.pow(gridVoltageKv, 2);
  const pccVoltageRisePct = Number((deltaVVolts * 100.0).toFixed(2));

  // Tavanir & IEC 60038 limit for grid voltage variation at PCC is 2.5% to 3.0%
  const pccVoltageRiseScreenPassed = Math.abs(pccVoltageRisePct) <= 3.0;

  // Maximum plant capacity that can be connected without exceeding 3% voltage rise:
  // |Delta V%| = P * |R_g + (Q/P) * X_g| / V^2 * 100 <= 3.0%
  // Round trip guarantee: feeding maxAllowablePlantCapacityMw back must satisfy |Delta V%| <= 3.0%
  const effectiveGridImpedance = theveninResistanceRgOhm + (isPowerFactorLagging ? -1 : 1) * (sinPhi / cosPhi) * theveninReactanceXgOhm;
  const absEffectiveGridImpedance = Math.abs(effectiveGridImpedance) > 1e-6
    ? Math.abs(effectiveGridImpedance)
    : theveninResistanceRgOhm;
  // Floor to 1 decimal place so rounding up never breaches 3.0%
  const maxAllowablePlantCapacityMw = Math.floor(((0.03 * Math.pow(gridVoltageKv, 2)) / absEffectiveGridImpedance) * 10) / 10;

  // Legacy diagnostic only: 0.44 times active MW is not an equipment capability
  // curve or a PF=0.90 active-power requirement. Apparent MVA is not supplied.
  const maxReactiveMvar = Number((plantCapacityMw * 0.44).toFixed(2));

  // Flicker estimation per IEC 61000-3-7
  const flickerShortTermPst = Number(Math.min(1.5, (plantCapacityMw / (gridShortCircuitMva * 0.08)) * 0.5).toFixed(2));
  const flickerLongTermPlt = Number((flickerShortTermPst * 0.75).toFixed(2));
  const flickerScreenPassed = flickerShortTermPst <= 1.0 && flickerLongTermPlt <= 0.8;

  return {
    shortCircuitRatioScr,
    gridStrengthCategory,
    gridStrengthDescriptionFa,
    gridStrengthDescriptionEn,
    theveninImpedanceZgOhm: Number(theveninImpedanceZgOhm.toFixed(4)),
    theveninResistanceRgOhm: Number(theveninResistanceRgOhm.toFixed(4)),
    theveninReactanceXgOhm: Number(theveninReactanceXgOhm.toFixed(4)),
    upstreamShortCircuitCurrentKa,
    pccVoltageRisePct,
    pccVoltageRiseCompliant: null,
    pccVoltageRiseScreenPassed,
    maxAllowablePlantCapacityMw,
    reactiveRatingAssessment: qualifyReactiveRating(plantCapacityMw),
    reactivePowerRangeMvar: {
      maxAbsorbingInductiveMvar: maxReactiveMvar,
      maxInjectingCapacitiveMvar: maxReactiveMvar,
    },
    flickerShortTermPst,
    flickerLongTermPlt,
    isFlickerCompliant: null,
    flickerScreenPassed,
    lvrtCompliance: {
      zeroVoltageRideThroughMs: 150,
      recoveryTimeSec: 1.5,
      status: 'screening_only',
      statusFa: 'ارزیابی غربالگری اولیه بر مبنای پروفایل استاندارد شبکه؛ تأیید نهایی منوط به ارائه منحنی‌های تایپ‌تست سازنده اینورتر است.',
      statusEn: 'Preliminary screening against grid code template; definitive compliance requires manufacturer inverter FRT type-test certificate.',
      complianceBasis: 'Grid-code generic envelope screening (manufacturer dynamic curves not loaded)',
    },
  };
}
