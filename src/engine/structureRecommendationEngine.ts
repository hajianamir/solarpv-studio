import { unassessedSoilStrength } from '../contracts/soilStrength';
import type { SoilStrengthAssessment } from './types/climateTypes';
import { assessFoundationEvidence, type FoundationEvidenceAssessment } from '../contracts/foundationEvidence';
/**
 * Structure & Civil Foundation Recommendation Engine
 * SolarPV Studio v3.0 - PR-2a-6 Geotechnical & Structural Automation
 *
 * Implements:
 * - Geotechnical multi-criteria decision tree scoring (Rammed Steel Pile, Concrete Pier, Ground Screw, Ballasted Block)
 * - Broms (1964) lateral capacity method for piles in cohesive and cohesionless soils
 * - Frost depth heave protection constraints (L >= d_frost + 1.0 m)
 * - Profile selection: W6x9 vs W6x12 vs Cold-formed C-Channel
 * - 6-Section Detailed Structural Engineering Report generator
 * - ASCE 7-22, Eurocode 7 (EN 1997-1), and IBC 2024 background references only; conformity unassessed
 */

import { type FoundationType, type SoilType } from './structuralEngine';
import {
  recommendSharedFoundation,
  scoreFoundationOptions,
  type FoundationRecommendationInput,
  type FoundationRecommendationOutput,
} from './geotech/foundationRecommendation';

export interface StructuralRecommendationInput extends Pick<FoundationRecommendationInput, 'modulesPerTable' | 'moduleWeightKg' | 'rackingUnitWeightKgM2' | 'tableSlopedWidthM'> {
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
  /** Required screening input; optional geometry/dead-load fields retain qualified shared defaults. */
  slopeDeg: number;
  /** Required screening input; optional geometry/dead-load fields retain qualified shared defaults. */
  tableAreaM2: number;
  /** Required screening input; optional geometry/dead-load fields retain qualified shared defaults. */
  arrayTiltDeg: number;
  /** Required screening input; optional geometry/dead-load fields retain qualified shared defaults. */
  postsPerTable: number;
  /** Required screening input; optional geometry/dead-load fields retain qualified shared defaults. */
  clearanceHeightM: number;
  elevationM?: number;
  installationEnvironment?: 'ground_mount' | 'industrial_shed' | 'rooftop_flat_concrete';
}

export interface FoundationOptionScore {
  type: FoundationType;
  nameEn: string;
  nameFa: string;
  suitabilityScore: number; // 0 to 100
  rank: number;
  pros: string[];
  cons: string[];
  estimatedCapexUsdPerKw: number;
  installSpeedMwPerWeek: number;
}

export interface BromsPileSizingResult {
  pileSection: 'W6x9' | 'W6x12' | 'C150x50x2.5';
  embedmentDepthM: number;
  minDepthForFrostM: number;
  lateralCapacityKn: number;
  appliedLateralShearKn: number;
  bendingMomentKnM: number;
  allowableMomentKnM: number;
  fosLateral: number;
  fosMoment: number;
  assessmentStatus: 'unassessed';
  legacyScreenPassed: boolean;
  isFosSafe: boolean;
  notes: string;
}

export interface FoundationRecommendationResult {
  assessmentStatus: 'unassessed';
  soilStrengthAssessment: SoilStrengthAssessment;
  foundationEvidence: FoundationEvidenceAssessment;
  input: StructuralRecommendationInput;
  primaryRecommendation: FoundationType;
  recommendedPileSizing: BromsPileSizingResult;
  allRankedOptions: FoundationOptionScore[];
  windPressureQzKnM2: number;
  groundSnowPressureSkKnM2: number;
  lateralShearPerPostKn: number;
  upliftPerPostKn: number;
  compressionPerPostKn: number;
  sensitivityPlus20Wind: {
    windSpeedKmh: number;
    lateralShearPerPostKn: number;
    fosLateral: number;
    assessmentStatus: 'unassessed';
    legacyScreenPassed: boolean;
    pileAdequate: boolean;
  };
  geotechnicalDisclaimer: string;
  reportMarkdown: string;
}

// Option definitions shared between engine and UI (single source of truth)
const FOUNDATION_OPTIONS: FoundationOptionScore[] = [
  {
    type: 'rammed_steel_pile',
    nameEn: 'Rammed Steel Pile (Driven W-Beam / C-Channel)',
    nameFa: 'پایه کوبشی فولادی (شمع پروفیل گرم‌نورد/C)',
    suitabilityScore: 0, // set dynamically
    rank: 0,
    pros: ['Very fast installation (1.5-2.5 MW/week)', 'Lowest CAPEX for cohesive/granular soils', 'Zero concrete curing delay'],
    cons: ['Requires soil push/pull load testing on site'],
    estimatedCapexUsdPerKw: 14.5,
    installSpeedMwPerWeek: 2.0,
  },
  {
    type: 'concrete_pier',
    nameEn: 'Drilled Concrete Pier (Cast-in-Place Shaft)',
    nameFa: 'شمع بتنی درجا (حفاری و بتن‌ریزی)',
    suitabilityScore: 0,
    rank: 0,
    pros: ['Highest lateral and uplift resistance', 'Ideal for rocky/limestone or karst terrain', 'Excellent in high-wind regions (>140 km/h)'],
    cons: ['High concrete volume and water supply logistics', '28-day curing delay before mounting racks', 'Higher labor and machinery costs'],
    estimatedCapexUsdPerKw: 24.0,
    installSpeedMwPerWeek: 0.6,
  },
  {
    type: 'ground_screw',
    nameEn: 'Helical Ground Screw Anchor',
    nameFa: 'شمع پیچشی فولادی (Ground Screw)',
    suitabilityScore: 0,
    rank: 0,
    pros: ['Excellent tensile uplift resistance', 'Suitable for undulating terrain and slopes up to 25°', 'Immediate loading capacity'],
    cons: ['Higher material unit cost than driven piles', 'Risk of blade damage in cobbles/boulders (>100mm)'],
    estimatedCapexUsdPerKw: 19.5,
    installSpeedMwPerWeek: 1.2,
  },
  {
    type: 'rooftop_ballasted_block',
    nameEn: 'Surface Ballasted Concrete Block',
    nameFa: 'بلوک وزنی بتنی سطحی',
    suitabilityScore: 0,
    rank: 0,
    pros: ['Zero soil penetration / zero ground disturbance', 'Suitable for brownfields, capped landfills, and rooftops'],
    cons: ['Extremely high concrete tonnage', 'Prone to differential settlement on soft soils', 'Susceptible to sliding under high wind'],
    estimatedCapexUsdPerKw: 28.0,
    installSpeedMwPerWeek: 0.4,
  },
  {
    type: 'pre_drilled_grouted_pile',
    nameEn: 'Pre-Drilled Rock-Socket Grouted Micro-Pile (Drill & Grout)',
    nameFa: 'شمع در گمانه پیش‌حفاری با تزریق گروت پرمقاومت (راهکار حذف پس‌زدگی سنگ بستر)',
    suitabilityScore: 0,
    rank: 0,
    pros: [
      'Overcomes pile refusal in shallow rock and caliche',
      'Cuts required embedment depth by 50–60% (0.7m–1.0m vs 1.8–2.2m driven pile)',
      'High grout-to-rock bond shear capacity (tau_bond >= 1.5 MPa)',
      'Minimal concrete volume compared to large drilled shafts',
    ],
    cons: ['Requires DTH rock-drill rig and high-strength non-shrink grout pump'],
    estimatedCapexUsdPerKw: 21.0,
    installSpeedMwPerWeek: 1.4,
  },
  {
    type: 'surface_ballasted_block',
    nameEn: 'Ground-Mounted Precast Ballast Block (Zero Penetration)',
    nameFa: 'بلوک بتنی پیش‌ساخته سطحی زمینی (بدون نفوذ در خاک)',
    suitabilityScore: 0,
    rank: 0,
    pros: [
      'Zero underground penetration (0.0m driving or drilling depth)',
      '100% immune to pile refusal, boulder obstruction, or buried utilities',
      'Ideal for hard bedrock where drilling is uneconomical, capped landfills, or brownfields',
    ],
    cons: ['Heavy concrete ballast tonnage and transport logistics'],
    estimatedCapexUsdPerKw: 26.5,
    installSpeedMwPerWeek: 0.8,
  },
  {
    type: 'shed_roof_clamp_rail',
    nameEn: 'Industrial Shed Roof Metal Clamp & Rail Mount',
    nameFa: 'اتصال کلمپ و ریل مستقیم به سقف سوله (ورق ذوزنقه‌ای / ساندویچ‌پانل / درزجوش)',
    suitabilityScore: 0,
    rank: 0,
    pros: [
      'Zero ground penetration and zero concrete (0.0m driving depth)',
      'Ultra-lightweight aluminum mounting (~3.5 kg/m²) adding negligible dead load to shed trusses',
      'Fast installation with EPDM watertight gaskets and purlin self-tapping screws',
      'Cost-effective: eliminates piling rigs, civil trenching, and concrete curing delays',
    ],
    cons: ['Requires verification of shed purlin gauge and rafter load capacity'],
    estimatedCapexUsdPerKw: 11.5,
    installSpeedMwPerWeek: 2.8,
  },
  {
    type: 'rooftop_anchor_bolted',
    nameEn: 'Rooftop Chemically Anchored Stanchion on Concrete Slab',
    nameFa: 'پایه‌های مهارشده با انکربولت در دال بتنی سقف (Chemical Anchor Stanchion)',
    suitabilityScore: 0,
    rank: 0,
    pros: [
      'High structural rigidity and wind uplift resistance via chemical anchors in concrete slab',
      'Zero ground penetration (0.0m driving into soil; 10cm anchor embedment in roof slab)',
      'Dual-layer bituminous / polyurethane waterproofing seals roof membrane',
    ],
    cons: ['Requires drilling into structural concrete slab and specialized waterproofing flashing'],
    estimatedCapexUsdPerKw: 17.0,
    installSpeedMwPerWeek: 1.5,
  },
];

export function recommendFoundation(input: StructuralRecommendationInput): FoundationRecommendationResult {
  // Delegates to the shared geotech module (single source of truth — same code path
  // used by coreSuiteVerification test suite and StructuralFoundationTab UI, so
  // consumer parity can be tested for identical inputs, not every site).
  const shared: FoundationRecommendationOutput = recommendSharedFoundation(input as FoundationRecommendationInput);

  // Ranked options from the shared scorer, enriched with UI-only fields
  // (CAPEX, installation speed). Score and rank come from scoreFoundationOptions only.
  const scored = scoreFoundationOptions(input as FoundationRecommendationInput).sort((a, b) => b.score - a.score);
  const optionMeta = new Map<FoundationType, FoundationOptionScore>(FOUNDATION_OPTIONS.map((o) => [o.type, o]));
  const allRankedOptions: FoundationOptionScore[] = scored.map((s, idx) => {
    const meta = optionMeta.get(s.type)!;
    return {
      ...meta,
      suitabilityScore: s.score,
      rank: idx + 1,
      pros: s.pros,
      cons: s.cons,
    };
  });

  const primary = scored[0].type;

  // Frost constraint + pile sizing from shared module (no local Broms duplicate)
  const bromsResult: BromsPileSizingResult = {
    ...shared.pileSizing,
    pileSection: shared.pileSection as 'W6x9' | 'W6x12' | 'C150x50x2.5',
    embedmentDepthM: shared.pileDepthM,
  };

  // Diagnostic +20% wind sensitivity using the same complete shared input path.
  const sensWindKmh = Math.round(input.basicWindSpeedKmh * 1.2);
  const sensitivity = recommendSharedFoundation({...input, basicWindSpeedKmh: sensWindKmh});
  const sensLateralShear = sensitivity.lateralShearPerPostKn;
  const sensFos = Number((bromsResult.lateralCapacityKn / Math.max(0.1, sensLateralShear)).toFixed(2));

  // Authoritative net reaction already includes tilt, dead load and overturning.
  // Do not substitute a second pressure-times-area coefficient here.

  const disclaimer =
    'Disclaimer: Automated structural recommendations and Broms sizing are preliminary screening estimates, not verified ASCE 7-22 / Eurocode 7 conformity results. A licensed Professional Engineer (PE) must perform site-specific geotechnical investigations (SPT/CPT boreholes) and pull-out/lateral load test verification prior to construction. Pile moment/capacity are forwarded from the shared unvalidated screen; wind sensitivity uses the shared reaction path but remains a legacy capacity screen. Neither is a conformity result.';

  const result: FoundationRecommendationResult = {
    assessmentStatus: 'unassessed',
    soilStrengthAssessment: unassessedSoilStrength('supplied_unverified'),
    foundationEvidence: assessFoundationEvidence(primary),
    input,
    primaryRecommendation: primary,
    recommendedPileSizing: bromsResult,
    allRankedOptions,
    windPressureQzKnM2: shared.windPressureQzKnM2,
    groundSnowPressureSkKnM2: shared.snowPressureSkKnM2,
    lateralShearPerPostKn: shared.lateralShearPerPostKn,
    upliftPerPostKn: shared.upliftPerPostKn,
    compressionPerPostKn: shared.compressionPerPostKn,
    sensitivityPlus20Wind: {
      windSpeedKmh: sensWindKmh,
      lateralShearPerPostKn: Number(sensLateralShear.toFixed(2)),
      fosLateral: sensFos,
      assessmentStatus: 'unassessed',
      legacyScreenPassed: sensFos >= 1.5,
      pileAdequate: false,
    },
    geotechnicalDisclaimer: disclaimer,
    reportMarkdown: '',
  };

  result.reportMarkdown = generateFoundationEngineeringReport(result);
  return result;
}

/**
 * Generates 6-Section Detailed Civil & Structural Engineering Report
 */
export function generateFoundationEngineeringReport(res: FoundationRecommendationResult): string {
  const p = res.recommendedPileSizing;
  const sens = res.sensitivityPlus20Wind;

  return `# Civil Foundation & Structural Mounting Recommendation Report
**Project Location / Site:** Lat ${res.input.latitude.toFixed(4)}°, Lng ${res.input.longitude.toFixed(4)}°
**Background References (applicability/conformity UNASSESSED):** ASCE 7-22 (Wind/Snow Loads) | Eurocode 7 (EN 1997-1) | IBC 2024 Chapter 18

---

## 1. Geotechnical & Telemetry Summary
- **Qualified soil design strength:** UNASSESSED; design values null. Numeric inputs below are diagnostic only.
- **Frost/heave design policy:** ${res.foundationEvidence.frost.status}; qualified minimum embedment null.
- **Broms applicability:** ${res.foundationEvidence.lateralPile.status}; qualified design embedment null.
- **Soil Classification:** ${res.input.soilClassification.toUpperCase()}
- **Diagnostic Bearing Input ($q_a$, unverified):** ${res.input.soilBearingCapacityKpa} kPa
- **Internal Friction Angle ($\phi$):** ${res.input.soilInternalFrictionAngleDeg}°
- **Cohesion ($c$):** ${res.input.soilCohesionKpa} kPa
- **Bulk Density ($\gamma$):** ${res.input.soilDensityKnM3} kN/m³
- **Local Frost Line Depth ($d_{frost}$):** ${res.input.frostDepthCm} cm

---

## 2. Environmental Load & Demand Analysis
- **Basic Wind Speed ($V_b$):** ${res.input.basicWindSpeedKmh} km/h $\\rightarrow$ Dynamic Pressure $q_z = ${res.windPressureQzKnM2}$ kN/m²
- **Ground Snow Load ($S_k$):** ${res.input.groundSnowLoadKgM2} kg/m² $\\rightarrow$ Snow Pressure $S_k = ${res.groundSnowPressureSkKnM2}$ kN/m²
- **Lateral Shear Demand ($H_u$ per post):** ${res.lateralShearPerPostKn} kN
- **Net Uplift Demand ($T_u$ per post):** ${res.upliftPerPostKn} kN
- **Total Compression Demand ($P_u$ per post):** ${res.compressionPerPostKn} kN

---

## 3. Foundation Typologies Multi-Criteria Ranking

| Rank | Typology | Suitability | Estimated CAPEX | Installation Speed | Diagnostic Heuristic (not site feasibility) |
| :---: | :--- | :---: | :---: | :---: | :--- |
${res.allRankedOptions.map(o => `| **${o.rank}** | **${o.nameEn}** | **${o.suitabilityScore}/100** | $${o.estimatedCapexUsdPerKw.toFixed(2)}/kW | ${o.installSpeedMwPerWeek} MW/wk | ${o.pros[0]} |`).join('\n')}

---

## 4. Preliminary Structural Sizing Screen (Broms assumptions UNASSESSED)
- **Assessment:** UNASSESSED — pile head restraint, failure regime, groundwater and section properties not established. Dimensions/FoS are legacy diagnostics, not an installation design.
- **Primary Recommendation:** **${res.primaryRecommendation.toUpperCase()}**
- **Selected Steel Profile:** **${p.pileSection}** (ASTM A992 Grade 50, $F_y = 345$ MPa)
- **Required Embedment Depth ($L$):** **${p.embedmentDepthM} m**
- **Frost Heave Minimum Embedment Threshold:** $d_{frost} + 1.0\\text{m} = ${p.minDepthForFrostM}\\text{ m}$ $\\rightarrow$ **LEGACY THRESHOLD ONLY; DESIGN UNASSESSED**
- **Calculated Ultimate Lateral Capacity ($H_{ult}$):** ${p.lateralCapacityKn} kN
- **Governing Bending Moment ($M_u$):** ${p.bendingMomentKnM} kN·m (Allowable: ${p.allowableMomentKnM} kN·m)
- **Factor of Safety (Lateral $FoS_H$):** **${p.fosLateral}** (Requirement: $\\ge 1.50$) $\\rightarrow$ **LEGACY DIAGNOSTIC; DESIGN UNASSESSED**
- **Factor of Safety (Bending $FoS_M$):** **${p.fosMoment}** (Requirement: $\\ge 1.50$) $\\rightarrow$ **LEGACY DIAGNOSTIC; DESIGN UNASSESSED**

---

## 5. Gust Sensitivity Analysis (+20% Extreme Wind)
- **Elevated Wind Speed:** ${sens.windSpeedKmh} km/h (+20% diagnostic perturbation; not a recurrence-period estimate)
- **Increased Lateral Shear Demand:** ${sens.lateralShearPerPostKn} kN
- **Resulting Factor of Safety ($FoS_{gust}$):** **${sens.fosLateral}**
- **Adequacy Status:** **UNASSESSED — legacy capacity sensitivity is not a pile-design approval**

---

## 6. Geotechnical Disclaimer & Structural Sign-off
${res.geotechnicalDisclaimer}
`;
}
