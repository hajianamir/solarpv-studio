/**
 * Salt Corrosion, Coastal Salinity & Site Drainage Engine
 * Internal shoreline-distance and drainage screening heuristics only.
 * Distance alone cannot establish an ISO 9223 atmospheric corrosivity category:
 * first-year metal loss or applicable pollutant/time-of-wetness evidence is absent.
 * C1..C5 keys are retained compatibility assumptions; protective design is withheld,
 * not classified exposure, certified protective design or field durability.
 */

import { ExternalDataGateway } from '../dataGateway/externalDataGateway';
import type { SiteDrainageCondition, SoilClassification } from '../types/climateTypes';
import { COASTLINE_ANCHOR_NODES, estimateGeodesicDistanceToCoastKm } from './coastlineModel';

export { COASTLINE_ANCHOR_NODES, estimateGeodesicDistanceToCoastKm };

/** @deprecated Legacy internal band key, not an ISO-classified atmosphere. */
export type Iso9223Category = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';

/** @deprecated Legacy recipe shape; distance-only screening no longer issues recipes. */
export interface ProtectiveCoatingRecommendation {
  hdgThicknessMicrons: number; // e.g. 55, 65, 80, 100, 120 µm
  hdgStandard: string;        // ISO 1461
  coatingSystemEn: string;
  coatingSystemFa: string;
  fastenersGradeEn: string;
  fastenersGradeFa: string;
  enclosureRating: string;    // IP54, IP65, IP66 / NEMA 4X
  inspectionIntervalMonths: number;
}

export interface SiteDrainageAssessment {
  assessmentStatus: 'unassessed_screening_only';
  inputProvenance: Record<'drainageCondition' | 'groundwaterDepthM' | 'annualRainfallMm' | 'soilClassification', 'supplied_unverified' | 'default_assumption'>;
  drainageCondition: SiteDrainageCondition;
  drainageConditionLabelEn: string;
  drainageConditionLabelFa: string;
  groundwaterDepthM: number;
  waterTableRisk: 'low' | 'moderate' | 'high';
  waterTableRiskLabelEn: string;
  waterTableRiskLabelFa: string;
  submergedSoilRisk: boolean;
  engineeringRecommendationsEn: string[];
  engineeringRecommendationsFa: string[];
}

export interface SaltCorrosionInput {
  latitude: number;
  longitude: number;
  /** Distance to nearest open sea / ocean shoreline in km. When omitted and resolveDistance is true, computed geodesically. */
  distanceToSeaKm?: number;
  /** When true and distance omitted, resolve via geodesic coastline model or reverse geocode. */
  resolveDistance?: boolean;
  /** Site surface drainage condition */
  drainageCondition?: SiteDrainageCondition;
  /** Depth to groundwater table in meters (GWL) */
  groundwaterDepthM?: number;
  /** Soil classification for drainage interaction */
  soilClassification?: SoilClassification;
  /** Annual rainfall for stormwater runoff check */
  annualRainfallMm?: number;
}

export interface SaltCorrosionOutput {
  siteName: string;
  latitude: number;
  longitude: number;
  distanceToSeaKm: number;
  /** @deprecated Internal distance band only, never an assessed ISO category. */
  iso9223Category: Iso9223Category;
  classificationPolicy: 'internal_shoreline_distance_screen_v1';
  iso9223Assessment: 'not_assessed';
  categoryLabel: string;
  categoryLabelFa: string;
  corrosionRisk: string;
  corrosionRiskFa: string;
  // Equipment derating
  moduleDeratePct: number;
  inverterDeratePct: number;
  structureDeratePct: number;
  maintenanceOpexAdderPct: number;
  durabilityNote: string;
  durabilityNoteFa: string;
  traceId: string;
  source: 'osm_nominatim' | 'user_entry' | 'geodesic_model';
  /** No protective design can be selected from distance alone. */
  coatingRecommendation: null;
  drainageAssessment: SiteDrainageAssessment;
}

/**
 * Internal distance bands, not ISO thresholds. Deprecated export name retained.
 */
export const ISO9223_BANDS: Array<{ maxKm: number; category: Iso9223Category }> = [
  { maxKm: 1.0, category: 'C5' },
  { maxKm: 3.0, category: 'C4' },
  { maxKm: 10.0, category: 'C3' },
  { maxKm: 50.0, category: 'C2' },
  { maxKm: Infinity, category: 'C1' },
];

export const CATEGORY_META: Record<
  Iso9223Category,
  {
    label: string;
    labelFa: string;
    risk: string;
    riskFa: string;
    module: number;
    inverter: number;
    structure: number;
    maintenance: number;
    note: string;
    noteFa: string;
    coating: null;
  }
> = {
  C1: {
    label: 'Internal distance band C1 (ISO unassessed)',
    labelFa: 'باند داخلی فاصله C1 (ISO ارزیابی نشده)',
    risk: 'Distance-only screening band C1; atmospheric corrosivity and protective design not assessed',
    riskFa: 'باند داخلی فاصله C1؛ خورندگی اتمسفری و طراحی حفاظت ارزیابی نشده است',
    module: 0.0,
    inverter: 0.0,
    structure: 0.0,
    maintenance: 0.0,
    note: 'Obtain site-specific exposure evidence and qualified engineering verification before selecting coatings, fasteners, enclosures or inspection intervals. Distance alone establishes no material suitability or service life.',
    noteFa: 'پیش از انتخاب پوشش، اتصالات، محفظه یا دوره بازرسی، شواهد محیطی ویژه سایت و تأیید مهندسی لازم است. فاصله به تنهایی مناسب بودن مصالح یا عمر مفید را تعیین نمی‌کند.',
    coating: null,
  },
  C2: {
    label: 'Internal distance band C2 (ISO unassessed)',
    labelFa: 'باند داخلی فاصله C2 (ISO ارزیابی نشده)',
    risk: 'Distance-only screening band C2; atmospheric corrosivity and protective design not assessed',
    riskFa: 'باند داخلی فاصله C2؛ خورندگی اتمسفری و طراحی حفاظت ارزیابی نشده است',
    module: 0.3,
    inverter: 0.2,
    structure: 0.0,
    maintenance: 2.0,
    note: 'Obtain site-specific exposure evidence and qualified engineering verification before selecting coatings, fasteners, enclosures or inspection intervals. Distance alone establishes no material suitability or service life.',
    noteFa: 'پیش از انتخاب پوشش، اتصالات، محفظه یا دوره بازرسی، شواهد محیطی ویژه سایت و تأیید مهندسی لازم است. فاصله به تنهایی مناسب بودن مصالح یا عمر مفید را تعیین نمی‌کند.',
    coating: null,
  },
  C3: {
    label: 'Internal distance band C3 (ISO unassessed)',
    labelFa: 'باند داخلی فاصله C3 (ISO ارزیابی نشده)',
    risk: 'Distance-only screening band C3; atmospheric corrosivity and protective design not assessed',
    riskFa: 'باند داخلی فاصله C3؛ خورندگی اتمسفری و طراحی حفاظت ارزیابی نشده است',
    module: 0.7,
    inverter: 0.5,
    structure: 0.3,
    maintenance: 5.0,
    note: 'Obtain site-specific exposure evidence and qualified engineering verification before selecting coatings, fasteners, enclosures or inspection intervals. Distance alone establishes no material suitability or service life.',
    noteFa: 'پیش از انتخاب پوشش، اتصالات، محفظه یا دوره بازرسی، شواهد محیطی ویژه سایت و تأیید مهندسی لازم است. فاصله به تنهایی مناسب بودن مصالح یا عمر مفید را تعیین نمی‌کند.',
    coating: null,
  },
  C4: {
    label: 'Internal distance band C4 (ISO unassessed)',
    labelFa: 'باند داخلی فاصله C4 (ISO ارزیابی نشده)',
    risk: 'Distance-only screening band C4; atmospheric corrosivity and protective design not assessed',
    riskFa: 'باند داخلی فاصله C4؛ خورندگی اتمسفری و طراحی حفاظت ارزیابی نشده است',
    module: 1.2,
    inverter: 0.8,
    structure: 0.8,
    maintenance: 10.0,
    note: 'Obtain site-specific exposure evidence and qualified engineering verification before selecting coatings, fasteners, enclosures or inspection intervals. Distance alone establishes no material suitability or service life.',
    noteFa: 'پیش از انتخاب پوشش، اتصالات، محفظه یا دوره بازرسی، شواهد محیطی ویژه سایت و تأیید مهندسی لازم است. فاصله به تنهایی مناسب بودن مصالح یا عمر مفید را تعیین نمی‌کند.',
    coating: null,
  },
  C5: {
    label: 'Internal distance band C5 (ISO unassessed)',
    labelFa: 'باند داخلی فاصله C5 (ISO ارزیابی نشده)',
    risk: 'Distance-only screening band C5; atmospheric corrosivity and protective design not assessed',
    riskFa: 'باند داخلی فاصله C5؛ خورندگی اتمسفری و طراحی حفاظت ارزیابی نشده است',
    module: 2.0,
    inverter: 1.5,
    structure: 1.5,
    maintenance: 15.0,
    note: 'Obtain site-specific exposure evidence and qualified engineering verification before selecting coatings, fasteners, enclosures or inspection intervals. Distance alone establishes no material suitability or service life.',
    noteFa: 'پیش از انتخاب پوشش، اتصالات، محفظه یا دوره بازرسی، شواهد محیطی ویژه سایت و تأیید مهندسی لازم است. فاصله به تنهایی مناسب بودن مصالح یا عمر مفید را تعیین نمی‌کند.',
    coating: null,
  },
};

function resolveTraceId(): string {
  return `TRC-COR-${Date.now().toString(36).toUpperCase()}`;
}

/** Reject invalid observations rather than mapping them to a low screen band. */
export function requireCoastlineDistance(distanceToSeaKm: number): void {
  if (!Number.isFinite(distanceToSeaKm) || distanceToSeaKm < 0) {
    throw new Error('CORROSION_INVALID_COASTLINE_DISTANCE');
  }
}

/**
 * Internal distance-band selection only; no atmospheric classification.
 */
export function classifyCorrosionCategory(distanceToSeaKm: number): Iso9223Category {
  requireCoastlineDistance(distanceToSeaKm);
  for (const band of ISO9223_BANDS) {
    if (distanceToSeaKm <= band.maxKm) return band.category;
  }
  return 'C1';
}

/** Supplied is not measured/verified. Undefined remains an explicit assumption. */
export function screeningInputProvenance(value: unknown): 'default_assumption' | 'supplied_unverified' {
  return value === undefined ? 'default_assumption' : 'supplied_unverified';
}

/**
 * Assesses site surface drainage conditions and groundwater table (GWL) impacts.
 */
export function assessDrainageAndGroundwater(params: {
  drainageCondition?: SiteDrainageCondition;
  groundwaterDepthM?: number;
  annualRainfallMm?: number;
  soilClassification?: SoilClassification;
  distanceToSeaKm?: number;
}): SiteDrainageAssessment {
  const {
    drainageCondition: userDrainage,
    groundwaterDepthM: userGwl,
    annualRainfallMm = 200,
    soilClassification = 'dense_sand_gravel',
    distanceToSeaKm = 50,
  } = params;

  // Derive estimated drainage condition if not manually chosen
  let drainage: SiteDrainageCondition = userDrainage ?? 'well_drained';
  if (!userDrainage) {
    if (annualRainfallMm > 600 || soilClassification === 'medium_clay') {
      drainage = 'poor_flood_prone';
    } else if (annualRainfallMm > 350) {
      drainage = 'moderate';
    } else {
      drainage = 'well_drained';
    }
  }

  // Derive estimated groundwater depth if not manually specified
  let gwl = userGwl;
  if (gwl === undefined) {
    if (distanceToSeaKm <= 2.0) {
      gwl = 1.5; // High water table in coastal lowlands
    } else if (distanceToSeaKm <= 10.0) {
      gwl = 3.0;
    } else if (annualRainfallMm > 800) {
      gwl = 2.5;
    } else {
      gwl = 6.0; // Deep arid water table
    }
  }

  // Risk classification
  let waterTableRisk: 'low' | 'moderate' | 'high' = 'low';
  let waterTableRiskLabelEn = 'Assumed/supplied deep-water scenario (not a site risk assessment)';
  let waterTableRiskLabelFa = 'سناریوی آب عمیق؛ نه ارزیابی ریسک سایت';
  const submergedSoilRisk = gwl <= 2.0;

  if (gwl <= 2.0) {
    waterTableRisk = 'high';
    waterTableRiskLabelEn = 'Assumed/supplied shallow-water scenario (site investigation needed)';
    waterTableRiskLabelFa = 'سناریوی آب کم‌عمق؛ نیازمند بررسی سایت';
  } else if (gwl <= 4.0) {
    waterTableRisk = 'moderate';
    waterTableRiskLabelEn = 'Assumed/supplied intermediate-water scenario (unassessed)';
    waterTableRiskLabelFa = 'سناریوی آب متوسط؛ ارزیابی نشده';
  }

  // No site/design conclusions follow from assumed or unverified inputs.
  const recommendationsEn = [
    'Unassessed screening scenario only: drainage condition, permeability and seasonal groundwater require site investigation. Supplied inputs are not authenticated measurements.',
    'A qualified site engineer must assess storm runoff, flood levels, infiltration and groundwater before selecting drainage works, clearances, foundation depth or buried-steel protection. This screen establishes neither ditching necessity nor Broms safety-factor satisfaction.',
  ];
  const recommendationsFa = [
    'صرفاً سناریوی غربالگری ارزیابی‌نشده: وضعیت زهکشی، نفوذپذیری و آب زیرزمینی فصلی نیازمند بررسی سایت است. ورودی ارائه‌شده به معنی اندازه‌گیری تأییدشده نیست.',
    'پیش از انتخاب زهکش، ارتفاع آزاد، عمق پی یا حفاظت فولاد مدفون، مهندس واجد صلاحیت باید رواناب، سیلاب، نفوذ و آب زیرزمینی را بررسی کند. این غربالگری ضرورت کانال یا تأمین ضریب اطمینان برومز را تعیین نمی‌کند.',
  ];

  const drainageLabels = {
    well_drained: { en: 'Well-Drained (Natural Runoff)', fa: 'زهکشی عالی و رواناب طبیعی (بدون آب‌ماندگی)' },
    moderate: { en: 'Moderate Runoff & Infiltration', fa: 'زهکشی متوسط (رواناب فصلی ملایم)' },
    poor_flood_prone: { en: 'Poorly Drained / Flood Prone', fa: 'زهکشی ضعیف / مستعد آب‌گرفتگی سطحی' },
  };

  return {
    assessmentStatus: 'unassessed_screening_only',
    inputProvenance: {
      drainageCondition: screeningInputProvenance(params.drainageCondition),
      groundwaterDepthM: screeningInputProvenance(params.groundwaterDepthM),
      annualRainfallMm: screeningInputProvenance(params.annualRainfallMm),
      soilClassification: screeningInputProvenance(params.soilClassification),
    },
    drainageCondition: drainage,
    drainageConditionLabelEn: drainageLabels[drainage].en,
    drainageConditionLabelFa: drainageLabels[drainage].fa,
    groundwaterDepthM: gwl,
    waterTableRisk,
    waterTableRiskLabelEn,
    waterTableRiskLabelFa,
    submergedSoilRisk,
    engineeringRecommendationsEn: recommendationsEn,
    engineeringRecommendationsFa: recommendationsFa,
  };
}

/**
 * Full salinity, corrosion, and drainage assessment for a site.
 */
export async function assessSaltCorrosion(input: SaltCorrosionInput): Promise<SaltCorrosionOutput> {
  const {
    latitude,
    longitude,
    distanceToSeaKm: providedDistance,
    resolveDistance = false,
    drainageCondition,
    groundwaterDepthM,
    soilClassification,
    annualRainfallMm,
  } = input;

  let distanceKm = providedDistance;
  let source: 'osm_nominatim' | 'user_entry' | 'geodesic_model' = 'user_entry';

  if (distanceKm === undefined && resolveDistance) {
    // 1. Calculate geodesic distance to nearest sea / coastline
    const geoDist = estimateGeodesicDistanceToCoastKm(latitude, longitude);

    // 2. Query Nominatim for coastal address corroboration
    try {
      const address = await ExternalDataGateway.getInstance().climateProvider.reverseGeocodeNominatim(latitude, longitude);
      const coastalKeyword = /sea|gulf|ocean|coast|shore|beach|island|khaleej|fars|bushehr|persian|caspian/.test(address.toLowerCase());
      if (coastalKeyword && geoDist > 10.0) {
        // Corroborated coastal place name overrides broader grid
        distanceKm = 0.5;
        source = 'osm_nominatim';
      } else {
        distanceKm = geoDist;
        source = 'geodesic_model';
      }
    } catch {
      distanceKm = geoDist;
      source = 'geodesic_model';
    }
  }

  if (distanceKm === undefined) {
    throw new Error(
      `SaltCorrosionEngine: distanceToSeaKm is required for site (${latitude.toFixed(4)}, ${longitude.toFixed(4)}) — resolve via OSM/geodesic shoreline model or supply explicitly.`
    );
  }

  requireCoastlineDistance(distanceKm);
  const category = classifyCorrosionCategory(distanceKm);
  const meta = CATEGORY_META[category];

  const drainageAssessment = assessDrainageAndGroundwater({
    drainageCondition,
    groundwaterDepthM,
    annualRainfallMm,
    soilClassification,
    distanceToSeaKm: distanceKm,
  });

  return {
    siteName: `Site (${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°)`,
    latitude,
    longitude,
    distanceToSeaKm: distanceKm,
    iso9223Category: category,
    classificationPolicy: 'internal_shoreline_distance_screen_v1',
    iso9223Assessment: 'not_assessed',
    categoryLabel: `Internal distance band ${category} (ISO unassessed)`,
    categoryLabelFa: `باند داخلی فاصله ${category} (ISO ارزیابی نشده)`,
    corrosionRisk: meta.risk,
    corrosionRiskFa: meta.riskFa,
    moduleDeratePct: meta.module,
    inverterDeratePct: meta.inverter,
    structureDeratePct: meta.structure,
    maintenanceOpexAdderPct: meta.maintenance,
    durabilityNote: meta.note,
    durabilityNoteFa: meta.noteFa,
    traceId: resolveTraceId(),
    source,
    coatingRecommendation: meta.coating,
    drainageAssessment,
  };
}
