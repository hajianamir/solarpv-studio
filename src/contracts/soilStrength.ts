import { z } from 'zod';
import type { SoilStrengthAssessment, ClimateCity, SiteGeotechnicalOverrides } from '../engine/types/climateTypes';

/** No existing provider/user-input channel authenticates geotechnical strength. */
export const SoilStrengthAssessmentSchema = z.object({
  schemaVersion: z.literal(1),
  status: z.literal('unassessed'),
  designEligible: z.literal(false),
  designValues: z.null(),
  reason: z.enum(['texture_only', 'analytical_estimate', 'legacy_snapshot', 'supplied_unverified']),
});

export function unassessedSoilStrength(reason: SoilStrengthAssessment['reason']): SoilStrengthAssessment {
  return { schemaVersion: 1, status: 'unassessed', designEligible: false, designValues: null, reason };
}

/** Numeric legacy fields survive as screening inputs, never qualified strength. */
export function resolveSoilStrengthAssessment(city: ClimateCity, overrides?: SiteGeotechnicalOverrides): SoilStrengthAssessment {
  const supplied = ['soilType', 'soilBearingCapacityKpa', 'soilInternalFrictionAngleDeg', 'soilCohesionKpa', 'soilDensityKnM3'] as const;
  if (supplied.some((field) => overrides?.[field] !== undefined)) return unassessedSoilStrength('supplied_unverified');
  const parsed = SoilStrengthAssessmentSchema.safeParse(city.soilStrengthAssessment);
  return parsed.success ? parsed.data : unassessedSoilStrength('legacy_snapshot');
}

