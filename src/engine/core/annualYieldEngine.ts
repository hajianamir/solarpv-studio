/**
 * SolarPV Studio v3.0 - Unified Annual Yield Engine
 * Single Source of Truth for annual energy yield estimation, Performance Ratio (PR),
 * specific annual yield, canonical waterfall reconciliation, and dual-mode thermal derate evaluation.
 *
 * Leaf/core module in `src/engine/core/`: NO circular dependencies.
 */

import { legacyClippingScreen } from './legacyClippingScreen';
import { signedThermalLossFromStage } from './signedThermalStage';
import {
  calculateThermalDerate,
  calculateAnnualThermalDerate,
  type ThermalDerateResult,
  type ThermalEvaluationMode,
} from './thermalDerate';
import type { WaterfallLossReport } from '../waterfallLossEngine';
import { computeConfiguredWaterfall, type AnnualReferenceInput, type WaterfallArgsInput } from '../waterfallArgs';
import type { InstallationEnvironment } from '../types/climateTypes';

export {
  calculateThermalDerate,
  calculateAnnualThermalDerate,
  type ThermalDerateResult,
  type ThermalEvaluationMode,
};

export type AnnualYieldKwh = number & { readonly __brand: unique symbol };
export type PerformanceRatioPct = number & { readonly __brand: unique symbol };
export type SpecificYieldKwhPerKwp = number & { readonly __brand: unique symbol };

export function asAnnualYieldKwh(val: number): AnnualYieldKwh {
  if (!Number.isFinite(val) || val < 0) {
    throw new RangeError(`Invalid AnnualYieldKwh: must be non-negative finite number, got ${val}`);
  }
  return Number(val.toFixed(4)) as AnnualYieldKwh;
}

export function asPerformanceRatioPct(val: number): PerformanceRatioPct {
  if (!Number.isFinite(val) || val < 0 || val > 100) {
    throw new RangeError(`Invalid PerformanceRatioPct: must be between 0 and 100, got ${val}`);
  }
  return Number(val.toFixed(4)) as PerformanceRatioPct;
}

export function asSpecificYieldKwhPerKwp(val: number): SpecificYieldKwhPerKwp {
  if (!Number.isFinite(val) || val < 0) {
    throw new RangeError(`Invalid SpecificYieldKwhPerKwp: must be non-negative finite number, got ${val}`);
  }
  return Number(val.toFixed(2)) as SpecificYieldKwhPerKwp;
}

export interface AnnualYieldStageLoss {
  id: string;
  nameFa: string;
  nameEn: string;
  percentageLoss: number;
  percentageLossRaw?: number;
}

export interface CanonicalAnnualYieldInput {
  annualReferenceLosses?: AnnualReferenceInput;
  referenceSite?: {latitude:number; longitude:number};
  installedCapacityKwp: number;
  peakSunHours: number;
  ambientTempMaxC: number;
  ambientTempMeanC?: number;
  /** Explicit signed annual loss; negative is gain. Same optional waterfall contract as App. */
  annualThermalDerateOverridePct?: number;
  soilingLossPct?: number;
  dcAcRatio?: number;
  hasTracker?: boolean;
  snowLossPct?: number;
  iamLossPct?: number;
  noctC?: number;
  tempCoeffPmpPct?: number;
  bifacialGainPct?: number;
  evaluationMode?: ThermalEvaluationMode;
  installationEnvironment?: InstallationEnvironment;
  tiltDeg?: number;
  latitudeDeg?: number;
  shadingLoss3dPct?: number;
}

export interface CanonicalAnnualYieldResult {
  annualYieldKwh: number;
  netAnnualEnergyExportMwh: number;
  specificYieldKwhPerKwp: number;
  effectiveYieldFactor: number;
  performanceRatioPct: number;
  compoundPerformanceRatioPct: number;
  /** Signed loss: negative means cold-temperature gain; inverse of waterfall stage. */
  thermalDeratePctUsed: number;
  clippingLossPctUsed: number;
  waterfallReport: WaterfallLossReport;
}

/**
 * Deprecated-name compatibility adapter for the unvalidated legacy clipping screen.
 * The bounds [-85.0, -0.2] are local policy, not validated physical limits.
 * Linear clipping model: -0.2% baseline for ILR <= 1.3, then grows with slope 6.5%/unit ILR above 1.3.
 */
export function calculatePhysicalClippingLossPct(dcAcRatio: number): {
  clippingLossPct: number;
  rawClippingLossPct: number;
} {
  const safeIlr = Math.max(0.1, Number.isFinite(dcAcRatio) ? dcAcRatio : 1.25);
  const {rawClippingPct: rawClipping, clippingPct: clamped} = legacyClippingScreen(safeIlr);
  return {
    clippingLossPct: Number(clamped.toFixed(4)),
    rawClippingLossPct: Number(rawClipping.toFixed(4)),
  };
}

/**
 * Calculates standard overall system derating factor from individual loss stages.
 */
export function calculateStandardDeratingFactor(params: {
  tempDeratePct: number;
  soilingLossPct?: number;
  dcCableLossPct?: number;
  mismatchAndLidLossPct?: number;
  inverterEfficiencyPct?: number;
  systemAvailabilityPct?: number;
  clippingLossPct?: number;
}): number {
  const derateTemp = Math.max(0, 1.0 - params.tempDeratePct / 100.0);
  const derateSoiling = Math.max(0, 1.0 - (params.soilingLossPct ?? 4.5) / 100.0);
  const derateCable = Math.max(0, 1.0 - (params.dcCableLossPct ?? 1.5) / 100.0);
  const derateMismatch = Math.max(0, 1.0 - (params.mismatchAndLidLossPct ?? 2.5) / 100.0);
  const derateInverter = Math.max(0, (params.inverterEfficiencyPct ?? 98.5) / 100.0);
  const derateAvailability = Math.max(0, (params.systemAvailabilityPct ?? 99.0) / 100.0);
  const derateClipping = Math.max(0, 1.0 - Math.abs(params.clippingLossPct ?? 0.2) / 100.0);

  const factor =
    derateTemp *
    derateSoiling *
    derateCable *
    derateMismatch *
    derateInverter *
    derateAvailability *
    derateClipping;

  return Number(factor.toFixed(6));
}

/**
 * Exported compatibility helper delegating to the configured waterfall.
 * The live App/roof paths call computeConfiguredWaterfall directly; this name
 * does not establish ownership of every annual-yield route.
 */
export function computeCanonicalAnnualYield(
  input: CanonicalAnnualYieldInput
): CanonicalAnnualYieldResult {
  const evalMode: ThermalEvaluationMode = input.evaluationMode ?? 'annual_energy';
  const effectiveTempC =
    evalMode === 'annual_energy' && typeof input.ambientTempMeanC === 'number' && Number.isFinite(input.ambientTempMeanC)
      ? input.ambientTempMeanC
      : input.ambientTempMaxC;

  const waterfallInput: WaterfallArgsInput = {
    annualThermalDerateOverridePct: input.annualThermalDerateOverridePct,
    annualReferenceLosses: input.annualReferenceLosses,
    referenceSite: input.referenceSite,
    installedCapacityKwp: input.installedCapacityKwp,
    peakSunHours: input.peakSunHours,
    ambientTempMaxC: effectiveTempC,
    soilingLossPct: input.soilingLossPct ?? 4.5,
    dcAcRatio: input.dcAcRatio ?? 1.25,
    hasTracker: input.hasTracker ?? false,
    snowLossPct: input.snowLossPct ?? 0.0,
    iamLossPct: input.iamLossPct ?? -2.2,
    noctC: input.noctC ?? 45.0,
    tempCoeffPmpPct: input.tempCoeffPmpPct ?? -0.30,
    installationEnvironment: input.installationEnvironment ?? 'ground_mount',
    tiltDeg: input.tiltDeg ?? 25.0,
    latitudeDeg: input.latitudeDeg ?? 35.6892,
    shadingLossOverridePct: input.shadingLoss3dPct,
    bifacialGainPct: input.bifacialGainPct ?? 0.0,
  };
  const waterfallReport = computeConfiguredWaterfall(waterfallInput);
  const annualYieldKwh = waterfallReport.finalEnergyKwh ?? Math.round(waterfallReport.netAnnualEnergyExportMwh * 1000.0);
  const netAnnualEnergyExportMwh = waterfallReport.netAnnualEnergyExportMwh;
  const specificYieldKwhPerKwp = waterfallReport.specificAnnualYieldKwhPerKwp;

  const nominalAnnualWh = input.installedCapacityKwp * input.peakSunHours * 365.0;
  const effectiveYieldFactor = nominalAnnualWh > 0 ? Number((annualYieldKwh / nominalAnnualWh).toFixed(6)) : 0;

  const performanceRatioPct = waterfallReport.performanceRatioPct;
  const compoundPerformanceRatioPct =
    waterfallReport.compoundPerformanceRatioPct ?? waterfallReport.performanceRatioPct;

  const thermalStage = waterfallReport.stages.find((s) => s.id === 'thermal');
  const thermalDeratePctUsed = signedThermalLossFromStage(thermalStage?.percentageLossRaw ?? thermalStage?.percentageLoss);

  const clippingStage = waterfallReport.stages.find((s) => s.id === 'clipping');
  const clippingLossPctUsed = clippingStage
    ? Math.abs(clippingStage.percentageLossRaw ?? clippingStage.percentageLoss)
    : 0;

  return {
    annualYieldKwh,
    netAnnualEnergyExportMwh,
    specificYieldKwhPerKwp,
    effectiveYieldFactor,
    performanceRatioPct,
    compoundPerformanceRatioPct,
    thermalDeratePctUsed,
    clippingLossPctUsed,
    waterfallReport,
  };
}

export interface UnifiedAnnualYieldInput {
  installedCapacityKwp: number;
  peakSunHours: number;
  ambientTempMaxC: number;
  ambientTempMeanC?: number;
  soilingLossPct?: number;
  dcAcRatio?: number;
  hasTracker?: boolean;
  snowLossPct?: number;
  iamLossPct?: number;
  noctC?: number;
  tempCoeffPmpPct?: number;
  bifacialGainPct?: number;
  evaluationMode?: ThermalEvaluationMode;
  installationEnvironment?: InstallationEnvironment;
  nearShadingLossPct?: number;
  qualityTolerancePct?: number;
  lidLossPct?: number;
  mismatchLossPct?: number;
  dcCablingLossPct?: number;
  mpptTrackingLossPct?: number;
  inverterEfficiencyPct?: number;
  transformerLossPct?: number;
  auxUnavailabilityLossPct?: number;
}

export interface UnifiedAnnualYieldResult {
  installedCapacityKwp: number;
  annualYieldKwh: AnnualYieldKwh;
  performanceRatioPct: PerformanceRatioPct;
  specificYieldKwhPerKwp: SpecificYieldKwhPerKwp;
  effectiveDeratingFactor: number;
  evaluationMode: ThermalEvaluationMode;
  thermalDerate: ThermalDerateResult;
  clippingLossPct: number;
  stages: AnnualYieldStageLoss[];
}

/**
 * @deprecated Legacy constant-transposition compatibility screen; retained exported API.
 * The live App and 3D roof paths call computeConfiguredWaterfall directly, not
 * computeCanonicalAnnualYield. Neither exported helper is the production route owner.
 * Its constant 1.168/1.25 transposition is NOT legacy_latitude_tilt_screen_v1.
 * Kept unchanged for compatibility; do not silently substitute the canonical policy.
 */
export function calculateUnifiedAnnualYield(
  input: UnifiedAnnualYieldInput
): UnifiedAnnualYieldResult {
  const {
    installedCapacityKwp,
    peakSunHours,
    ambientTempMaxC,
    ambientTempMeanC,
    soilingLossPct = 4.5,
    dcAcRatio = 1.25,
    hasTracker = false,
    snowLossPct = 0.0,
    iamLossPct = -2.2,
    noctC = 45.0,
    tempCoeffPmpPct = -0.31,
    bifacialGainPct = 0.0,
    evaluationMode = 'annual_energy',
    installationEnvironment = 'ground_mount',
    nearShadingLossPct = -2.4,
    qualityTolerancePct = 0.4,
    lidLossPct = -1.2,
    mismatchLossPct = -1.3,
    dcCablingLossPct = -1.4,
    mpptTrackingLossPct = -0.4,
    inverterEfficiencyPct = -2.2,
    transformerLossPct = -1.5,
    auxUnavailabilityLossPct = -1.0,
  } = input;

  const thermal = calculateThermalDerate({
    module: { noctC, tempCoeffPmpPct },
    ambientTempMaxC,
    ambientTempMeanC,
    installationEnvironment,
    evaluationMode,
  });

  const { clippingLossPct } = calculatePhysicalClippingLossPct(dcAcRatio);

  const stages: AnnualYieldStageLoss[] = [];

  if (bifacialGainPct > 0) {
    stages.push({
      id: 'bifacial_gain',
      nameFa: 'بهره تابش دوطرفه سطح پشت ماژول (Bifacial Gain)',
      nameEn: 'Bifacial Rear Irradiance Gain (First-Order Proxy)',
      percentageLoss: Number(bifacialGainPct.toFixed(2)),
      percentageLossRaw: bifacialGainPct,
    });
  }

  stages.push(
    {
      id: 'near_shading',
      nameFa: 'تلفات سایه‌اندازی نزدیک بین ردیف‌ها',
      nameEn: 'Near Shading Loss (Row-to-Row)',
      percentageLoss: Number(nearShadingLossPct.toFixed(2)),
      percentageLossRaw: nearShadingLossPct,
    },
    {
      id: 'iam',
      nameFa: 'تلفات انعکاس اپتیکی شیشه (IAM / Fresnel)',
      nameEn: 'Incidence Angle Modifier (IAM)',
      percentageLoss: Number((-Math.abs(iamLossPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(iamLossPct),
    },
    {
      id: 'soiling',
      nameFa: 'تلفات غبار (ورودی فرضی/غربالگری)',
      nameEn: 'Soiling & Dust Loss (Assumed Screening Input)',
      percentageLoss: Number((-Math.abs(soilingLossPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(soilingLossPct),
    },
    {
      id: 'snow',
      nameFa: 'تلفات برف (ورودی فرضی/غربالگری)',
      nameEn: 'Snow Coverage & Shedding Loss (Screening Input)',
      percentageLoss: Number((-Math.abs(snowLossPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(snowLossPct),
    },
    {
      id: 'thermal',
      nameFa: 'تلفات حرارتی سلول ناشی از دمای کارکرد (NOCT)',
      nameEn: 'Cell Operating Temperature Loss (Pmp coeff)',
      percentageLoss: Number((-thermal.deratePct).toFixed(2)),
      percentageLossRaw: -thermal.deratePct,
    },
    {
      id: 'quality',
      nameFa: 'تلورانس توان نامی تولیدکننده (Module Quality)',
      nameEn: 'Module Quality & Factory Flash Tolerance',
      percentageLoss: Number(qualityTolerancePct.toFixed(2)),
      percentageLossRaw: qualityTolerancePct,
    },
    {
      id: 'lid',
      nameFa: 'تلفات زوال اولیه نوری (LID & LeTID)',
      nameEn: 'Light-Induced Degradation (LID & LeTID)',
      percentageLoss: Number((-Math.abs(lidLossPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(lidLossPct),
    },
    {
      id: 'mismatch',
      nameFa: 'تلفات عدم تطابق الکتریکی استرینگ‌ها (I-V Mismatch)',
      nameEn: 'String Module I-V Mismatch Loss',
      percentageLoss: Number((-Math.abs(mismatchLossPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(mismatchLossPct),
    },
    {
      id: 'dc_cabling',
      nameFa: 'تلفات اهمی کابل‌کشی DC خورشیدی (I²R)',
      nameEn: 'DC Cabling Ohmic Loss (I²R)',
      percentageLoss: Number((-Math.abs(dcCablingLossPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(dcCablingLossPct),
    },
    {
      id: 'mppt_tracking',
      nameFa: 'تلفات ترکینگ نقطه حداکثر توان اینورتر (MPPT)',
      nameEn: 'Inverter Dynamic MPPT Tracking Loss',
      percentageLoss: Number((-Math.abs(mpptTrackingLossPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(mpptTrackingLossPct),
    },
    {
      id: 'clipping',
      nameFa: 'تلفات برش توان اینورتر (Clipping Over-paneling)',
      nameEn: 'Inverter AC Power Clipping (DC/AC Over-paneling)',
      percentageLoss: Number(clippingLossPct.toFixed(2)),
      percentageLossRaw: clippingLossPct,
    },
    {
      id: 'inverter_efficiency',
      nameFa: 'تلفات بازدهی تبدیل DC به AC اینورتر',
      nameEn: 'Inverter DC-to-AC Conversion Loss',
      percentageLoss: Number((-Math.abs(inverterEfficiencyPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(inverterEfficiencyPct),
    }
  );

  if (installedCapacityKwp >= 50.0) {
    stages.push({
      id: 'mv_transformer',
      nameFa: 'تلفات ترانسفورماتور افزاینده و خطوط جمع‌آوری MV',
      nameEn: 'AC Collector & MV Step-Up Transformer Loss',
      percentageLoss: Number((-Math.abs(transformerLossPct)).toFixed(2)),
      percentageLossRaw: -Math.abs(transformerLossPct),
    });
  }

  stages.push({
    id: 'aux_unavailability',
    nameFa: 'مصرف داخلی و قابلیت اطمینان شبکه (Availability)',
    nameEn: 'Substation Auxiliaries & Grid Availability',
    percentageLoss: Number((-Math.abs(auxUnavailabilityLossPct)).toFixed(2)),
    percentageLossRaw: -Math.abs(auxUnavailabilityLossPct),
  });

  const transpositionGain = hasTracker ? 1.25 : 1.168;
  const rawGhiEnergyKwh = installedCapacityKwp * peakSunHours * 365.0;
  const effectivePoaEnergyKwh = rawGhiEnergyKwh * transpositionGain;

  let currentEnergy = effectivePoaEnergyKwh;
  let compoundProduct = 1.0;
  for (const s of stages) {
    const p = s.percentageLossRaw ?? s.percentageLoss;
    compoundProduct *= 1.0 + p / 100.0;
    currentEnergy *= 1.0 + p / 100.0;
  }

  const annualYieldKwh = asAnnualYieldKwh(currentEnergy);
  const performanceRatioPct = asPerformanceRatioPct(
    effectivePoaEnergyKwh > 0 ? (currentEnergy / effectivePoaEnergyKwh) * 100.0 : 0
  );
  const specificYieldKwhPerKwp = asSpecificYieldKwhPerKwp(
    installedCapacityKwp > 0 ? currentEnergy / installedCapacityKwp : 0
  );

  const effectiveDeratingFactor = calculateStandardDeratingFactor({
    tempDeratePct: thermal.deratePct,
    soilingLossPct,
    dcCableLossPct: Math.abs(dcCablingLossPct),
    mismatchAndLidLossPct: Math.abs(mismatchLossPct) + Math.abs(lidLossPct),
    inverterEfficiencyPct: 100.0 - Math.abs(inverterEfficiencyPct),
    systemAvailabilityPct: 100.0 - Math.abs(auxUnavailabilityLossPct),
    clippingLossPct,
  });

  return {
    installedCapacityKwp,
    annualYieldKwh,
    performanceRatioPct,
    specificYieldKwhPerKwp,
    effectiveDeratingFactor,
    evaluationMode,
    thermalDerate: thermal,
    clippingLossPct,
    stages,
  };
}

export interface FivePathConvergenceReport {
  paths: {
    mainWaterfallKwh: number;
    pvEngineAdvancedKwh: number;
    simulation24hKwh: number;
    quickSizingKwh: number;
    serverIndependentKwh: number;
  };
  /** Null means the diagnostic cannot be evaluated; never a numeric zero. */
  meanKwh: number | null;
  minKwh: number | null;
  maxKwh: number | null;
  spreadKwh: number | null;
  dispersionRatio: number | null;
  relativeSpreadPct: number | null;
  isConverged: boolean;
  evaluationStatus: 'evaluated' | 'invalid_paths' | 'zero_energy_unassessed';
  invalidPathNames: string[];
}

export function reconcile5PathConvergence(paths: {
  mainWaterfallKwh: number;
  pvEngineAdvancedKwh: number;
  simulation24hKwh: number;
  quickSizingKwh: number;
  serverIndependentKwh: number;
}): FivePathConvergenceReport {
  // Require every named path: filtering invalid samples can turn a failed or
  // absent calculation into apparent agreement. Zero is not missing, but does
  // not establish comparable annual-energy coverage without a separate contract.
  const names = ['mainWaterfallKwh', 'pvEngineAdvancedKwh', 'simulation24hKwh', 'quickSizingKwh', 'serverIndependentKwh'] as const;
  const invalidPathNames = names.filter((name) => !Number.isFinite(paths[name]) || paths[name] < 0);
  const vals = names.map((name) => paths[name]);
  if (invalidPathNames.length > 0) {
    return {
      paths: { ...paths }, meanKwh: null, minKwh: null, maxKwh: null,
      spreadKwh: null, dispersionRatio: null, relativeSpreadPct: null,
      isConverged: false, evaluationStatus: 'invalid_paths', invalidPathNames,
    };
  }
  const minKwh = Math.min(...vals);
  const maxKwh = Math.max(...vals);
  const spreadKwh = maxKwh - minKwh;
  const meanKwh = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
  const dispersionRatio = minKwh > 0 ? maxKwh / minKwh : Infinity;
  const relativeSpreadPct = meanKwh > 0 ? (spreadKwh / meanKwh) * 100.0 : 0;
  const evaluationStatus = vals.some((value) => value === 0) ? 'zero_energy_unassessed' : 'evaluated';
  const isConverged = evaluationStatus === 'evaluated' && dispersionRatio <= 1.05;

  return {
    paths: { ...paths },
    evaluationStatus,
    invalidPathNames,
    meanKwh: Number(meanKwh.toFixed(2)),
    minKwh: Number(minKwh.toFixed(2)),
    maxKwh: Number(maxKwh.toFixed(2)),
    spreadKwh: Number(spreadKwh.toFixed(2)),
    dispersionRatio: Number(dispersionRatio.toFixed(6)),
    relativeSpreadPct: Number(relativeSpreadPct.toFixed(4)),
    isConverged,
  };
}
