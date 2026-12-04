import {exceedsMpptOperatingLimit,exceedsLegacyMpptShortCircuitLimit} from './core/mpptCurrentComparison';
import {assessElectricalReadiness, type ElectricalReadiness, type MpptRatingEvidence} from '../contracts/electricalReadiness';
import { resolveVmpTemperatureCoefficient } from './core/vmpTemperatureCoefficient';
// Advanced PV Array Engineering, String Sizing & Deratings (IEC 62548 / NEC 690.7)

import { calculateThermalDerate } from './core/thermalDerate';
import { allocateStringsToMpptChannels } from './core/mpptAllocation';
import { calculateWinterSolsticeNoonAltitudeDeg } from './core/solarGeometryContract';
import type { InstallationEnvironment } from './types/climateTypes';

/**
 * Single-sourced DC/AC (ILR) policy tiers for string-sizing advisories.
 * TARGET is the canonical over-paneling design point used across sizing/waterfall.
 * ADVISORY is where clipping-loss risk is first flagged (warning).
 * BLOCKING is where a fleet design is refused as inoperable.
 * Modernized Phase-2: promoted from scattered magic numbers (1.25/1.35/1.4/1.5)
 * to named constants so message, warning trigger and blocking error cannot drift.
 */
export const DCAC_RATIO_TARGET = 1.25;
export const DCAC_RATIO_ADVISORY = 1.35;
export const DCAC_RATIO_BLOCKING = 1.5;

export interface ModuleSpecs {
  /** Stable catalog identity; absent only for legacy/manual snapshots. */
  id?: string;
  origin?: 'builtin' | 'custom' | 'legacy' | 'user';
  modelName: string;
  manufacturer: string;
  pmpWatts: number;
  vocVolts: number;
  vmpVolts: number;
  iscAmps: number;
  impAmps: number;
  tempCoeffVocPct: number;  // e.g. -0.28 %/°C
  tempCoeffPmpPct: number;  // e.g. -0.32 %/°C
  tempCoeffIscPct?: number; // e.g. +0.045 %/°C (IEC 60891 semiconductor current coefficient)
  tempCoeffVmpPct?: number; // Manufacturer Vmp coefficient, %/°C; missing data uses a disclosed proxy.
  noctC: number;            // e.g. 45 °C
  /** Absent legacy dimensions are retained as unknown, not catalog facts. */
  lengthM?: number;         // e.g. 2.278 m
  widthM?: number;          // e.g. 1.134 m
  /** Catalog module mass; absent legacy/custom data leaves structural assessment unassessed. */
  weightKg?: number;
  bifacialityFactor?: number; // e.g. 0.70
}

export interface InverterSpecs {
  mpptRatingEvidence?: MpptRatingEvidence;
  /** Stable catalog identity; absent only for legacy/manual snapshots. */
  id?: string;
  origin?: 'builtin' | 'custom' | 'legacy' | 'user';
  modelName: string;
  manufacturer: string;
  pnomAcKw: number;
  vdcMaxVolts: number;
  vmpptMinVolts: number;
  vmpptMaxVolts: number;
  iscMaxAmpsPerMppt: number;
  imppMaxAmpsPerMppt: number;
  mpptChannelsCount: number;
  efficiencyMaxPct: number;
  isThreePhase: boolean;
  /** Catalog nominal AC voltage; absent means unknown, not a regional default. */
  acVoltageVac?: number;
  /** Catalog nominal output frequency; absent means unknown. */
  frequencyHz?: number;
}

export interface SiteDeratings {
  ambientTempMinC: number;
  ambientTempMaxC: number;
  soilingLossPct: number;       // e.g. 4.0%
  dcCableLossPct: number;       // e.g. 1.5%
  mismatchAndLidLossPct: number;// e.g. 2.0%
  inverterClippingLossPct: number; // e.g. 1.0%
  systemAvailabilityPct: number;// e.g. 99.0%
  groundAlbedo: number;         // e.g. 0.20
  arrayTiltDeg: number;         // e.g. 30°
  installationEnvironment?: InstallationEnvironment;
  /**
   * Optional record-low CELL (back-of-module) temperature for the cold Voc /
   * MPPT upper window (°C). IEC 62548 / NEC 690.7 correct Voc to the
   * COLDEST CELL temperature, not the coldest ambient air temperature.
   * When supplied this is used directly; when absent the legacy AMBIENT-min
   * proxy is retained (disclosed as a design-input simplification, not a
   * conformity determination). Supplying this lowers Voc_max, which can
   * reduce maxModulesAllowed for cold-climate sites.
   */
  recordLowCellTempC?: number;
}

export interface PvArrayDesignOptions {
  inverterCount?: number;
  targetDcAcRatio?: number;
  optimizeStringLengthForMppt?: boolean;
  resolveUtilityMpptLimits?: boolean;
  /** Actual/intended strings per MPPT, ordered by inverter then channel; otherwise a balanced plan is assumed. */
  stringsPerMpptAllocation?: number[];
}

export interface PvArrayDesignResult {
  electricalReadiness: ElectricalReadiness;
  totalPvCapacityKwp: number;
  totalModulesCount: number;
  modulesPerString: number;
  parallelStringsCount: number;
  minModulesPerStringAllowed: number;
  maxModulesPerStringAllowed: number;
  stringVocMaxColdVolts: number;
  stringVmpMinHotVolts: number;
  maxMpptOperatingCurrentAmps: number;
  maxMpptShortCircuitCurrentAmps: number;
  /** Both per-MPPT operating and short-circuit current ratings must be supplied to assess compliance. */
  /** Legacy finite-limit/allocation arithmetic flag, NOT manufacturer evidence readiness. See electricalReadiness. */
  isMpptCurrentAssessed: boolean;
  /** False when unassessed or when either current limit is exceeded; inspect isMpptCurrentAssessed to distinguish. */
  isMpptCurrentCompliant: boolean;
  /** True when centralized sizing substituted a generic rule-of-thumb MPPT current rating. */
  isMpptRatingEstimated?: boolean;
  mpptRatingAssessmentNote?: string;
  isVoltageFeasible: boolean;
  /** Legacy numerical feasibility only; cannot approve a design when electricalReadiness is unassessed. */
  isDesignFeasible: boolean;
  dcAcRatio: number;
  effectiveDeratingFactor: number;
  cellTempHotC: number;
  powerTempDeratePct: number;
  netArrayAreaM2: number;
  interRowSpacingM: number;
  grossRequiredLandAreaM2: number;
  winterSunAltitudeDeg: number;
  warnings: string[];
  estimatedAnnualYieldKwh?: number;
  specificYieldKwhPerKwp?: number;
  requiredInverterCount?: number;
  totalInverterAcCapacityKw?: number;
  singleInverterDcAcRatio?: number;
  stringsPerMppt?: number;
  stringsPerMpptAllocation?: number[];
  isMpptAllocationAssumed?: boolean;
  maxStringsPerMpptAllowed?: number;
  blockingErrors?: string[];
}

export function designPvArray(
  requiredDailyKwh: number,
  peakSunHours: number,
  module: ModuleSpecs,
  inverter: InverterSpecs,
  deratings: SiteDeratings,
  latitudeDeg: number,
  options?: PvArrayDesignOptions
): PvArrayDesignResult {
  // Input Validation Layer (Z-01 remediation)
  if (!Number.isFinite(requiredDailyKwh) || requiredDailyKwh <= 0) {
    throw new RangeError(`Invalid requiredDailyKwh: value must be a strictly positive finite number, got ${requiredDailyKwh}`);
  }
  if (!Number.isFinite(peakSunHours) || peakSunHours <= 0) {
    throw new RangeError(`Invalid peakSunHours: value must be strictly positive and finite, got ${peakSunHours}`);
  }
  if (!module || typeof module !== 'object') {
    throw new TypeError('Invalid module: module specifications object is required');
  }
  if (!Number.isFinite(module.pmpWatts) || module.pmpWatts <= 0) {
    throw new RangeError(`Invalid module pmpWatts: must be a positive finite number, got ${module?.pmpWatts}`);
  }
  if (!Number.isFinite(module.vocVolts) || module.vocVolts <= 0) {
    throw new RangeError(`Invalid module vocVolts: must be a positive finite number, got ${module?.vocVolts}`);
  }
  if (!Number.isFinite(module.vmpVolts) || module.vmpVolts <= 0) {
    throw new RangeError(`Invalid module vmpVolts: must be a positive finite number, got ${module?.vmpVolts}`);
  }
  if (!inverter || typeof inverter !== 'object') {
    throw new TypeError('Invalid inverter: inverter specifications object is required');
  }
  if (!Number.isFinite(inverter.pnomAcKw) || inverter.pnomAcKw <= 0) {
    throw new RangeError(`Invalid inverter pnomAcKw: must be a positive finite number, got ${inverter?.pnomAcKw}`);
  }
  if (!Number.isFinite(inverter.vdcMaxVolts) || inverter.vdcMaxVolts <= 0) {
    throw new RangeError(`Invalid inverter vdcMaxVolts: must be a positive finite number, got ${inverter?.vdcMaxVolts}`);
  }
  if (!Number.isFinite(inverter.vmpptMinVolts) || inverter.vmpptMinVolts <= 0) {
    throw new RangeError(`Invalid inverter vmpptMinVolts: must be a positive finite number, got ${inverter?.vmpptMinVolts}`);
  }
  if (!Number.isFinite(inverter.vmpptMaxVolts) || inverter.vmpptMaxVolts <= 0) {
    throw new RangeError(`Invalid inverter vmpptMaxVolts: must be a positive finite number, got ${inverter?.vmpptMaxVolts}`);
  }
  if (!deratings || typeof deratings !== 'object') {
    throw new TypeError('Invalid deratings: site deratings object is required');
  }
  if (!Number.isFinite(deratings.ambientTempMaxC)) {
    throw new RangeError(`Invalid deratings ambientTempMaxC: must be a finite number, got ${deratings?.ambientTempMaxC}`);
  }
  if (!Number.isFinite(deratings.ambientTempMinC)) {
    throw new RangeError(`Invalid deratings ambientTempMinC: must be a finite number, got ${deratings?.ambientTempMinC}`);
  }
  if (!Number.isFinite(latitudeDeg) || latitudeDeg < -90 || latitudeDeg > 90) {
    throw new RangeError(`Invalid latitudeDeg: must be a finite number between -90 and 90, got ${latitudeDeg}`);
  }

  const warnings: string[] = [];

  // 1. Cell temperature in hot design conditions — unified thermal model (PR-2a-7-P0)
  // G_poa ≈ 1000 W/m² at peak noon; single source of truth: thermalDerate.ts
  const thermal = calculateThermalDerate({
    module: { noctC: module.noctC, tempCoeffPmpPct: module.tempCoeffPmpPct },
    ambientTempMaxC: deratings.ambientTempMaxC,
    installationEnvironment: deratings.installationEnvironment,
  });
  const cellTempHotC = thermal.cellTempHotC;

  // 2. Power loss due to temperature
  const powerTempDeratePct = thermal.deratePct;

  // 3. Overall combined system derating factor
  const derateTemp = 1.0 - (powerTempDeratePct / 100.0);
  const derateSoiling = 1.0 - (deratings.soilingLossPct / 100.0);
  const derateCable = 1.0 - (deratings.dcCableLossPct / 100.0);
  const derateMismatch = 1.0 - (deratings.mismatchAndLidLossPct / 100.0);
  const derateInverter = inverter.efficiencyMaxPct / 100.0;
  const derateAvailability = deratings.systemAvailabilityPct / 100.0;
  const derateClipping = 1.0 - ((deratings.inverterClippingLossPct ?? 0.0) / 100.0);

  const effectiveDeratingFactor =
    derateTemp * derateSoiling * derateCable * derateMismatch * derateInverter * derateAvailability * derateClipping;

  // 4. Required DC Array power
  // Energy = P_dc * PSH * Deratings
  const psh = peakSunHours;
  const requiredArrayKwp = requiredDailyKwh / (psh * effectiveDeratingFactor);

  // 5. String Sizing per IEC 62548 / NEC 690.7
  // Cold condition Voc_max. IEC 62548 / NEC 690.7 correct Voc to the coldest
  // CELL (back-of-module) temperature. The authoritative input is the optional
  // recordLowCellTempC; when absent we fall back to the legacy AMBIENT-min
  // proxy and disclose that substitution (it is a design-input simplification,
  // not a conformity determination).
  const hasRecordLowCellTemp = deratings.recordLowCellTempC !== undefined
    && Number.isFinite(deratings.recordLowCellTempC);
  const coldVocReferenceTempC = hasRecordLowCellTemp ? deratings.recordLowCellTempC! : deratings.ambientTempMinC;
  if (hasRecordLowCellTemp && deratings.recordLowCellTempC! < deratings.ambientTempMinC) {
    warnings.push(
      `Cold Voc window uses the supplied record-low CELL temperature (${deratings.recordLowCellTempC!.toFixed(1)}°C) instead of the design ambient minimum (${deratings.ambientTempMinC.toFixed(1)}°C), per IEC 62548 / NEC 690.7 cell-temperature correction.`
    );
  }
  const vocTempCoeffDec = module.tempCoeffVocPct / 100.0; // negative number
  const singleModuleVocMaxCold = module.vocVolts * (1.0 + vocTempCoeffDec * (coldVocReferenceTempC - 25.0));

  // Measured beta_Vmp is preferred; Pmp/Isc substitutes remain disclosed proxies.
  const vmpCoefficient = resolveVmpTemperatureCoefficient(module.tempCoeffVmpPct, module.tempCoeffPmpPct, module.tempCoeffIscPct);
  if (vmpCoefficient.warning) warnings.push(vmpCoefficient.warning);
  const vmpTempCoeffPct = vmpCoefficient.coefficientPct;
  const vmpTempCoeffDec = vmpTempCoeffPct / 100.0;
  const singleModuleVmpMinHot = module.vmpVolts * (1.0 + vmpTempCoeffDec * (cellTempHotC - 25.0));

  // Max series modules limited by Inverter Max Vdc
  const maxModulesAllowed = Math.floor(inverter.vdcMaxVolts / singleModuleVocMaxCold);
  // Max series modules limited by MPPT Max
  // IEC 62548 §7.2: MPPT upper-bound from coldest-day Vmp.
  const singleModuleVmpMaxCold =
    module.vmpVolts * (1.0 + vmpTempCoeffDec * (deratings.ambientTempMinC - 25.0));
  const maxModulesMppt = Math.floor(inverter.vmpptMaxVolts / singleModuleVmpMaxCold);
  const upperLimit = Math.min(maxModulesAllowed, maxModulesMppt);

  // Min series modules limited by MPPT Min
  const minModulesAllowed = Math.ceil(inverter.vmpptMinVolts / singleModuleVmpMinHot);
  const hasFeasibleMpptWindow = minModulesAllowed <= upperLimit && minModulesAllowed > 0;

  if (!hasFeasibleMpptWindow) {
    warnings.push(
      "محدوده ولتاژ MPPT اینورتر برای دمای محیط انتخاب‌شده سازگار نیست (طراحی ولتاژ ناممکن است؛ حداقل ماژول بیش از حداکثر است)."
    );
  }

  // Choose optimal modules per string (aiming for middle of MPPT window, approx ~70% of VdcMax)
  let chosenModulesPerString = Math.round((minModulesAllowed + upperLimit) / 2);
  chosenModulesPerString = Math.max(1, Math.min(upperLimit, Math.max(minModulesAllowed, chosenModulesPerString)));

  // Fleet Inverter Determination:
  let requiredInverterCount = 1;
  if (typeof options?.inverterCount === 'number' && Number.isInteger(options.inverterCount) && options.inverterCount >= 1) {
    requiredInverterCount = options.inverterCount;
  } else if (options !== undefined && options.inverterCount === undefined) {
    const targetRatio = options.targetDcAcRatio ?? DCAC_RATIO_TARGET;
    requiredInverterCount = Math.max(1, Math.round(requiredDailyKwh / (peakSunHours * inverter.pnomAcKw * targetRatio)));
  }

  const totalInverterAcCapacityKw = Number((requiredInverterCount * inverter.pnomAcKw).toFixed(2));
  const effectiveFleetMpptChannels = requiredInverterCount * Math.max(1, inverter.mpptChannelsCount);

  // Datasheet limits:
  const maxStringsByImpp = inverter.imppMaxAmpsPerMppt > 0
    ? Math.floor(inverter.imppMaxAmpsPerMppt / module.impAmps)
    : Number.POSITIVE_INFINITY;
  const maxStringsByIsc = inverter.iscMaxAmpsPerMppt > 0
    ? Math.floor(inverter.iscMaxAmpsPerMppt / (module.iscAmps * 1.25))
    : Number.POSITIVE_INFINITY;
  const maxStringsPerMpptAllowed = Math.min(maxStringsByImpp, maxStringsByIsc);

  // 6. Calculate total modules and parallel strings
  const singleModuleKwp = module.pmpWatts / 1000.0;
  const initialTotalModules = Math.ceil(requiredArrayKwp / singleModuleKwp);

  // Eliminate false 20-module floor for small residential/commercial systems (e.g. G-2 with 3 kWh/day).
  // When the required module count is smaller than the utility string length,
  // size the string to initialTotalModules to ensure strict sizing monotonicity.
  if (initialTotalModules < chosenModulesPerString) {
    if (initialTotalModules < minModulesAllowed) {
      warnings.push(
        "تعداد ماژول‌های مورد نیاز بار کمتر از حداقل پنجره ولتاژ MPPT اینورتر است؛ سایزینگ بر اساس تعداد واقعی ماژول‌های بار انجام شد و استفاده از اینورتر متناسب یا میکرواینورتر توصیه می‌شود."
      );
    }
    chosenModulesPerString = Math.max(1, initialTotalModules);
  } else if (options?.optimizeStringLengthForMppt === true && Number.isFinite(maxStringsPerMpptAllowed) && maxStringsPerMpptAllowed >= 1) {
    const maxFleetStrings = effectiveFleetMpptChannels * maxStringsPerMpptAllowed;
    for (let testN = chosenModulesPerString; testN <= upperLimit; testN++) {
      const testStrings = Math.ceil(initialTotalModules / testN);
      if (testStrings <= maxFleetStrings) {
        chosenModulesPerString = testN;
        break;
      }
    }
  }

  // Revalidate the final selected string, not only whether a feasible interval existed.
  // The small-array load floor above may intentionally shorten a string below MPPT min;
  // that diagnostic sizing must never be reported as executable.
  const isVoltageFeasible = hasFeasibleMpptWindow
    && chosenModulesPerString >= minModulesAllowed
    && chosenModulesPerString <= upperLimit
    && chosenModulesPerString * singleModuleVmpMinHot >= inverter.vmpptMinVolts
    && chosenModulesPerString * singleModuleVmpMaxCold <= inverter.vmpptMaxVolts
    && chosenModulesPerString * singleModuleVocMaxCold <= inverter.vdcMaxVolts;
  if (!isVoltageFeasible && hasFeasibleMpptWindow) {
    warnings.push(
      `Selected string length (${chosenModulesPerString}) is outside the feasible MPPT voltage range (${minModulesAllowed}–${upperLimit} modules); this array is diagnostic only and is not executable.`
    );
  }

  let parallelStrings = Math.ceil(initialTotalModules / chosenModulesPerString);
  if (parallelStrings < 1) parallelStrings = 1;

  const totalModulesCount = parallelStrings * chosenModulesPerString;
  const totalPvCapacityKwp = totalModulesCount * singleModuleKwp;

  const stringVocMaxColdVolts = chosenModulesPerString * singleModuleVocMaxCold;
  const stringVmpMinHotVolts = chosenModulesPerString * singleModuleVmpMinHot;

  if (stringVocMaxColdVolts > inverter.vdcMaxVolts) {
    warnings.push(`ولتاژ مدار باز در سردترین روز (${stringVocMaxColdVolts.toFixed(1)}V) از ولتاژ نامی اینورتر (${inverter.vdcMaxVolts}V) بیشتر است! خطر آسیب به اینورتر.`);
  }

  // 7. MPPT Current & Short-Circuit Constraints (IEC 62548 §7.3.3 & NEC 690.8)
  const mpptAllocation = allocateStringsToMpptChannels(
    parallelStrings,
    effectiveFleetMpptChannels,
    options?.stringsPerMpptAllocation,
  );
  const stringsPerMpptAllocation = mpptAllocation.stringsPerChannel;
  const stringsPerMppt = mpptAllocation.maxStringsPerChannel;
  if (mpptAllocation.isAssumed) {
    warnings.push('MPPT current sizing uses an assumed balanced round-robin string allocation; verify actual per-channel wiring before treating it as an installed-system assessment.');
  }
  const maxMpptOperatingCurrentAmps = Number((stringsPerMppt * module.impAmps).toFixed(2));
  // 1.25 safety factor for cloud-enhancement / bifacial surge over STC
  const maxMpptShortCircuitCurrentAmps = Number((stringsPerMppt * module.iscAmps * 1.25).toFixed(2));

  const blockingErrors: string[] = [];
  if (!isVoltageFeasible) {
    blockingErrors.push(hasFeasibleMpptWindow
      ? `تعداد ماژول انتخاب‌شده در رشته (${chosenModulesPerString}) کمتر از حداقل MPPT لازم (${minModulesAllowed}) یا خارج از پنجره ولتاژ اینورتر است؛ آرایه قابل بهره‌برداری نیست.`
      : "محدوده ولتاژ MPPT اینورتر برای دمای محیط انتخاب‌شده سازگار نیست (طراحی ولتاژ ناممکن است؛ حداقل ماژول بیش از حداکثر است)."
    );
  }

  const hasValidImppLimit = Number.isFinite(inverter.imppMaxAmpsPerMppt) && inverter.imppMaxAmpsPerMppt > 0;
  const hasValidIscLimit = Number.isFinite(inverter.iscMaxAmpsPerMppt) && inverter.iscMaxAmpsPerMppt > 0;
  const isMpptCurrentAssessed = hasValidImppLimit && hasValidIscLimit && mpptAllocation.isValid;
  let isMpptCurrentCompliant = isMpptCurrentAssessed;
  if (!isMpptCurrentAssessed) {
    const missingLimits = [
      !hasValidImppLimit ? 'Impp max per MPPT' : '',
      !hasValidIscLimit ? 'Isc max per MPPT' : '',
    ].filter(Boolean).join(' and ');
    if (missingLimits) {
      const msg = `MPPT current compliance NOT ASSESSED: valid catalog ${missingLimits} rating(s) are missing or invalid. Provide manufacturer limits before treating this design as feasible.`;
      warnings.push(msg);
      blockingErrors.push(msg);
    }
  }
  if (!mpptAllocation.isValid) {
    const msg = `Invalid MPPT string allocation: expected ${parallelStrings} strings across ${effectiveFleetMpptChannels} channels.`;
    warnings.push(msg);
    blockingErrors.push(msg);
  }

  if (hasValidImppLimit && exceedsMpptOperatingLimit(stringsPerMppt,module.impAmps,inverter.imppMaxAmpsPerMppt)) {
    isMpptCurrentCompliant = false;
    const msg = `جریان کارکرد MPPT (${maxMpptOperatingCurrentAmps.toFixed(1)}A با ${stringsPerMppt} رشته/MPPT) از سقف مجاز اینورتر (${inverter.imppMaxAmpsPerMppt}A) فراتر است. خطر برش جریان (Clipping). Display rounded; unrounded per-channel comparison governs.`;
    warnings.push(msg);
    blockingErrors.push(msg);
  }

  if (hasValidIscLimit && exceedsLegacyMpptShortCircuitLimit(stringsPerMppt,module.iscAmps,inverter.iscMaxAmpsPerMppt)) {
    isMpptCurrentCompliant = false;
    const msg = `جریان اتصال کوتاه MPPT (${maxMpptShortCircuitCurrentAmps.toFixed(1)}A با ضریب ۱.۲۵) از سقف اتصال کوتاه اینورتر (${inverter.iscMaxAmpsPerMppt}A) فراتر است! خطر آسیب به کلیدهای قدرت اینورتر. Display rounded; unrounded per-channel comparison governs.`;
    warnings.push(msg);
    blockingErrors.push(msg);
  }

  const singleInverterDcAcRatio = Number((totalPvCapacityKwp / inverter.pnomAcKw).toFixed(6));
  const dcAcRatio = Number((totalPvCapacityKwp / totalInverterAcCapacityKw).toFixed(6));

  // Tiered DC/AC advisory, single-sourced from the named constants above so the
  // message text, the warning trigger and the blocking error can never disagree
  // (Phase-2 modernization of the former 1.4-trigger/1.35-message/1.5-block split).
  if (dcAcRatio > DCAC_RATIO_ADVISORY) {
    warnings.push(`نسبت DC به AC برابر ${dcAcRatio.toFixed(2)} است که بالاتر از حد هشدار برش توان (${DCAC_RATIO_ADVISORY.toFixed(2)}) بوده و ممکن است باعث تلفات برش توان (Clipping Loss) شود.`);
  }
  // FIX M-3: the DC/AC blocking tier previously required `options !== undefined`,
  // so any caller that omitted the options object bypassed the 1.5 operating
  // ceiling entirely. Over-paneling beyond the ceiling is a hardware-clipping
  // condition independent of the sizing options; the blocking error now applies
  // unconditionally.
  if (dcAcRatio > DCAC_RATIO_BLOCKING) {
    blockingErrors.push(`نسبت DC به AC ناوگان (${dcAcRatio.toFixed(2)}) فراتر از سقف مجاز بهره‌برداری (${DCAC_RATIO_BLOCKING.toFixed(2)}) است.`);
  }

  // 7. Area & Inter-row shading distance. Compatibility geometry keeps the
  // diagnostic calculation finite, but is not an assessed equipment fact.
  const hasModuleLength = typeof module.lengthM === 'number' && Number.isFinite(module.lengthM) && module.lengthM > 0;
  const hasModuleWidth = typeof module.widthM === 'number' && Number.isFinite(module.widthM) && module.widthM > 0;
  if (!hasModuleLength || !hasModuleWidth) {
    warnings.push('ابعاد پنل موجود نیست؛ هندسه پیش‌فرض فقط برای محاسبات تشخیصی مساحت/سایه است و ارزیابی سازه معتبر نیست. Module dimensions missing: compatibility geometry is diagnostic only; structural assessment is UNASSESSED.');
  }
  const modLength = hasModuleLength ? module.lengthM! : 2.278;
  const modWidth = hasModuleWidth ? module.widthM! : 1.134;
  const moduleAreaM2 = modLength * modWidth;
  const netArrayAreaM2 = totalModulesCount * moduleAreaM2;

  // Inter-row pitch calculation for winter solstice noon:
  // Solar altitude angle at winter solstice: alpha = 90 - |latitude| - |delta|
  // Row spacing D = H * (cos(tilt) + sin(tilt) / tan(alpha))
  const tiltRad = (deratings.arrayTiltDeg * Math.PI) / 180.0;
  const panelHeightProjectedM = modLength * Math.sin(tiltRad);
  const panelGroundDepthM = modLength * Math.cos(tiltRad);

  // Winter-solstice noon solar altitude from site latitude (unified solarGeometryContract):
  const winterSolstice = calculateWinterSolsticeNoonAltitudeDeg(latitudeDeg);
  const winterSunAltitudeDeg = winterSolstice.clampedAltitudeDeg;
  const sunElevationRad = (winterSunAltitudeDeg * Math.PI) / 180.0;
  const shadowLengthM = panelHeightProjectedM / Math.tan(sunElevationRad);
  const interRowSpacingM = panelGroundDepthM + shadowLengthM;

  // Gross area incorporates maintenance walkways (+30%)
  const grossRequiredLandAreaM2 = (totalModulesCount / chosenModulesPerString) * (modWidth * chosenModulesPerString) * interRowSpacingM * 1.30;

  const estimatedAnnualYieldKwh = Number((totalPvCapacityKwp * peakSunHours * effectiveDeratingFactor * 365.0).toFixed(2));
  const specificYieldKwhPerKwp = totalPvCapacityKwp > 0 ? Number((peakSunHours * effectiveDeratingFactor * 365.0).toFixed(2)) : 0;

  const electricalReadiness = assessElectricalReadiness({evidence: inverter.mpptRatingEvidence,
    measuredVmpPct: module.tempCoeffVmpPct, operatingLimit: inverter.imppMaxAmpsPerMppt,
    shortCircuitLimit: inverter.iscMaxAmpsPerMppt, allocationAssumed: mpptAllocation.isAssumed, allocationValid: mpptAllocation.isValid});
  warnings.push(...electricalReadiness.reasons);
  return {
    electricalReadiness,
    totalPvCapacityKwp,
    totalModulesCount,
    modulesPerString: chosenModulesPerString,
    parallelStringsCount: parallelStrings,
    minModulesPerStringAllowed: minModulesAllowed,
    maxModulesPerStringAllowed: upperLimit,
    stringVocMaxColdVolts,
    stringVmpMinHotVolts,
    maxMpptOperatingCurrentAmps,
    maxMpptShortCircuitCurrentAmps,
    isMpptCurrentAssessed,
    isMpptCurrentCompliant,
    isVoltageFeasible,
    isDesignFeasible: isVoltageFeasible && isMpptCurrentCompliant && dcAcRatio <= DCAC_RATIO_BLOCKING,
    dcAcRatio,
    effectiveDeratingFactor,
    cellTempHotC,
    powerTempDeratePct,
    netArrayAreaM2,
    interRowSpacingM,
    grossRequiredLandAreaM2,
    winterSunAltitudeDeg,
    warnings,
    estimatedAnnualYieldKwh,
    specificYieldKwhPerKwp,
    requiredInverterCount,
    totalInverterAcCapacityKw,
    singleInverterDcAcRatio,
    stringsPerMppt,
    stringsPerMpptAllocation,
    isMpptAllocationAssumed: mpptAllocation.isAssumed,
    maxStringsPerMpptAllowed: Number.isFinite(maxStringsPerMpptAllowed) ? maxStringsPerMpptAllowed : undefined,
    blockingErrors,
  };
}
