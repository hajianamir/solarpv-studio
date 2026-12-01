import { assessFoundationEvidence, type FoundationEvidenceAssessment } from '../../contracts/foundationEvidence';
import { foundationRequiresSoilStrength, soilStrengthAssessmentToken, unassessedSoilStrength } from '../../contracts/soilStrength';
import type { SoilStrengthAssessment } from '../types/climateTypes';
import {validateWindScreenInput, validateWindScreenHeight} from '../../contracts/windScreenInput';
import {calculateWindElevationFactor} from './windElevationFactor';
/**
 * Structural & Geotechnical Engineering Contract
 * Phase 07 Remediation — Single Source of Truth for Structural Physics & Honesty
 *
 * Background references only — not a compliance determination; legacy empirical
 * wind coefficients and site assumptions are not validated against these editions:
 * - ASCE 7-22 Chapters 26, 27, 29, 30 (Wind velocity pressure & aerodynamic coefficients)
 * - Eurocode 7 (EN 1997-1) §7.6 (Pile uplift, lateral resistance, factor of safety)
 * - Iranian National Building Code Part 6 (مبحث ۶ مقررات ملی ساختمان - بارهای وارد بر ساختمان)
 * - Iranian National Building Code Part 7 (مبحث ۷ مقررات ملی ساختمان - پی و ژئوتکنیک)
 * - FHWA-NHI-16-009 / Broms (1964) (Lateral soil equilibrium)
 */

import { type ExposureCategory, type StructuralParametersInput, type FoundationType } from '../structuralEngine';

/**
 * Standard S-1 Synthetic Structural Benchmark Fixture
 * Defined in PHASE-07-PROMPT.fa.md Section 3.
 */
export const FIXTURE_S1: StructuralParametersInput = Object.freeze({
  totalModulesCount: 140,
  moduleLengthM: 2.278,
  moduleWidthM: 1.134,
  moduleWeightKg: 28.5,
  tablesCount: 5,
  modulesPerTable: 28,
  arrayTiltDeg: 28,
  groundClearanceM: 0.9,
  basicWindSpeedKmh: 120,
  groundSnowLoadKgM2: 50,
  foundationType: 'rammed_steel_pile',
  soilType: 'dense_sand_gravel',
  soilBearingCapacityKpa: 250,
  soilInternalFrictionAngleDeg: 34,
  soilCohesionKpa: 10,
  soilDensityKnM3: 18,
  annualRainfallMm: 230,
  frostDepthCm: 30,
  seismicZoneCoefficientA: 0.35,
  elevationM: 1190,
});

/**
 * Additional Synthetic Benchmark Fixture S-2 (High wind, deeper frost, medium clay)
 * Used for C7-02 load model equality verification across varied inputs.
 */
export const FIXTURE_S2: StructuralParametersInput = Object.freeze({
  totalModulesCount: 200,
  moduleLengthM: 2.278,
  moduleWidthM: 1.134,
  moduleWeightKg: 28.5,
  tablesCount: 8,
  modulesPerTable: 25,
  arrayTiltDeg: 32,
  groundClearanceM: 1.2,
  basicWindSpeedKmh: 140,
  groundSnowLoadKgM2: 100,
  foundationType: 'rammed_steel_pile',
  soilType: 'medium_clay',
  soilBearingCapacityKpa: 180,
  soilInternalFrictionAngleDeg: 24,
  soilCohesionKpa: 35,
  soilDensityKnM3: 18.5,
  annualRainfallMm: 350,
  frostDepthCm: 50,
  seismicZoneCoefficientA: 0.30,
  elevationM: 1400,
});

/**
 * Additional Synthetic Benchmark Fixture S-3 (Low tilt, low wind, loose sand)
 * Used for C7-02 load model equality verification across varied inputs.
 */
export const FIXTURE_S3: StructuralParametersInput = Object.freeze({
  totalModulesCount: 112,
  moduleLengthM: 2.278,
  moduleWidthM: 1.134,
  moduleWeightKg: 28.5,
  tablesCount: 4,
  modulesPerTable: 28,
  arrayTiltDeg: 15,
  groundClearanceM: 0.6,
  basicWindSpeedKmh: 100,
  groundSnowLoadKgM2: 20,
  foundationType: 'rammed_steel_pile',
  soilType: 'loose_sand',
  soilBearingCapacityKpa: 140,
  soilInternalFrictionAngleDeg: 28,
  soilCohesionKpa: 10,
  soilDensityKnM3: 17.0,
  annualRainfallMm: 120,
  frostDepthCm: 15,
  seismicZoneCoefficientA: 0.25,
  elevationM: 800,
});

export type S1FixtureType = typeof FIXTURE_S1;

export interface UnifiedTableGeometryInput {
  modulesPerTable: number;
  moduleLengthM: number;
  moduleWidthM: number;
}

export interface UnifiedTableGeometryResult {
  tableLengthM: number;
  tableSlopedWidthM: number;
  tableAreaM2: number;
}

/**
 * Standard table geometry: 2 modules in portrait, with 20mm clamp spacing along length
 * and 50mm center gap along slope.
 */
export function calculateUnifiedTableGeometry(
  input: UnifiedTableGeometryInput
): UnifiedTableGeometryResult {
  const { modulesPerTable, moduleLengthM, moduleWidthM } = input;
  if (!Number.isInteger(modulesPerTable) || modulesPerTable < 1) {
    throw new RangeError(`Invalid modulesPerTable (${modulesPerTable}): must be an integer >= 1`);
  }
  if (!Number.isFinite(moduleLengthM) || moduleLengthM <= 0) {
    throw new RangeError(`Invalid moduleLengthM (${moduleLengthM}): must be positive finite`);
  }
  if (!Number.isFinite(moduleWidthM) || moduleWidthM <= 0) {
    throw new RangeError(`Invalid moduleWidthM (${moduleWidthM}): must be positive finite`);
  }

  const tableLengthM = (modulesPerTable / 2.0) * (moduleWidthM + 0.02);
  const tableSlopedWidthM = 2.0 * moduleLengthM + 0.05;
  const tableAreaM2 = tableLengthM * tableSlopedWidthM;

  return {
    tableLengthM,
    tableSlopedWidthM,
    tableAreaM2,
  };
}

export interface UnifiedWindPressureInput {
  basicWindSpeedKmh: number;
  elevationM?: number;
  exposureCategory?: ExposureCategory;
  structureHeightM?: number;
  topographicFactorKzt?: number;
  windDirectionalityKd?: number;
}

export interface UnifiedWindPressureResult {
  qzN_M2: number;     // Pa (N/m²)
  qzKnM2: number;    // kN/m²
  vMs: number;       // m/s
  kz: number;
  kzt: number;
  kd: number;
  ke: number;
}

/**
 * Calculate legacy screening Kz; no literal ASCE 7-22 table validation.
 */
export function calculateUnifiedKz(
  exposure: ExposureCategory = 'C',
  heightM?: number
): number {
  // Declared legacy screening reference height: omitted and explicit 3 m agree.
  validateWindScreenHeight(exposure, heightM);
  const z = Math.max(0.5, heightM ?? 3.0);
  let alpha: number;
  let zg: number;
  let zmin: number;

  switch (exposure) {
    case 'B':
      alpha = 7.0;
      zg = 365.76;
      zmin = 9.14;
      break;
    case 'D':
      alpha = 11.5;
      zg = 213.36;
      zmin = 2.13;
      break;
    case 'C':
    default:
      alpha = 9.5;
      zg = 274.32;
      zmin = 4.57;
      break;
  }

  const effectiveZ = Math.max(z, zmin);
  return Number((2.01 * Math.pow(effectiveZ / zg, 2.0 / alpha)).toFixed(3));
}

/**
 * Legacy ASCE-style velocity pressure q_z (Pa), with Kd included; NOT verified as ASCE 7-22 Eq. 26.10-1.
 * Single source of truth across all modules.
 *
 * q_z = 0.613 * K_z * K_zt * K_d * K_e * V^2 (Pa)
 */
export function calculateUnifiedWindPressureQz(
  input: UnifiedWindPressureInput
): UnifiedWindPressureResult {
  const {
    basicWindSpeedKmh,
    elevationM = 0,
    exposureCategory = 'C',
    structureHeightM,
    topographicFactorKzt = 1.0,
    windDirectionalityKd = 0.85,
  } = input;

  if (!Number.isFinite(basicWindSpeedKmh) || basicWindSpeedKmh < 0) {
    throw new RangeError(
      `Invalid basicWindSpeedKmh (${basicWindSpeedKmh}): wind speed must be a non-negative finite number`
    );
  }
  if (!Number.isFinite(elevationM)) {
    throw new RangeError(`Invalid elevationM (${elevationM}): elevation must be a finite number`);
  }

  const vMs = basicWindSpeedKmh / 3.6;
  validateWindScreenInput(input);
  const kz = calculateUnifiedKz(exposureCategory, structureHeightM);
  const kzt = topographicFactorKzt;
  const kd = windDirectionalityKd;

  // Ground-elevation component's published exponent is per FOOT, not per metre.
  // Kd remains included once in this explicitly legacy combined-pressure screen;
  // this field is not presented as the ASCE 7-22 velocity-pressure definition.
  const ke = calculateWindElevationFactor(elevationM);

  const qzN_M2 = 0.613 * kz * kzt * kd * ke * Math.pow(vMs, 2);
  const qzKnM2 = qzN_M2 / 1000.0;

  return {
    qzN_M2,
    qzKnM2,
    vMs,
    kz,
    kzt,
    kd,
    ke,
  };
}

/**
 * Calculates sensitivity ratio of wind pressure for a speed multiplier.
 * For multiplier 1.2, returns qz(1.2*V) / qz(V) which analytically equals 1.44.
 *
 * Strictly rejects zero or non-finite base wind speed (cannot compute ratio against zero pressure).
 */
export function calculateWindPressureSensitivity(
  baseInput: UnifiedWindPressureInput,
  multiplier: number = 1.2
): {
  baseQzPa: number;
  elevatedQzPa: number;
  ratio: number;
  elevatedSpeedKmh: number;
} {
  if (!Number.isFinite(baseInput.basicWindSpeedKmh) || baseInput.basicWindSpeedKmh <= 0) {
    throw new RangeError(
      `Invalid basicWindSpeedKmh (${baseInput.basicWindSpeedKmh}): cannot compute sensitivity ratio for non-positive or non-finite wind speed`
    );
  }
  if (!Number.isFinite(multiplier) || multiplier <= 0) {
    throw new RangeError(`Invalid multiplier (${multiplier}): multiplier must be a positive finite number`);
  }

  const base = calculateUnifiedWindPressureQz(baseInput);
  const elevatedInput: UnifiedWindPressureInput = {
    ...baseInput,
    basicWindSpeedKmh: baseInput.basicWindSpeedKmh * multiplier,
  };
  const elevated = calculateUnifiedWindPressureQz(elevatedInput);
  const ratio = elevated.qzN_M2 / base.qzN_M2;

  return {
    baseQzPa: base.qzN_M2,
    elevatedQzPa: elevated.qzN_M2,
    ratio,
    elevatedSpeedKmh: elevatedInput.basicWindSpeedKmh,
  };
}

export interface DeadLoadTableInput {
  modulesPerTable: number;
  moduleWeightKg: number;
  tableAreaM2: number;
  rackingUnitWeightKgM2?: number; // default 14.5 kg/m² for galvanized steel/aluminum
}

export interface DeadLoadTableResult {
  moduleTotalWeightPerTableKg: number;
  rackingWeightPerTableKg: number;
  deadLoadTableKg: number;
  deadLoadTableKn: number;
}

/**
 * Single source of truth for table dead load calculation.
 */
export function calculateUnifiedTableDeadLoad(
  input: DeadLoadTableInput
): DeadLoadTableResult {
  const {
    modulesPerTable,
    moduleWeightKg,
    tableAreaM2,
    rackingUnitWeightKgM2 = 14.5,
  } = input;

  if (!Number.isInteger(modulesPerTable) || modulesPerTable < 1) {
    throw new RangeError(`Invalid modulesPerTable (${modulesPerTable}): must be a positive integer >= 1`);
  }
  if (!Number.isFinite(moduleWeightKg) || moduleWeightKg <= 0) {
    throw new RangeError(`Invalid moduleWeightKg (${moduleWeightKg}): must be a positive finite number`);
  }
  if (!Number.isFinite(tableAreaM2) || tableAreaM2 <= 0) {
    throw new RangeError(`Invalid tableAreaM2 (${tableAreaM2}): must be a positive finite number`);
  }

  const moduleTotalWeightPerTableKg = modulesPerTable * moduleWeightKg;
  const rackingWeightPerTableKg = tableAreaM2 * rackingUnitWeightKgM2;
  const deadLoadTableKg = moduleTotalWeightPerTableKg + rackingWeightPerTableKg;
  const deadLoadTableKn = (deadLoadTableKg * 9.81) / 1000.0;

  return {
    moduleTotalWeightPerTableKg,
    rackingWeightPerTableKg,
    deadLoadTableKg,
    deadLoadTableKn,
  };
}

export interface LateralShearInput {
  qzN_M2: number;
  tableAreaM2: number;
  arrayTiltDeg: number;
  postsPerTable: number;
}

/**
 * Single source of truth for lateral shear demand per post.
 * Eliminates artificial hidden multipliers (e.g. * 1.2 in legacy recommendation engine).
 */
export function calculateUnifiedLateralShearPerPost(
  input: LateralShearInput
): {
  lateralWindForceTableKn: number;
  lateralShearPerPostKn: number;
} {
  const { qzN_M2, tableAreaM2, arrayTiltDeg, postsPerTable } = input;

  if (!Number.isInteger(postsPerTable) || postsPerTable < 1) {
    throw new RangeError(
      `Invalid postsPerTable (${postsPerTable}): posts count per table must be an integer >= 1`
    );
  }
  if (!Number.isFinite(arrayTiltDeg) || arrayTiltDeg < 0 || arrayTiltDeg > 90) {
    throw new RangeError(
      `Invalid arrayTiltDeg (${arrayTiltDeg}): array tilt must be a finite number between 0 and 90 degrees`
    );
  }
  if (!Number.isFinite(qzN_M2) || qzN_M2 < 0) {
    throw new RangeError(`Invalid qzN_M2 (${qzN_M2}): wind velocity pressure must be a non-negative finite number`);
  }
  if (!Number.isFinite(tableAreaM2) || tableAreaM2 <= 0) {
    throw new RangeError(`Invalid tableAreaM2 (${tableAreaM2}): table area must be a positive finite number`);
  }

  const tiltRad = (arrayTiltDeg * Math.PI) / 180.0;
  const lateralWindForceTableKn = (qzN_M2 * tableAreaM2 * Math.sin(tiltRad)) / 1000.0;
  const lateralShearPerPostKn = Number((lateralWindForceTableKn / postsPerTable).toFixed(3));

  return {
    lateralWindForceTableKn,
    lateralShearPerPostKn,
  };
}

export interface UnifiedTableLoadsInput {
  qzN_M2: number;
  groundSnowLoadKgM2: number;
  tableAreaM2: number;
  tableSlopedWidthM: number;
  groundClearanceM: number;
  arrayTiltDeg: number;
  deadLoadTableKn: number;
  postsPerTable: number;
  isRooftop?: boolean;
}

export interface UnifiedTableLoadsResult {
  cpUplift: number;
  cpDownforce: number;
  windUpliftForceKn: number;
  windDownforceKn: number;
  windOverturningMomentKnM: number;
  snowLoadTableKn: number;
  upliftPerPostKn: number;
  compressionPerPostKn: number;
  lateralWindForceTableKn: number;
  lateralShearPerPostKn: number;
}

/**
 * Unified load and reaction calculation per table and per post.
 * Single source of truth for both structuralEngine and foundationRecommendation.
 */
export function calculateUnifiedTableLoadsAndReactions(
  input: UnifiedTableLoadsInput
): UnifiedTableLoadsResult {
  const {
    qzN_M2,
    groundSnowLoadKgM2,
    tableAreaM2,
    tableSlopedWidthM,
    groundClearanceM,
    arrayTiltDeg,
    deadLoadTableKn,
    postsPerTable,
    isRooftop = false,
  } = input;

  if (!Number.isInteger(postsPerTable) || postsPerTable < 1) {
    throw new RangeError(`Invalid postsPerTable (${postsPerTable}): must be an integer >= 1`);
  }
  if (!Number.isFinite(arrayTiltDeg) || arrayTiltDeg < 0 || arrayTiltDeg > 90) {
    throw new RangeError(`Invalid arrayTiltDeg (${arrayTiltDeg}): must be between 0 and 90`);
  }
  if (!Number.isFinite(qzN_M2) || qzN_M2 < 0) {
    throw new RangeError(`Invalid qzN_M2 (${qzN_M2}): must be non-negative finite number`);
  }

  const tiltRad = (arrayTiltDeg * Math.PI) / 180.0;

  // Aerodynamic coefficients per ASCE 7-22 §29.4.3 / §29.4.4
  const cpUplift = isRooftop ? 1.45 + 0.015 * arrayTiltDeg : 1.30 + 0.012 * arrayTiltDeg;
  const cpDownforce = isRooftop ? 1.10 + 0.012 * arrayTiltDeg : 0.95 + 0.01 * arrayTiltDeg;

  const windUpliftForceKn = (qzN_M2 * cpUplift * tableAreaM2) / 1000.0;
  const windDownforceKn = (qzN_M2 * cpDownforce * tableAreaM2) / 1000.0;

  const overturningMomentArmM = (tableSlopedWidthM / 2.0) + (groundClearanceM * Math.sin(tiltRad));
  const windOverturningMomentKnM = windUpliftForceKn * overturningMomentArmM;

  // Snow load per ASCE 7-22 §7.4
  const cs = arrayTiltDeg > 30 ? Math.max(0, 1 - (arrayTiltDeg - 30) / 40) : 1.0;
  const roofSnowFactor = isRooftop ? 0.70 : 1.0;
  const snowLoadTableKg = groundSnowLoadKgM2 * roofSnowFactor * cs * tableAreaM2 * Math.cos(tiltRad);
  const snowLoadTableKn = (snowLoadTableKg * 9.81) / 1000.0;

  // Lateral shear per post
  const lateralWindForceTableKn = (qzN_M2 * tableAreaM2 * Math.sin(tiltRad)) / 1000.0;
  const lateralShearPerPostKn = Number((lateralWindForceTableKn / postsPerTable).toFixed(3));

  // Net tension (uplift) per post
  const verticalUpliftForceKn = windUpliftForceKn * Math.cos(tiltRad);
  const netUpliftPerPost = Math.max(
    0,
    (verticalUpliftForceKn - 0.9 * deadLoadTableKn) / postsPerTable +
    (windOverturningMomentKnM / ((tableSlopedWidthM * postsPerTable) / 2.0))
  );
  const upliftPerPostKn = Number(netUpliftPerPost.toFixed(3));

  // Compression per post
  const compressionPerPostKn = Number(
    ((deadLoadTableKn + 1.2 * windDownforceKn + snowLoadTableKn) / postsPerTable).toFixed(3)
  );

  return {
    cpUplift,
    cpDownforce,
    windUpliftForceKn,
    windDownforceKn,
    windOverturningMomentKnM,
    snowLoadTableKn,
    upliftPerPostKn,
    compressionPerPostKn,
    lateralWindForceTableKn,
    lateralShearPerPostKn,
  };
}

export interface GoverningPileDepthInput {
  lateralDepthM: number;
  frostDepthM: number;
  upliftRequiredDepthM: number;
  customEmbedmentDepthM?: number;
}

export interface GoverningPileDepthResult {
  depthRequiredLateralM: number;
  depthRequiredFrostM: number;
  depthRequiredUpliftM: number;
  depthGoverningCalculatedM: number;
  effectiveRecommendedDepthM: number;
  governingLimit: 'lateral' | 'frost' | 'uplift' | 'custom_insufficient' | 'custom_sufficient' | 'invalid_negative_depth';
  isDepthAdequate: boolean;
  notesFa: string;
  notesEn: string;
}

/**
 * Sizing of governing pile embedment depth:
 * L_governing = max(L_lateral, L_frost, L_uplift)
 *
 * Safety requirements:
 * 1. Required limits are NOT rounded down before comparison (e.g. 1.234m is not truncated to 1.23m).
 * 2. Non-finite or NaN depth inputs are explicitly rejected with isDepthAdequate=false.
 * 3. Negative, zero, or non-finite custom embedment depths are explicitly rejected as invalid (never declared safe).
 * 4. Custom depth less than governing depth is explicitly flagged as insufficient (never declared safe).
 */
export function calculateGoverningPileDepth(
  input: GoverningPileDepthInput
): GoverningPileDepthResult {
  const isInputValid =
    Number.isFinite(input.lateralDepthM) && input.lateralDepthM >= 0 &&
    Number.isFinite(input.frostDepthM) && input.frostDepthM >= 0 &&
    Number.isFinite(input.upliftRequiredDepthM) && input.upliftRequiredDepthM >= 0;

  if (!isInputValid) {
    return {
      depthRequiredLateralM: input.lateralDepthM,
      depthRequiredFrostM: input.frostDepthM + 1.0,
      depthRequiredUpliftM: input.upliftRequiredDepthM,
      depthGoverningCalculatedM: NaN,
      effectiveRecommendedDepthM: input.customEmbedmentDepthM ?? NaN,
      governingLimit: 'invalid_negative_depth',
      isDepthAdequate: false,
      notesFa: 'خطای بحرانی ایمنی سازه: پارامترهای عمق نامتناهی، NaN یا منفی هستند.',
      notesEn: 'CRITICAL SAFETY ERROR: Depth parameters are non-finite, NaN, or negative.',
    };
  }

  const depthRequiredLateralM = input.lateralDepthM;
  const depthRequiredFrostM = input.frostDepthM + 1.0;
  const depthRequiredUpliftM = input.upliftRequiredDepthM;

  const depthGoverningCalculatedM = Math.max(
    depthRequiredLateralM,
    depthRequiredFrostM,
    depthRequiredUpliftM
  );

  let effectiveRecommendedDepthM = depthGoverningCalculatedM;
  let isDepthAdequate = true;
  let governingLimit: GoverningPileDepthResult['governingLimit'] = 'lateral';

  if (depthGoverningCalculatedM === depthRequiredUpliftM) {
    governingLimit = 'uplift';
  } else if (depthGoverningCalculatedM === depthRequiredFrostM) {
    governingLimit = 'frost';
  } else {
    governingLimit = 'lateral';
  }

  if (input.customEmbedmentDepthM !== undefined) {
    effectiveRecommendedDepthM = input.customEmbedmentDepthM;
    if (!Number.isFinite(input.customEmbedmentDepthM) || input.customEmbedmentDepthM <= 0) {
      isDepthAdequate = false;
      governingLimit = 'invalid_negative_depth';
    } else if (input.customEmbedmentDepthM < depthGoverningCalculatedM) {
      isDepthAdequate = false;
      governingLimit = 'custom_insufficient';
    } else {
      governingLimit = 'custom_sufficient';
    }
  }

  const notesFa =
    governingLimit === 'invalid_negative_depth'
      ? `خطای بحرانی ایمنی سازه: عمق وارد شده (${effectiveRecommendedDepthM}m) نامعتبر یا غیرمثبت است.`
      : isDepthAdequate
      ? `عمق شمع (${Number(effectiveRecommendedDepthM.toFixed(3))}m) الزامات سه‌گانه جانبی (${Number(depthRequiredLateralM.toFixed(3))}m)، یخ‌زدگی (${Number(depthRequiredFrostM.toFixed(3))}m) و کشش مکش باد (${Number(depthRequiredUpliftM.toFixed(3))}m) را پوشش می‌دهد.`
      : `هشدار: عمق دستی (${Number(effectiveRecommendedDepthM.toFixed(3))}m) کمتر از حداقل حاکم محاسباتی (${Number(depthGoverningCalculatedM.toFixed(3))}m) است و ضریب اطمینان کافی را تأمین نمی‌کند.`;

  const notesEn =
    governingLimit === 'invalid_negative_depth'
      ? `CRITICAL SAFETY ERROR: Custom embedment depth (${effectiveRecommendedDepthM}m) is non-positive or invalid.`
      : isDepthAdequate
      ? `Pile embedment (${Number(effectiveRecommendedDepthM.toFixed(3))}m) satisfies lateral (${Number(depthRequiredLateralM.toFixed(3))}m), frost (${Number(depthRequiredFrostM.toFixed(3))}m), and uplift (${Number(depthRequiredUpliftM.toFixed(3))}m) governing limits.`
      : `WARNING: Custom embedment depth (${Number(effectiveRecommendedDepthM.toFixed(3))}m) is less than required governing depth (${Number(depthGoverningCalculatedM.toFixed(3))}m). Safety factor is insufficient.`;

  return {
    depthRequiredLateralM,
    depthRequiredFrostM,
    depthRequiredUpliftM,
    depthGoverningCalculatedM,
    effectiveRecommendedDepthM,
    governingLimit,
    isDepthAdequate,
    notesFa,
    notesEn,
  };
}

export type AssessmentStatus = 'assessed' | 'unassessed' | 'partially_assessed';

export interface UnassessedDisclosures {
  rooftopAnchorStatus: AssessmentStatus;
  shedPurlinClampStatus: AssessmentStatus;
  seismicVerificationStatus: AssessmentStatus;
  cornerEdgeVortexStatus: AssessmentStatus;
  loadCombinationsStatus: AssessmentStatus;
  disclaimerFa: string;
  disclaimerEn: string;
}

/**
 * Disclosures for structural modes that lack sufficient site-specific data or engineering methods.
 * Conforms to Rule H-08, DoD-05, and C7-04.
 */
export function getStructuralHonestyDisclosures(): UnassessedDisclosures {
  return {
    rooftopAnchorStatus: 'unassessed',
    shedPurlinClampStatus: 'unassessed',
    seismicVerificationStatus: 'unassessed',
    cornerEdgeVortexStatus: 'unassessed',
    loadCombinationsStatus: 'partially_assessed',
    disclaimerFa:
      'توجه مهم مهندسی: ارزیابی سازه و فونداسیون در سطح غربالگری اولیه (Preliminary Screening) است. اتصالات مهاری سقف، ظرفیت پرلین‌های سوله، اثرات گردابه‌ای گوشه/لبه و تحلیل دینامیکی زلزله ارزیابی‌نشده (Unassessed) هستند و نیازمند بررسی نقشه‌های چون‌ساخت و تأیید مهندس محاسب ذی‌صلاح می‌باشند.',
    disclaimerEn:
      'CRITICAL ENGINEERING NOTICE: Structural checks are limited to preliminary screening. Rooftop concrete anchors, shed purlin gauge capacity, edge/corner aerodynamic vortices, and dynamic seismic analysis are UNASSESSED and require site pullout tests and licensed professional engineer verification.',
  };
}

export const DEFAULT_GROUND_CLEARANCE_M = 0.8;
export const DEFAULT_MODULES_PER_TABLE = 28;

export function resolveFoundationType(
  foundationType?: string | null,
  installationEnvironment?: string | null,
  soilType?: string | null
): FoundationType {
  if (foundationType) return foundationType as FoundationType;
  if (installationEnvironment === 'industrial_shed') return 'shed_roof_clamp_rail';
  if (installationEnvironment === 'rooftop_flat_concrete') return 'rooftop_ballasted_block';
  if (soilType === 'rocky_limestone') return 'pre_drilled_grouted_pile';
  return 'rammed_steel_pile';
}

export function evaluateEffectiveStructuralSnapshot(
  snapshot: StructuralSnapshot | null,
  currentInputHash: string
): StructuralSnapshot | null {
  if (!snapshot) return null;
  const isStale = snapshot.inputHash !== currentInputHash;
  const qualified = qualifyStructuralSnapshot(snapshot);
  return { ...qualified, isStale: snapshot.isStale || isStale };
}

/** Read-time qualification does not rewrite the raw historical snapshot. */
export function qualifyStructuralSnapshot(snapshot: StructuralSnapshot): StructuralSnapshot {
  // Anchor design has no supported assessment even in a historical snapshot.
  switch (snapshot.foundationType) {
    case 'rooftop_anchor_bolted':
      return { ...snapshot, foundationEvidence: assessFoundationEvidence(snapshot.foundationType), isStructurallySafe: false, assessmentStatus: 'unassessed' };
    case 'rooftop_ballasted_block':
    case 'shed_roof_clamp_rail':
      return { ...snapshot, foundationEvidence: assessFoundationEvidence(snapshot.foundationType) };
  }
  return {
    ...snapshot,
    foundationEvidence: assessFoundationEvidence(snapshot.foundationType),
    soilStrengthAssessment: unassessedSoilStrength(snapshot.soilStrengthAssessment?.reason ?? 'legacy_snapshot'),
    legacyScreenPassed: snapshot.legacyScreenPassed ?? snapshot.isStructurallySafe,
    legacyBearingScreenPassed: snapshot.legacyBearingScreenPassed ?? snapshot.isBearingCapacitySafe,
    isStructurallySafe: false,
    isBearingCapacitySafe: false,
    assessmentStatus: 'unassessed',
    safetyReasonEn: '[UNASSESSED] Qualified site soil strength is unavailable. Legacy values are diagnostic only.',
    safetyReasonFa: '[ارزیابی‌نشده] مقاومت معتبر خاک ساختگاه موجود نیست؛ مقادیر قدیمی فقط تشخیصی‌اند.',
  };
}

export interface StructuralInputHashParams {
  soilStrengthAssessment?: SoilStrengthAssessment;
  cityId: string;
  // Legacy callers may lack coordinates. Those snapshots cannot match a current
  // UI hash that includes them, so they are stale until recalculated.
  latitude?: number | null;
  longitude?: number | null;
  moduleId?: string | null;
  moduleOrigin?: string | null;
  moduleLengthM?: number | null;
  moduleWidthM?: number | null;
  moduleWeightKg?: number | null;
  totalModulesCount: number;
  arrayTiltDeg: number;
  foundationType: string;
  basicWindSpeedKmh: number;
  groundSnowLoadKgM2: number;
  groundClearanceM: number;
  soilType: string;
  frostDepthCm: number;
  soilBearingCapacityKpa?: number | null;
  soilInternalFrictionAngleDeg?: number | null;
  soilCohesionKpa?: number | null;
  soilDensityKnM3?: number | null;
  seismicZoneCoefficientA?: number | null;
  customEmbedmentDepthM?: number | null;
  customPostsPerTable?: number | null;
  installationEnvironment?: string | null;
  elevationM?: number | null;
  modulesPerTable?: number | null;
}

/**
 * Computes canonical input hash covering all structural & foundation design variables.
 * Shared between StructuralFoundationTab, App, OfficialReportModal, and verification harness.
 */
export function computeStructuralInputHash(params: StructuralInputHashParams): string {
  return [
    soilStrengthAssessmentToken(params.soilStrengthAssessment),
    params.cityId,
    params.latitude ?? 'legacy-no-latitude',
    params.longitude ?? 'legacy-no-longitude',
    params.moduleId ?? 'legacy-no-module-id',
    params.moduleOrigin ?? 'legacy-origin-unknown',
    params.moduleLengthM ?? 'unassessed-length',
    params.moduleWidthM ?? 'unassessed-width',
    params.moduleWeightKg ?? 'unassessed-weight',
    params.totalModulesCount,
    params.arrayTiltDeg,
    params.foundationType,
    params.basicWindSpeedKmh,
    params.groundSnowLoadKgM2,
    params.groundClearanceM,
    params.soilType,
    params.frostDepthCm,
    params.soilBearingCapacityKpa ?? 'default',
    params.soilInternalFrictionAngleDeg ?? 'default',
    params.soilCohesionKpa ?? 'default',
    params.soilDensityKnM3 ?? 'default',
    params.seismicZoneCoefficientA ?? 'default',
    params.customEmbedmentDepthM ?? 'null',
    params.customPostsPerTable ?? 'null',
    params.installationEnvironment ?? 'ground_mount',
    params.elevationM ?? 0,
    params.modulesPerTable ?? 28,
  ].join('_');
}

/**
 * Structural Tab Calculation Snapshot.
 * Carries exact state from StructuralFoundationTab to OfficialReportModal.
 * When absent or inputs change without recalculating, status is 'unavailable' or 'isStale: true'.
 */
export interface StructuralSnapshot {
  foundationEvidence?: FoundationEvidenceAssessment;
  soilStrengthAssessment?: SoilStrengthAssessment;
  legacyScreenPassed?: boolean;
  legacyBearingScreenPassed?: boolean;
  snapshotId: string;
  calculatedAtCommit?: string;
  timestampMs: number;
  inputHash: string;
  moduleId?: string;
  moduleOrigin?: string;
  isAvailable: boolean;
  isStale: boolean;
  foundationType: string;
  foundationNameFa: string;
  foundationNameEn: string;
  bromsPileSection: string;
  totalTablesCount: number;
  totalPostsCount: number;
  postsPerTable: number;
  modulesPerTable?: number;
  moduleLengthM?: number;
  moduleWidthM?: number;
  moduleWeightKg?: number;
  tableAreaM2: number;
  qzPa: number;
  qzKnM2: number;
  deadLoadTableKn: number;
  windUpliftForceKn: number;
  windDownforceKn: number;
  windOverturningMomentKnM: number;
  snowLoadTableKn: number;
  lateralShearPerPostKn: number;
  upliftPerPostKn: number;
  compressionPerPostKn: number;
  recommendedDepthM: number;
  minDepthForFrostM: number;
  frostDepthCm: number;
  appliedPostBearingPressureKpa: number;
  allowableSoilBearingKpa: number;
  upliftCapacityPerPostKn: number;
  upliftCapacityProvenance?: 'user_supplied' | 'nominal_assumed' | 'calculated_soil' | 'invalid_input';
  assumedGroutBondKpa?: number;
  concreteVolumeTotalM3?: number;
  steelRebarWeightTotalKg?: number;
  governingLimit: string;
  fosUplift: number;
  fosLateral: number;
  fosOverturning: number;
  fosSliding: number;
  fosBearing: number;
  isBearingCapacitySafe: boolean;
  isFrostDepthRespected: boolean;
  isStructurallySafe: boolean;
  isScreeningPreliminary: boolean;
  assessmentStatus: AssessmentStatus;
  disclosures: UnassessedDisclosures;
  safetyReasonFa: string;
  safetyReasonEn: string;
}

/**
 * Generates a deterministic structural snapshot from analysis results and input hash.
 */
export function createStructuralSnapshot(
  result: {
    soilStrengthAssessment?: SoilStrengthAssessment;
    legacyScreenPassed?: boolean;
    legacyBearingScreenPassed?: boolean;
    foundationNameFa: string;
    foundationNameEn: string;
    bromsPileSection: string;
    totalTablesCount: number;
    totalPostsCount: number;
    postsPerTable: number;
    modulesPerTable?: number;
    tableAreaM2: number;
    velocityWindPressureQzN_M2: number;
    deadLoadTableKn: number;
    windUpliftForceKn: number;
    windDownforceKn: number;
    windOverturningMomentKnM: number;
    snowLoadTableKn: number;
    lateralShearPerPostKn: number;
    upliftPerPostKn: number;
    compressionPerPostKn: number;
    recommendedDepthM: number;
    minDepthForFrostM: number;
    frostDepthCm: number;
    concreteVolumeTotalM3?: number;
    steelRebarWeightTotalKg?: number;
    appliedPostBearingPressureKpa: number;
    allowableSoilBearingKpa: number;
    upliftCapacityPerPostKn: number;
    upliftCapacityProvenance?: 'user_supplied' | 'nominal_assumed' | 'calculated_soil' | 'invalid_input';
    assumedGroutBondKpa?: number;
    fosUplift: number;
    fosLateral: number;
    fosOverturning: number;
    fosSliding: number;
    fosBearing: number;
    isBearingCapacitySafe: boolean;
    isFrostDepthRespected: boolean;
    isStructurallySafe: boolean;
    safetyReasonFa: string;
    safetyReasonEn: string;
  },
  foundationType: string,
  inputHash: string,
  isStale: boolean = false,
  moduleSpecification?: { id?: string; origin?: string; lengthM?: number; widthM?: number; weightKg?: number }
): StructuralSnapshot {
  const disclosures = getStructuralHonestyDisclosures();
  const isRooftopAnchor = foundationType === 'rooftop_anchor_bolted';
  const soilStrengthRequired = foundationRequiresSoilStrength(foundationType);
  const assessmentStatus: AssessmentStatus = isRooftopAnchor || soilStrengthRequired ? 'unassessed' : 'assessed';

  return {
    foundationEvidence: assessFoundationEvidence(foundationType),
    soilStrengthAssessment: unassessedSoilStrength(result.soilStrengthAssessment?.reason ?? 'legacy_snapshot'),
    legacyScreenPassed: result.legacyScreenPassed ?? result.isStructurallySafe,
    legacyBearingScreenPassed: result.legacyBearingScreenPassed ?? result.isBearingCapacitySafe,
    snapshotId: `SNAP-STR-${inputHash.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`,
    timestampMs: 0,
    inputHash,
    moduleId: moduleSpecification?.id,
    moduleOrigin: moduleSpecification?.origin,
    isAvailable: true,
    isStale,
    foundationType,
    foundationNameFa: result.foundationNameFa,
    foundationNameEn: result.foundationNameEn,
    bromsPileSection: result.bromsPileSection,
    totalTablesCount: result.totalTablesCount,
    totalPostsCount: result.totalPostsCount,
    postsPerTable: result.postsPerTable,
    modulesPerTable: result.modulesPerTable,
    moduleLengthM: moduleSpecification?.lengthM,
    moduleWidthM: moduleSpecification?.widthM,
    moduleWeightKg: moduleSpecification?.weightKg,
    tableAreaM2: result.tableAreaM2,
    qzPa: result.velocityWindPressureQzN_M2,
    qzKnM2: Number((result.velocityWindPressureQzN_M2 / 1000).toFixed(3)),
    deadLoadTableKn: result.deadLoadTableKn,
    windUpliftForceKn: result.windUpliftForceKn,
    windDownforceKn: result.windDownforceKn,
    windOverturningMomentKnM: result.windOverturningMomentKnM,
    snowLoadTableKn: result.snowLoadTableKn,
    lateralShearPerPostKn: result.lateralShearPerPostKn,
    upliftPerPostKn: result.upliftPerPostKn,
    compressionPerPostKn: result.compressionPerPostKn,
    recommendedDepthM: result.recommendedDepthM,
    minDepthForFrostM: result.minDepthForFrostM,
    frostDepthCm: result.frostDepthCm,
    appliedPostBearingPressureKpa: result.appliedPostBearingPressureKpa,
    allowableSoilBearingKpa: result.allowableSoilBearingKpa,
    upliftCapacityPerPostKn: result.upliftCapacityPerPostKn,
    upliftCapacityProvenance: result.upliftCapacityProvenance,
    assumedGroutBondKpa: result.assumedGroutBondKpa,
    concreteVolumeTotalM3: result.concreteVolumeTotalM3,
    steelRebarWeightTotalKg: result.steelRebarWeightTotalKg,
    governingLimit: 'governing_depth_verified',
    fosUplift: result.fosUplift,
    fosLateral: result.fosLateral,
    fosOverturning: result.fosOverturning,
    fosSliding: result.fosSliding,
    fosBearing: result.fosBearing,
    isBearingCapacitySafe: soilStrengthRequired ? false : result.isBearingCapacitySafe,
    isFrostDepthRespected: result.isFrostDepthRespected,
    isStructurallySafe: isRooftopAnchor || soilStrengthRequired ? false : result.isStructurallySafe,
    isScreeningPreliminary: true,
    assessmentStatus,
    disclosures,
    safetyReasonFa: result.safetyReasonFa,
    safetyReasonEn: result.safetyReasonEn,
  };
}

export type StructuralSheetRow = [string, string | number, string, string];

/** The model includes the weight-only overturning check in its verdict only for these foundations. */
export function isWeightOnlyOverturningApplicable(foundationType: string): boolean {
  return foundationType === 'rooftop_ballasted_block' ||
    foundationType === 'surface_ballasted_block' || foundationType === 'concrete_pier';
}

/**
 * Generates official Excel export rows from a StructuralSnapshot.
 * Shared between OfficialReportModal and verify-phase07 harness to guarantee zero divergence.
 */
export function exportStructuralSheetRows(
  rawSnapshot: StructuralSnapshot | null,
  isEn: boolean = false
): StructuralSheetRow[] {
  const snapshot = rawSnapshot ? qualifyStructuralSnapshot(rawSnapshot) : null;
  if (!snapshot || !snapshot.isAvailable) {
    return [
      ['PRELIMINARY STRUCTURAL SCREENING — NOT CODE CERTIFIED', '', '', ''],
      ['Design Certification', 'NOT CERTIFIED', '-', 'Assumed soil/hazards and empirical wind coefficients; site evidence and licensed review required'],
      ['Parameter', 'Calculated Value', 'Design Unit', 'Design Standard / Limit'],
      ['Structural Analysis Status', 'UNAVAILABLE', '-', 'Run calculation in Structural & Foundation Tab'],
      ['Structural Assessment', 'UNASSESSED', '-', 'No current valid snapshot; provide valid selected-module dimensions and mass, then recalculate.'],
      ['Velocity Wind Pressure (qz)', 'UNAVAILABLE', 'N/m²', 'Legacy qz incl. Kd; ASCE 7-22 compliance unverified'],
      ['Wind Uplift Force per Table', 'UNAVAILABLE', 'kN', 'ASCE 7-22 §27.3 Net Uplift'],
      ['Wind Downforce per Table', 'UNAVAILABLE', 'kN', 'ASCE 7-22 §27.3 Net Downforce'],
      ['Overturning Moment per Table', 'UNAVAILABLE', 'kN·m', 'Derived arm (W/2 + h*sin beta)'],
      ['Factored Snow Load per Table', 'UNAVAILABLE', 'kN', 'INBC 6 / ASCE 7-22 §7.4'],
      ['Foundation Technology', 'UNAVAILABLE', '-', 'Eurocode 7 EN 1997-1'],
      ['Pile Profile Section', 'UNAVAILABLE', '-', 'Broms (1964) / ASTM A123'],
      ['Embedment Depth in Ground', 'UNAVAILABLE', 'm', 'Frost + Uplift + Lateral Governing'],
      ['Total Mounting Tables', 'UNAVAILABLE', 'tables', 'Plant-wide count'],
      ['Total Piles Count', 'UNAVAILABLE', 'posts', 'Plant-wide structural posts'],
      ['Applied Post Bearing Pressure', 'UNAVAILABLE', 'kPa', 'Allowable qa check'],
      ['Ultimate Skin-Friction Uplift (T_ult)', 'UNAVAILABLE', 'kN/post', 'Burland-Meyerhof Beta Method'],
      ['Uplift Safety Factor (FoS_uplift)', 'UNAVAILABLE', '-', 'Required >= 2.0 (Eurocode 7)'],
      ['Broms Lateral Safety Factor (FoS_lateral)', 'UNAVAILABLE', '-', 'Required >= 1.5 (Broms 1964)'],
      ['Overturning Safety Factor (FoS_overturning)', 'UNAVAILABLE', '-', 'Required >= 1.5 (ASCE 7-22)'],
      ['Structural Safety Compliance', 'UNAVAILABLE', '-', 'Recalculation in Structural Tab Required'],
    ];
  }

  if (snapshot.isStale) {
    return [
      ['PRELIMINARY STRUCTURAL SCREENING — NOT CODE CERTIFIED', '', '', ''],
      ['Design Certification', 'NOT CERTIFIED', '-', 'Assumed soil/hazards and empirical wind coefficients; site evidence and licensed review required'],
      ['Parameter', 'Calculated Value', 'Design Unit', 'Design Standard / Limit'],
      ['Structural Analysis Status', 'STALE — Inputs Modified', '-', 'Recalculation in Structural Tab Required'],
      ['Structural Assessment', 'UNASSESSED', '-', 'The snapshot is stale; provide valid current inputs and recalculate.'],
      ['Velocity Wind Pressure (qz)', 'STALE', 'N/m²', 'Legacy qz incl. Kd; unverified (Recalculation Required)'],
      ['Wind Uplift Force per Table', 'STALE', 'kN', 'ASCE 7-22 §27.3 Net Uplift (Recalculation Required)'],
      ['Wind Downforce per Table', 'STALE', 'kN', 'ASCE 7-22 §27.3 Net Downforce (Recalculation Required)'],
      ['Overturning Moment per Table', 'STALE', 'kN·m', 'Derived arm (Recalculation Required)'],
      ['Factored Snow Load per Table', 'STALE', 'kN', 'INBC 6 / ASCE 7-22 §7.4 (Recalculation Required)'],
      ['Foundation Technology', 'STALE', '-', 'Eurocode 7 EN 1997-1 (Recalculation Required)'],
      ['Pile Profile Section', 'STALE', '-', 'Broms (1964) / ASTM A123 (Recalculation Required)'],
      ['Embedment Depth in Ground', 'STALE', 'm', 'Frost + Uplift + Lateral Governing (Recalculation Required)'],
      ['Total Mounting Tables', 'STALE', 'tables', 'Recalculation in Structural Tab Required'],
      ['Total Piles Count', 'STALE', 'posts', 'Plant-wide structural posts (Recalculation Required)'],
      ['Applied Post Bearing Pressure', 'STALE', 'kPa', 'Allowable qa check (Recalculation Required)'],
      ['Ultimate Skin-Friction Uplift (T_ult)', 'STALE', 'kN/post', 'Burland-Meyerhof Beta Method (Recalculation Required)'],
      ['Uplift Safety Factor (FoS_uplift)', 'STALE', '-', 'Required >= 2.0 (Recalculation Required)'],
      ['Broms Lateral Safety Factor (FoS_lateral)', 'STALE', '-', 'Required >= 1.5 (Recalculation Required)'],
      ['Overturning Safety Factor (FoS_overturning)', 'STALE', '-', 'Required >= 1.5 (Recalculation Required)'],
      ['Structural Safety Compliance', 'STALE — RECALCULATION REQUIRED', '-', 'Project parameters modified after calculation'],
    ];
  }

  const complianceStatus = snapshot.isStructurallySafe
    ? 'SCREENING PASS (Preliminary — Unassessed Modes Excluded)'
    : 'ACTION REQUIRED / UNASSESSED';

  const complianceStandard =
    'INBC 6 / ASCE 7-22 Preliminary Screening Only (Edge vortices & dynamic seismic unassessed)';

  let upliftParamLabel = 'Ultimate Skin-Friction Uplift (T_ult)';
  let upliftStandard = 'Burland-Meyerhof Beta Method';
  let fosUpliftStandard = 'Required >= 2.0 (Eurocode 7)';
  let upliftVal: string | number = snapshot.upliftCapacityPerPostKn;
  let fosUpliftVal: string | number = snapshot.fosUplift;

  if (snapshot.foundationType === 'pre_drilled_grouted_pile') {
    if (snapshot.upliftCapacityProvenance === 'nominal_assumed') {
      upliftParamLabel = 'Pre-Drilled Grout Bond Uplift (T_assumed - UNASSESSED)';
      upliftStandard = `FHWA-NHI-05-039 Nominal Assumption (τ_bond=${snapshot.assumedGroutBondKpa ?? 1500} kPa; Unverified — Pullout Test Required)`;
      fosUpliftStandard = 'UNASSESSED (FoS >= 2.0 required with site pullout test)';
    } else if (snapshot.upliftCapacityProvenance === 'user_supplied') {
      upliftParamLabel = 'Pre-Drilled Grout Uplift Capacity (T_input - Screening)';
      upliftStandard = 'User-Supplied Input for Screening (Field Pullout Verification Required)';
      fosUpliftStandard = 'Screening FoS >= 2.0 (Field Verification Required)';
    } else if (snapshot.upliftCapacityProvenance === 'invalid_input') {
      upliftParamLabel = 'Pre-Drilled Grout Uplift Capacity (INVALID INPUT)';
      upliftStandard = 'Input must be a positive finite number';
      upliftVal = 'INVALID';
      fosUpliftVal = 'INVALID';
      fosUpliftStandard = 'FAILED (Invalid Input)';
    } else {
      upliftParamLabel = 'Pre-Drilled Grout Bond Uplift (T_ult)';
      upliftStandard = 'FHWA-NHI-05-039 / Eurocode 7';
    }
  } else if (snapshot.upliftCapacityProvenance === 'invalid_input') {
    upliftParamLabel = 'Pile Uplift Capacity (INVALID INPUT)';
    upliftStandard = 'Input must be a positive finite number';
    upliftVal = 'INVALID';
    fosUpliftVal = 'INVALID';
    fosUpliftStandard = 'FAILED (Invalid Input)';
  } else if (!snapshot.isStructurallySafe && !snapshot.isFrostDepthRespected) {
    fosUpliftStandard = 'Eurocode 7 (Unassessed / Frost Inadequate)';
  }

  return [
    ['PRELIMINARY STRUCTURAL SCREENING — NOT CODE CERTIFIED', '', '', ''],
    ['Design Certification', 'NOT CERTIFIED', '-', 'Assumed soil/hazards and empirical wind coefficients; site evidence and licensed review required'],
    ['Parameter', 'Calculated Value', 'Design Unit', 'Design Standard / Limit'],
    ['Structural Analysis Status', 'SYNCHRONIZED', '-', 'Live Structural Tab Snapshot'],
    ['Frost Design Assessment', assessFoundationEvidence(snapshot.foundationType).frost.status.toUpperCase(), '-', 'Qualified minimum embedment: null. Legacy frost allowance is not a validated heave policy'],
    ['Broms Design Assessment', assessFoundationEvidence(snapshot.foundationType).lateralPile.status.toUpperCase(), '-', 'Qualified embedment: null. Head restraint, failure regime, groundwater and section applicability not established'],
    ['Qualified Soil Strength', foundationRequiresSoilStrength(snapshot.foundationType) ? 'UNASSESSED' : 'NOT APPLICABLE', '-', 'Design strength values: null; numeric legacy strengths are diagnostic only'],
    ['Selected PV Module Catalog ID', snapshot.moduleId ?? 'LEGACY / NO ID', '-', snapshot.moduleOrigin ?? 'Origin unverified; exact input dimensions/mass retained in snapshot'],
    ['Structural Input Hash', snapshot.inputHash, '-', 'Includes selected module ID/origin, dimensions, and mass'],
    ['Selected PV Module Length', snapshot.moduleLengthM ?? 'UNASSESSED', 'm', 'Selected catalog/user module specification'],
    ['Selected PV Module Width', snapshot.moduleWidthM ?? 'UNASSESSED', 'm', 'Selected catalog/user module specification'],
    ['Selected PV Module Mass', snapshot.moduleWeightKg ?? 'UNASSESSED', 'kg/module', 'Selected catalog/user module specification'],
    ['Velocity Wind Pressure (qz)', snapshot.qzPa, 'N/m²', 'Legacy qz incl. Kd; ASCE 7-22 compliance unverified'],
    ['Wind Uplift Force per Table', snapshot.windUpliftForceKn, 'kN', 'ASCE 7-22 §27.3 Net Uplift'],
    ['Wind Downforce per Table', snapshot.windDownforceKn, 'kN', 'ASCE 7-22 §27.3 Net Downforce'],
    ['Overturning Moment per Table', snapshot.windOverturningMomentKnM, 'kN·m', 'Derived arm (W/2 + h*sin beta)'],
    ['Factored Snow Load per Table', snapshot.snowLoadTableKn, 'kN', 'INBC 6 / ASCE 7-22 §7.4'],
    ['Foundation Technology', isEn ? snapshot.foundationNameEn : snapshot.foundationNameFa, '-', 'Eurocode 7 EN 1997-1'],
    ['Pile Profile Section', snapshot.bromsPileSection, '-', 'Broms (1964) / ASTM A123'],
    ['Embedment Depth in Ground', snapshot.recommendedDepthM, 'm', `DIAGNOSTIC ONLY: legacy frost + 1.0m rule (${snapshot.minDepthForFrostM}m); qualified minimum embedment is null`],
    ['Total Mounting Tables', snapshot.totalTablesCount, 'tables', `${snapshot.postsPerTable} posts per table`],
    ['Total Piles Count', snapshot.totalPostsCount, 'posts', 'Plant-wide structural posts'],
    ['Applied Post Bearing Pressure', snapshot.appliedPostBearingPressureKpa, 'kPa', `Diagnostic qa input = ${snapshot.allowableSoilBearingKpa} kPa; design strength UNASSESSED`],
    [upliftParamLabel, upliftVal, 'kN/post', upliftStandard],
    ['Uplift Safety Factor (FoS_uplift)', fosUpliftVal, '-', fosUpliftStandard],
    ['Broms Lateral Safety Factor (FoS_lateral)', snapshot.fosLateral, '-', 'Required >= 1.5 (Broms 1964)'],
    ['Weight-only Overturning Safety Factor (FoS_overturning)', snapshot.fosOverturning, '-',
      isWeightOnlyOverturningApplicable(snapshot.foundationType)
        ? 'Screening criterion >= 1.5; code basis unverified'
        : 'DIAGNOSTIC ONLY — not included in this foundation type’s screening criterion; anchorage is not represented'],
    ['Structural Safety Compliance', complianceStatus, '-', complianceStandard],
  ];
}
