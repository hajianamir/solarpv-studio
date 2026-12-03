import { unassessedSoilStrength } from '../../contracts/soilStrength';
import type { SoilStrengthAssessment } from '../types/climateTypes';
import { assessFoundationEvidence, type FoundationEvidenceAssessment } from '../../contracts/foundationEvidence';
/**
 * Shared Foundation Recommendation Module (PR-2a-6-REPAIR-FINAL-COMPLETE — P2-2)
 *
 * Single source of truth for foundation recommendation logic. Used by BOTH:
 *   - coreSuiteVerification.ts (test suite)
 *   - StructuralFoundationTab.tsx (UI)
 *
 * Shared code enables consumer-parity checks for identical inputs; it does not
 * establish site accuracy or guarantee every UI/input path has been validated.
 *
 * Implements:
 *   - Multi-criteria foundation scoring (Rammed Steel Pile, Concrete Pier,
 *     Ground Screw, Ballasted Block)
 *   - Broms (1964) lateral pile sizing with frost depth constraint
 *   - ASCE 7-22 / Eurocode 7 / INBC Part 6 background references only; conformity unassessed
 *
 * Several optional geometry/dead-load inputs retain legacy diagnostic defaults;
 * absent site data must not be promoted to measured engineering evidence.
 */

import { calculateWindPressureQz, cpUpliftFor, cpDownforceFor, type FoundationType, type SoilType } from '../structuralEngine';
import {
  calculateUnifiedWindPressureQz,
  calculateUnifiedLateralShearPerPost,
  calculateUnifiedTableDeadLoad,
  calculateUnifiedTableLoadsAndReactions,
} from '../core/structuralContract';
import {
  calculateBromsPileSizing,
  calculateRequiredEmbedmentForUplift,
  type BromsPileSizingResult,
} from './bromsMethod';

export {
  calculateBromsPileSizing,
  calculateRequiredEmbedmentForUplift,
  type BromsPileSizingResult,
};

export interface FoundationRecommendationInput {
  siteName?: string;
  latitude: number;
  longitude: number;
  soilClassification: SoilType;
  soilBearingCapacityKpa: number;
  soilInternalFrictionAngleDeg: number;
  soilCohesionKpa: number;
  soilDensityKnM3: number;
  frostDepthCm: number;
  basicWindSpeedKmh: number;
  groundSnowLoadKgM2: number;
  tableAreaM2: number;
  arrayTiltDeg: number;
  postsPerTable: number;
  clearanceHeightM: number;
  slopeDeg: number;
  elevationM?: number;
  modulesPerTable?: number;
  moduleWeightKg?: number;
  rackingUnitWeightKgM2?: number;
  /** Sloped collector width (m) - the module dimension along the tilt
   *  direction. Default 4.6 (standard 2P14 table). Used for the moment
   *  arm and post-spacing computation. */
  tableSlopedWidthM?: number;
  installationEnvironment?: 'ground_mount' | 'industrial_shed' | 'rooftop_flat_concrete';
}

export interface FoundationRecommendationOutput {
  assessmentStatus: 'unassessed';
  soilStrengthAssessment: SoilStrengthAssessment;
  foundationEvidence: FoundationEvidenceAssessment;
  /** Exact shared screening result; does not establish applicability/conformity. */
  pileSizing: BromsPileSizingResult;
  siteName: string;
  latitude: number;
  longitude: number;
  foundationType: FoundationType;
  foundationName: string;
  pileDepthM: number;
  pileSection: string;
  factorOfSafetyLateral: number;
  factorOfSafetyMoment: number;
  appliedCodes: string[];
  rationale: string;
  windPressureQzKnM2: number;
  snowPressureSkKnM2: number;
  deadLoadTableKn: number;
  lateralShearPerPostKn: number;
  upliftPerPostKn: number;
  compressionPerPostKn: number;
  traceId: string;
}

/**
 * Declarative base-score / clamp configuration for the multi-criteria
 * foundation recommendation screen.
 *
 * Extracted from inline literals so the preference weights are auditable and
 * versioned in one place. These are SCREENING PREFERENCES (0-100 suitability),
 * NOT safety numbers: they express expert-system installation preference and
 * never certify a foundation. `baseScore` is the starting score before the
 * per-site soil/slope/wind/snow-frost modifiers; `minScore`/`maxScore` clamp
 * the final displayed score.
 *
 * Values are preserved exactly from the previous inline literals.
 */
export const FOUNDATION_BASE_SCORES: Record<string, { baseScore: number; minScore: number; maxScore: number }> = Object.freeze({
  rammed_steel_pile:        { baseScore: 85, minScore: 10, maxScore: 98 },
  concrete_pier:            { baseScore: 70, minScore: 10, maxScore: 95 },
  ground_screw:             { baseScore: 75, minScore: 10, maxScore: 94 },
  rooftop_ballasted_block:  { baseScore: 40, minScore: 5,  maxScore: 80 },
  pre_drilled_grouted_pile: { baseScore: 68, minScore: 10, maxScore: 94 },
  surface_ballasted_block:  { baseScore: 42, minScore: 5,  maxScore: 78 },
} as const);

/**
 * Multi-criteria foundation scoring — shared scorer used by both the test suite
 * (coreSuiteVerification via structureRecommendationEngine) and the UI
 * (StructuralFoundationTab). Returns one entry per typology with suitability
 * score (0-100), pros and cons; unsorted.
 */
export function scoreFoundationOptions(
  input: FoundationRecommendationInput
): Array<{
  type: FoundationType;
  nameEn: string;
  nameFa: string;
  score: number;
  pros: string[];
  cons: string[];
}> {
  const {
    soilClassification,
    slopeDeg,
    basicWindSpeedKmh,
    soilBearingCapacityKpa,
    groundSnowLoadKgM2,
    frostDepthCm,
  } = input;

  // 1. Rammed Steel Pile
  let rammedScore = FOUNDATION_BASE_SCORES.rammed_steel_pile.baseScore;
  const rammedPros: string[] = [
    'Very fast installation (1.5-2.5 MW/week)',
    'Lowest CAPEX for cohesive/granular soils',
    'Zero concrete curing delay',
  ];
  const rammedCons: string[] = [];
  if (soilClassification === 'rocky_limestone') {
    rammedScore -= 50;
    rammedCons.push('Refusal in shallow rock requires pre-drilling or concrete piers');
  }
  if (soilClassification === 'loose_sand') {
    rammedScore -= 15;
    rammedCons.push('Requires deeper embedment for lateral stability in loose sand');
  }
  if (slopeDeg > 15) {
    rammedScore -= 15;
    rammedCons.push('Difficult rig access on steep slopes');
  }
  // High snow + deep frost penalizes driven piles (frost heave uplift risk)
  if (groundSnowLoadKgM2 > 100 && frostDepthCm > 50) {
    rammedScore -= 20;
    rammedCons.push('High snow + deep frost increases frost-heave uplift risk on driven piles');
  }
  const rammed = {
    type: 'rammed_steel_pile' as FoundationType,
    nameEn: 'Rammed Steel Pile (Driven W-Beam / C-Channel)',
    nameFa: 'پایه کوبشی فولادی (شمع پروفیل گرم‌نورد/C)',
    score: Math.max(FOUNDATION_BASE_SCORES.rammed_steel_pile.minScore, Math.min(FOUNDATION_BASE_SCORES.rammed_steel_pile.maxScore, rammedScore)),
    pros: rammedPros,
    cons: rammedCons.length > 0 ? rammedCons : ['Requires soil push/pull load testing on site'],
  };

  // 2. Concrete Pier
  let pierScore = FOUNDATION_BASE_SCORES.concrete_pier.baseScore;
  const pierPros: string[] = [
    'Highest lateral and uplift resistance',
    'Ideal for rocky/limestone or karst terrain',
    'Excellent in high-wind regions (>140 km/h)',
  ];
  const pierCons: string[] = [
    'High concrete volume and water supply logistics',
    '28-day curing delay before mounting racks',
    'Higher labor and machinery costs',
  ];
  if (soilClassification === 'rocky_limestone') pierScore += 25;
  if (basicWindSpeedKmh > 140) pierScore += 10;
  // High snow + deep frost strongly favors concrete piers (deep embedment below frost line)
  if (groundSnowLoadKgM2 > 100 && frostDepthCm > 50) {
    pierScore += 20;
    pierPros.push('Deep embedment below frost line resists frost-heave and snow uplift');
  }
  if (soilClassification === 'loose_sand') {
    pierCons.push('Risk of borehole collapse; requires temporary steel casing');
  }
  const pier = {
    type: 'concrete_pier' as FoundationType,
    nameEn: 'Drilled Concrete Pier (Cast-in-Place Shaft)',
    nameFa: 'شمع بتنی درجا (حفاری و بتن‌ریزی)',
    score: Math.max(FOUNDATION_BASE_SCORES.concrete_pier.minScore, Math.min(FOUNDATION_BASE_SCORES.concrete_pier.maxScore, pierScore)),
    pros: pierPros,
    cons: pierCons,
  };

  // 3. Ground Screw
  let screwScore = FOUNDATION_BASE_SCORES.ground_screw.baseScore;
  const screwPros: string[] = [
    'Excellent tensile uplift resistance',
    'Suitable for undulating terrain and slopes up to 25°',
    'Immediate loading capacity',
  ];
  const screwCons: string[] = [
    'Higher material unit cost than driven piles',
    'Risk of blade damage in cobbles/boulders (>100mm)',
  ];
  if (slopeDeg > 8) {
    screwScore += 15;
    screwPros.push('Adapts easily to uneven grades and natural topography');
  }
  if (soilClassification === 'medium_clay' || soilClassification === 'loose_sand') {
    screwScore += 5;
  }
  // Zero frost + zero snow (tropical/arid) favors ground screws: fast install, no heave risk
  if (frostDepthCm === 0 && groundSnowLoadKgM2 === 0) {
    screwScore += 15;
    screwPros.push('No frost heave or snow load — ideal for shallow screw installation');
  }
  if (soilClassification === 'rocky_limestone') {
    screwScore -= 40;
    screwCons.push('Cannot penetrate solid rock without costly core-drilling');
  }
  const screw = {
    type: 'ground_screw' as FoundationType,
    nameEn: 'Helical Ground Screw Anchor',
    nameFa: 'شمع پیچشی فولادی (Ground Screw)',
    score: Math.max(FOUNDATION_BASE_SCORES.ground_screw.minScore, Math.min(FOUNDATION_BASE_SCORES.ground_screw.maxScore, screwScore)),
    pros: screwPros,
    cons: screwCons,
  };

  // 4. Ballasted Concrete Block
  let blockScore = FOUNDATION_BASE_SCORES.rooftop_ballasted_block.baseScore;
  const blockPros: string[] = [
    'Zero soil penetration / zero ground disturbance',
    'Suitable for brownfields, capped landfills, and rooftops',
  ];
  const blockCons: string[] = [
    'Extremely high concrete tonnage',
    'Prone to differential settlement on soft soils',
    'Susceptible to sliding under high wind',
  ];
  if (soilBearingCapacityKpa < 100) {
    blockScore -= 20;
    blockCons.push('Exceeds allowable bearing capacity of soft soils without engineered sub-base');
  }
  if (slopeDeg > 5) {
    blockScore -= 25;
    blockCons.push('Severe downhill sliding hazard on sloped terrain');
  }
  const block = {
    type: 'rooftop_ballasted_block' as FoundationType,
    nameEn: 'Surface Ballasted Concrete Block',
    nameFa: 'بلوک وزنی بتنی سطحی',
    score: Math.max(FOUNDATION_BASE_SCORES.rooftop_ballasted_block.minScore, Math.min(FOUNDATION_BASE_SCORES.rooftop_ballasted_block.maxScore, blockScore)),
    pros: blockPros,
    cons: blockCons,
  };

  // 5. Pre-Drilled Rock-Socket Grouted Micro-Pile (Refusal Mitigation)
  let groutedScore = FOUNDATION_BASE_SCORES.pre_drilled_grouted_pile.baseScore;
  const groutedPros: string[] = [
    'Overcomes pile refusal in shallow rock, caliche, and boulder-strewn ground',
    'Cuts required embedment depth by 50–60% (0.7m–1.0m vs 1.8–2.2m driven pile)',
    'High tensile pullout capacity via rock-grout bond shear (tau_bond >= 1.5 MPa)',
  ];
  const groutedCons: string[] = [];
  if (soilClassification === 'rocky_limestone') {
    groutedScore += 24;
    groutedPros.push('Industry standard solution for shallow bedrock / refusal ground');
  } else if (soilClassification === 'dense_sand_gravel') {
    groutedScore += 4;
  } else if (soilClassification === 'loose_sand') {
    groutedScore -= 20;
    groutedCons.push('Borehole caving risk in loose sand; requires casing');
  }
  const grouted = {
    type: 'pre_drilled_grouted_pile' as FoundationType,
    nameEn: 'Pre-Drilled Rock-Socket Grouted Micro-Pile',
    nameFa: 'شمع در گمانه پیش‌حفاری با تزریق گروت پرمقاومت (راهکار حذف پس‌زدگی سنگ بستر)',
    score: Math.max(FOUNDATION_BASE_SCORES.pre_drilled_grouted_pile.minScore, Math.min(FOUNDATION_BASE_SCORES.pre_drilled_grouted_pile.maxScore, groutedScore)),
    pros: groutedPros,
    cons: groutedCons.length > 0 ? groutedCons : ['Requires DTH rock-drill rig and grout pump'],
  };

  // 6. Surface Ballasted Block (Ground Mount - Zero Penetration)
  let surfaceBlockScore = FOUNDATION_BASE_SCORES.surface_ballasted_block.baseScore;
  const surfaceBlockPros: string[] = [
    'Zero ground penetration (0.0m driving or drilling depth)',
    '100% immune to pile refusal, boulder obstruction, or buried utilities',
    'Ideal for hard bedrock where drilling is uneconomical, capped landfills, or brownfields',
  ];
  const surfaceBlockCons: string[] = [
    'Heavy concrete ballast tonnage and transport logistics',
    'Requires leveled, compacted gravel bedding pad (mu >= 0.50)',
  ];
  if (slopeDeg > 5) {
    surfaceBlockScore -= 25;
    surfaceBlockCons.push('Downhill sliding hazard on sloped ground (>5°)');
  }
  if (soilBearingCapacityKpa < 120) {
    surfaceBlockScore -= 15;
    surfaceBlockCons.push('Differential settlement on soft uncompacted soils');
  }
  const surfaceBlock = {
    type: 'surface_ballasted_block' as FoundationType,
    nameEn: 'Ground-Mounted Surface Precast Ballast Block',
    nameFa: 'بلوک بتنی مسلح پیش‌ساخته سطحی زمینی (بدون نفوذ در خاک)',
    score: Math.max(FOUNDATION_BASE_SCORES.surface_ballasted_block.minScore, Math.min(FOUNDATION_BASE_SCORES.surface_ballasted_block.maxScore, surfaceBlockScore)),
    pros: surfaceBlockPros,
    cons: surfaceBlockCons,
  };

  // 7. Industrial Shed Roof Clamp & Rail (Shed Mount)
  const isShed = input.installationEnvironment === 'industrial_shed';
  const isRooftop = input.installationEnvironment === 'rooftop_flat_concrete';

  let shedClampScore = isShed ? 96 : 12;
  const shedClamp = {
    type: 'shed_roof_clamp_rail' as FoundationType,
    nameEn: 'Industrial Shed Roof Clamp & Rail Mount',
    nameFa: 'اتصال کلمپ و ریل مستقیم به سقف سوله (ورق ذوزنقه‌ای / ساندویچ پانل / Standing Seam)',
    score: shedClampScore,
    pros: [
      'Zero ground penetration and zero concrete (0.0m driving depth)',
      'Ultra-lightweight aluminum mounting (~3.5 kg/m²) adding negligible dead load to shed trusses',
      'EPDM watertight gaskets with purlin self-tapping fasteners prevent any roof leakage',
    ],
    cons: ['Requires verification of shed purlin gauge and structural rafter load allowance'],
  };

  // 8. Rooftop Chemically Anchored Stanchion (Concrete Slab Mount)
  let rooftopAnchorScore = isRooftop ? 90 : 12;
  const rooftopAnchor = {
    type: 'rooftop_anchor_bolted' as FoundationType,
    nameEn: 'Rooftop Chemically Anchored Stanchion on Concrete Slab',
    nameFa: 'پایه‌های مهارشده با انکربولت در دال بتنی سقف ساختمان',
    score: rooftopAnchorScore,
    pros: [
      'High structural rigidity and wind uplift resistance via chemical anchors in concrete slab',
      'Zero ground penetration (0.0m driving into soil; 10cm anchor embedment in roof slab)',
      'Dual-layer bituminous / polyurethane waterproofing seals roof membrane',
    ],
    cons: ['Requires drilling into structural concrete slab and specialized waterproofing flashing'],
  };

  if (isShed) {
    rammedScore = 10;
    pierScore = 5;
    screwScore = 5;
    surfaceBlockScore = 5;
    groutedScore = 5;
    block.score = 20;
    rammed.score = 10;
    pier.score = 5;
    screw.score = 5;
    surfaceBlock.score = 5;
    grouted.score = 5;
  } else if (isRooftop) {
    rammedScore = 5;
    pierScore = 5;
    screwScore = 5;
    surfaceBlockScore = 15;
    groutedScore = 5;
    block.score = 94; // rooftop_ballasted_block gets top score for flat roof
    rammed.score = 5;
    pier.score = 5;
    screw.score = 5;
    surfaceBlock.score = 15;
    grouted.score = 5;
  }

  return [rammed, pier, screw, block, grouted, surfaceBlock, shedClamp, rooftopAnchor];
}

/**
 * Core recommendation logic — identical code path used by test and UI.
 */
export function recommendSharedFoundation(
  input: FoundationRecommendationInput,
  traceId: string = `TRC-FND-${Date.now().toString(36).toUpperCase()}`
): FoundationRecommendationOutput {
  const {
    siteName,
    latitude,
    longitude,
    soilClassification,
    soilBearingCapacityKpa,
    soilInternalFrictionAngleDeg,
    soilCohesionKpa,
    soilDensityKnM3,
    frostDepthCm,
    basicWindSpeedKmh,
    groundSnowLoadKgM2,
    tableAreaM2,
    arrayTiltDeg,
    postsPerTable,
    clearanceHeightM,
    slopeDeg,
  } = input;

  // Environmental loads (ASCE 7-22 simplified)
  // qz from unified contract - identical across all structural modules.
  const qzCalc = calculateUnifiedWindPressureQz({
    basicWindSpeedKmh,
    elevationM: input.elevationM ?? 0,
  });
  const qz = qzCalc.qzKnM2; // kN/m²
  const sk = (groundSnowLoadKgM2 * 9.81) / 1000.0; // kN/m²

  const estimatedModules = input.modulesPerTable ?? Math.max(1, Math.round(tableAreaM2 / (2.278 * 1.134)));
  const deadLoadResult = calculateUnifiedTableDeadLoad({
    modulesPerTable: estimatedModules,
    moduleWeightKg: input.moduleWeightKg ?? 28.5,
    tableAreaM2,
    rackingUnitWeightKgM2: input.rackingUnitWeightKgM2 ?? 14.5,
  });
  const deadLoadKn = deadLoadResult.deadLoadTableKn;

  const slopedWidthM = input.tableSlopedWidthM ?? (2.0 * 2.278 + 0.05);

  // Forces per table and post via unified structural contract (loads & reactions)
  const tableLoads = calculateUnifiedTableLoadsAndReactions({
    qzN_M2: qzCalc.qzN_M2,
    groundSnowLoadKgM2,
    tableAreaM2,
    tableSlopedWidthM: slopedWidthM,
    groundClearanceM: clearanceHeightM,
    arrayTiltDeg,
    deadLoadTableKn: deadLoadKn,
    postsPerTable,
    isRooftop: input.installationEnvironment === 'industrial_shed' || input.installationEnvironment === 'rooftop_flat_concrete',
  });

  const lateralShearPerPost = tableLoads.lateralShearPerPostKn;
  const upliftPerPost = tableLoads.upliftPerPostKn;
  const compressionPerPost = tableLoads.compressionPerPostKn;

  // Multi-criteria foundation scoring (shared scorer — same code path used by engine/UI)
  const scores = scoreFoundationOptions(input).sort((a, b) => b.score - a.score);
  const primary = scores[0].type;

  // Broms Lateral Sizing for Steel Piles
  const frostM = frostDepthCm / 100.0;
  const bromsResult = calculateBromsPileSizing(
    lateralShearPerPost,
    clearanceHeightM,
    frostM,
    soilClassification,
    soilBearingCapacityKpa,
    soilInternalFrictionAngleDeg,
    soilCohesionKpa,
    soilDensityKnM3
  );

  const appliedCodes: string[] = [
    'ASCE 7-22 (Wind & Snow Loads)',
    'Eurocode 7 (EN 1997-1)',
    'INBC Part 6 (Iranian Building Code)',
    'Broms (1964) Lateral Pile Capacity',
  ];

  let rationale = '';
  switch (primary) {
    case 'rammed_steel_pile':
      rationale = `Rammed steel pile selected: best balance of lateral capacity (${bromsResult.lateralCapacityKn.toFixed(1)} kN) vs applied shear (${lateralShearPerPost.toFixed(1)} kN), embedment ${bromsResult.embedmentDepthM.toFixed(2)} m > frost depth ${frostM.toFixed(2)} m + 1.0 m.`;
      break;
    case 'concrete_pier':
      rationale = `Concrete pier selected: highest lateral/uplift resistance for ${soilClassification} soil at ${basicWindSpeedKmh} km/h wind, embedment ${bromsResult.embedmentDepthM.toFixed(2)} m.`;
      break;
    case 'ground_screw':
      rationale = `Ground screw selected: suitable for ${slopeDeg > 8 ? 'sloped terrain (' + slopeDeg + '° slope)' : soilClassification} with immediate loading and embedment ${bromsResult.embedmentDepthM.toFixed(2)} m.`;
      break;
    case 'rooftop_ballasted_block':
      rationale = `Ballasted block selected: zero penetration for ${soilBearingCapacityKpa} kPa bearing capacity soil, slope ${slopeDeg}°.`;
      break;
    case 'pre_drilled_grouted_pile':
      rationale = `Pre-drilled rock-socket grouted micro-pile selected: optimal mitigation for shallow rock/refusal, mobilizing tau_bond >= 1.5 MPa at reduced embedment depth (${Math.max(0.75, frostM + 0.15).toFixed(2)}m) vs driven pile.`;
      break;
    case 'surface_ballasted_block':
      rationale = `Surface precast ballasted block selected: zero-penetration solution for refusal ground or underground obstacle avoidance with mu >= 0.50 gravel pad sliding resistance.`;
      break;
    case 'shed_roof_clamp_rail':
      rationale = `Industrial shed clamp & rail mounting selected: zero ground driving (0.0m depth), lightweight aluminum framing (~3.5 kg/m²) attached to shed purlins with EPDM watertight seals.`;
      break;
    case 'rooftop_anchor_bolted':
      rationale = `Rooftop chemically anchored stanchions selected: secure anchoring in concrete slab (10cm depth) with waterproof flashing, zero soil penetration.`;
      break;
  }

  const effectivePileDepthM =
    primary === 'shed_roof_clamp_rail' || primary === 'rooftop_ballasted_block' || primary === 'surface_ballasted_block'
      ? 0.0
      : primary === 'rooftop_anchor_bolted'
      ? 0.10
      : bromsResult.embedmentDepthM;

  return {
    assessmentStatus: 'unassessed',
    soilStrengthAssessment: unassessedSoilStrength('supplied_unverified'),
    foundationEvidence: assessFoundationEvidence(primary),
    pileSizing: bromsResult,
    siteName: siteName ?? `Site (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
    latitude,
    longitude,
    foundationType: primary,
    foundationName: scores[0].nameEn,
    pileDepthM: effectivePileDepthM,
    pileSection: bromsResult.pileSection,
    factorOfSafetyLateral: bromsResult.fosLateral,
    factorOfSafetyMoment: bromsResult.fosMoment,
    appliedCodes,
    rationale: `[UNASSESSED] Ranking and dimensions are legacy diagnostics, not site suitability. Qualified soil strength and frost/heave policy are unavailable. ${rationale}`,
    windPressureQzKnM2: qz,
    snowPressureSkKnM2: sk,
    deadLoadTableKn: deadLoadKn,
    lateralShearPerPostKn: lateralShearPerPost,
    upliftPerPostKn: Number(upliftPerPost.toFixed(3)),
    compressionPerPostKn: Number(compressionPerPost.toFixed(3)),
    traceId,
  };
}


