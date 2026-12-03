/**
 * Broms (1964) Lateral Bearing Capacity Method for Driven Piles
 * SolarPV Studio v3.0 - Geotechnical & Foundation Engineering Engine
 *
 * Background references only; simplified screening equations below are not a
 * verified implementation or conformity assessment of these sources:
 * - Broms, B.B. (1964): Lateral Resistance of Piles in Cohesive and Cohesionless Soils
 * - FHWA-NHI-16-009 / GEC 012: Design and Construction of Driven Pile Foundations
 * - Eurocode 7 (EN 1997-1) §7.6: Transverse actions on piles
 * - ASCE 7-22 §27.3 / Iranian National Building Code Part 7 (مبحث ۷ مقررات ملی ساختمان)
 */

import { type SoilType } from '../structuralEngine';

/**
 * Steel pile section property table used by the Broms lateral screen.
 *
 * Widths are the nominal pile width D entering the Broms short-pile equations
 * (for a W-shape, the flange width; for a cold-formed C, the section depth).
 * Allowable moment is Zx * Fy with Fy = 345 MPa (50 ksi), the legacy screen
 * assumption carried over from the previous inline constants.
 *
 * These are nominal catalog-style dimensions, NOT mill-certified section
 * properties; the returned assessmentStatus remains 'unassessed' regardless.
 * Widths are expressed in metres.
 */
export interface PileSectionProperty {
  id: string;
  /** Nominal width D used by the Broms equations (m). */
  widthM: number;
  /** Allowable bending moment Zx * Fy (kN·m). */
  allowableMomentKnM: number;
}

export const PILE_SECTION_TABLE: Record<string, PileSectionProperty> = Object.freeze({
  'C150x50x2.5': { id: 'C150x50x2.5', widthM: 0.150, allowableMomentKnM: 12.1 },
  'W6x9':        { id: 'W6x9',        widthM: 0.102, allowableMomentKnM: 31.4 },
  'W6x12':       { id: 'W6x12',       widthM: 0.152, allowableMomentKnM: 41.4 },
} as const);

export interface BromsPileSizingResult {
  pileSection: string;
  embedmentDepthM: number;
  lateralDepthM: number;
  minDepthForFrostM: number;
  lateralCapacityKn: number;
  appliedLateralShearKn: number;
  bendingMomentKnM: number;
  allowableMomentKnM: number;
  fosLateral: number;
  fosMoment: number;
  /** Unavailable design assessment: current inputs cannot establish regime/head/groundwater. */
  assessmentStatus: 'unassessed';
  legacyScreenPassed: boolean;
  /** @deprecated Safety cannot be established by this legacy screen; always false. */
  isFosSafe: boolean;
  isSearchLimitExhausted?: boolean;
  notes: string;
}

/**
 * Broms (1964) lateral bearing capacity method for driven piles.
 * Single source of truth for pile sizing across all engines, benchmarks, and UI.
 *
 * @param lateralShearKn Applied horizontal shear force at top of post (kN)
 * @param clearanceHeightM Height of pile head above ground surface (lever arm e, m)
 * @param frostDepthM Frost penetration depth at site (m)
 * @param soilClass Soil geotechnical classification
 * @param qaKpa Allowable soil bearing capacity (kPa)
 * @param phiDeg Angle of internal friction (degrees)
 * @param cohesionKpa Undrained shear strength / cohesion (kPa)
 * @param densityKnM3 Moist/saturated unit weight of soil (kN/m³)
 * @param targetFos Minimum required lateral factor of safety (default 1.75 per Eurocode 7 / FHWA)
 */
export function calculateBromsPileSizing(
  lateralShearKn: number,
  clearanceHeightM: number,
  frostDepthM: number,
  soilClass: SoilType,
  qaKpa: number,
  phiDeg: number,
  cohesionKpa: number,
  densityKnM3: number,
  targetFos: number = 1.75
): BromsPileSizingResult {
  const minDepthForFrost = Number((frostDepthM + 1.0).toFixed(2));
  const leverArmM = Math.max(0.1, clearanceHeightM);

  const cohesionless = soilClass !== 'medium_clay';
  const phiRad = (phiDeg * Math.PI) / 180.0;
  const kp = Math.pow(Math.tan(Math.PI / 4 + phiRad / 2), 2);
  const gamma = densityKnM3 > 0 ? densityKnM3 : 18.0;
  const cu = Math.max(25, cohesionKpa);

  // Cohesionless minimum lateral FoS is floored at 1.8 (legacy screen floor).
  const lateralTargetFos = cohesionless ? Math.max(targetFos, 1.8) : targetFos;

  /**
   * Core Broms short-pile lateral search at a FIXED pile width D.
   * Returns the required embedment, the ultimate lateral capacity at that
   * embedment, and whether the 4.0 m search limit was exhausted.
   *
   * Cohesive (FHWA-NHI-16-009 §10.4.4 free-headed short pile):
   *   solve e + 1.5*D + f/2 = L, then Hu = 9 * su * D * f.
   * Cohesionless (Broms short pile):
   *   Hu = 0.5 * gamma * D * L^3 * Kp / (e + L).
   */
  const searchLateral = (pileWidthD: number): {
    requiredDepthM: number;
    ultimateLateralCapacityKn: number;
    searchExhausted: boolean;
  } => {
    let requiredDepthM = minDepthForFrost;
    let ultimateLateralCapacityKn = 0;
    let searchExhausted = false;

    let testL = 0.8;
    while (testL <= 4.0) {
      let cap: number;
      if (cohesionless) {
        cap = (0.5 * gamma * pileWidthD * Math.pow(testL, 3) * kp) / (leverArmM + testL);
      } else {
        const f = 2.0 * (testL - 1.5 * pileWidthD - leverArmM);
        cap = f > 0 ? 9.0 * cu * pileWidthD * f : 0;
      }
      if (cap >= lateralShearKn * lateralTargetFos) {
        requiredDepthM = Number(testL.toFixed(2));
        ultimateLateralCapacityKn = Number(cap.toFixed(1));
        return { requiredDepthM, ultimateLateralCapacityKn, searchExhausted };
      }
      testL = Number((testL + 0.1).toFixed(2));
    }

    // Search limit exhausted: report capacity at the 4.0 m maximum embedment.
    searchExhausted = true;
    requiredDepthM = 4.0;
    let capAtLimit: number;
    if (cohesionless) {
      capAtLimit = (0.5 * gamma * pileWidthD * Math.pow(4.0, 3) * kp) / (leverArmM + 4.0);
    } else {
      const f4 = Math.max(0, 2.0 * (4.0 - 1.5 * pileWidthD - leverArmM));
      capAtLimit = 9.0 * cu * pileWidthD * f4;
    }
    ultimateLateralCapacityKn = Number(capAtLimit.toFixed(1));
    return { requiredDepthM, ultimateLateralCapacityKn, searchExhausted };
  };

  /** Select the lightest section whose allowable moment covers the demand. */
  const selectSection = (momentKnM: number, shearKn: number): PileSectionProperty => {
    if (momentKnM < 8.0 && shearKn < 6.0) return PILE_SECTION_TABLE['C150x50x2.5'];
    if (momentKnM > 25.0 || shearKn > 15.0) return PILE_SECTION_TABLE['W6x12'];
    return PILE_SECTION_TABLE['W6x9'];
  };

  //
  // Two-pass section/depth resolution.
  //
  // The Broms capacity depends on the pile width D, but the governing section
  // depends on the bending moment, which in turn depends on the required depth.
  // The previous implementation broke this dependency by assuming a single
  // fixed D = 0.15 m for every section. That OVERESTIMATED capacity for the
  // lightest section (W6x9 flange width is ~102 mm, not 150 mm) — an
  // unconservative bias — and underestimated it for W6x12.
  //
  // Pass 1 sizes with the W6x9 reference width to obtain an initial depth and
  // moment, selects a section, then Pass 2 re-sizes with that section's actual
  // width and re-selects. Iterating to a fixed point keeps the section, depth
  // and width mutually consistent.
  //
  let section = PILE_SECTION_TABLE['W6x9'];
  let pileWidthD = section.widthM;
  let pass1 = searchLateral(pileWidthD);
  let requiredDepthM = pass1.requiredDepthM;
  let ultimateLateralCapacityKn = pass1.ultimateLateralCapacityKn;
  let searchExhausted = pass1.searchExhausted;

  let bendingMomentKnM = Number((lateralShearKn * (leverArmM + 0.3 * requiredDepthM)).toFixed(2));
  section = selectSection(bendingMomentKnM, lateralShearKn);

  // Iterate to a fixed point: re-size with the selected section's real width,
  // re-select the section from the updated moment, and stop when neither the
  // width nor the section id changes. Bounded to 5 iterations so it always
  // terminates even if a two-section oscillation were ever encountered.
  for (let i = 0; i < 5; i++) {
    const prevWidth = pileWidthD;
    const prevSectionId = section.id;
    pileWidthD = section.widthM;
    pass1 = searchLateral(pileWidthD);
    requiredDepthM = pass1.requiredDepthM;
    ultimateLateralCapacityKn = pass1.ultimateLateralCapacityKn;
    searchExhausted = pass1.searchExhausted;
    bendingMomentKnM = Number((lateralShearKn * (leverArmM + 0.3 * requiredDepthM)).toFixed(2));
    section = selectSection(bendingMomentKnM, lateralShearKn);
    if (pileWidthD === prevWidth && section.id === prevSectionId) break;
  }

  const allowableMomentKnM = section.allowableMomentKnM;
  const pileSection = section.id;
  const lateralDepthM = requiredDepthM;
  const effectiveEmbedmentDepthM = Math.max(requiredDepthM, minDepthForFrost);

  const fosLateral = Number((ultimateLateralCapacityKn / Math.max(0.1, lateralShearKn)).toFixed(2));
  const fosMoment = Number((allowableMomentKnM / Math.max(0.1, bendingMomentKnM)).toFixed(2));
  const isSafe = !searchExhausted && fosLateral >= 1.5 && fosMoment >= 1.5 && effectiveEmbedmentDepthM >= minDepthForFrost;

  const notes = searchExhausted
    ? `[FAILED / UNASSESSED] Broms lateral capacity search limit (4.0m) exhausted: Applied lateral shear (${lateralShearKn.toFixed(2)} kN) exceeds soil capacity at maximum embedment (FoS_lateral = ${fosLateral} < 1.5). Pile lateral stability failed without larger pile section, ground anchors, or tiebacks.`
    : !isSafe
    ? `[INSUFFICIENT] Broms lateral capacity insufficient (FoS_lateral = ${fosLateral}, FoS_moment = ${fosMoment}, L = ${effectiveEmbedmentDepthM}m vs frost ${minDepthForFrost}m).`
    : `Selected ${pileSection} satisfies Broms lateral equilibrium with FoS=${fosLateral} and frost heave embedment constraint (L=${effectiveEmbedmentDepthM}m >= ${minDepthForFrost}m).`;

  return {
    pileSection,
    embedmentDepthM: effectiveEmbedmentDepthM,
    lateralDepthM,
    minDepthForFrostM: minDepthForFrost,
    lateralCapacityKn: ultimateLateralCapacityKn,
    appliedLateralShearKn: Number(lateralShearKn.toFixed(2)),
    bendingMomentKnM,
    allowableMomentKnM,
    fosLateral,
    fosMoment,
    assessmentStatus: 'unassessed',
    legacyScreenPassed: isSafe,
    isFosSafe: false,
    isSearchLimitExhausted: searchExhausted,
    notes: `UNASSESSED: head restraint, short/long failure regime, groundwater/effective unit weight, and verified section properties are missing. Legacy dimensions/FoS are diagnostic only; not approved pile sizing. ${notes}`,
  };
}

/**
 * Calculate the required embedment depth (m) to achieve a target uplift factor of safety.
 * Derived by inverting the skin-friction uplift formula:
 *   For cohesionless soil: T_ult = beta * (gamma * L / 2) * (pi * D) * L = 0.5 * beta * gamma * pi * D * L^2
 *   Therefore: L_req = sqrt( T_demand * targetFos / (0.5 * beta * gamma * pi * D) )
 *   For cohesive soil: T_ult = alpha * su * (pi * D) * L
 *   Therefore: L_req = T_demand * targetFos / (alpha * su * pi * D)
 */
export function calculateRequiredEmbedmentForUplift(
  upliftDemandPerPostKn: number,
  soilType: SoilType,
  diameterM: number = 0.15,
  cohesionKpa: number = 15,
  densityKnM3: number = 18.0,
  minFrostDepthM: number = 0.3,
  targetFos: number = 2.0
): number {
  if (upliftDemandPerPostKn <= 0) {
    return 0.5;
  }

  const perimeterM = Math.PI * diameterM;
  const targetCapacityKn = upliftDemandPerPostKn * targetFos;
  let depthFromUplift = 0.5;

  if (soilType === 'medium_clay') {
    const su = Math.max(25, cohesionKpa);
    const alpha = su < 50 ? 0.5 : 0.35;
    depthFromUplift = targetCapacityKn / (alpha * su * perimeterM);
  } else {
    const beta =
      soilType === 'dense_sand_gravel' ? 0.5
      : soilType === 'loose_sand' ? 0.3
      : 0.4;
    const gamma = Math.max(14, densityKnM3);
    // T_ult = 0.5 * beta * gamma * perimeter * L^2
    const coef = 0.5 * beta * gamma * perimeterM;
    depthFromUplift = Math.sqrt(targetCapacityKn / coef);
  }

  return Number(Math.max(0.5, depthFromUplift).toFixed(2));
}
