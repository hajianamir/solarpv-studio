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
export function resolveSoilStrengthAssessment(city: Pick<ClimateCity, 'soilStrengthAssessment' | 'soilType'>, overrides?: SiteGeotechnicalOverrides): SoilStrengthAssessment {
  const supplied = ['soilType', 'soilBearingCapacityKpa', 'soilInternalFrictionAngleDeg', 'soilCohesionKpa', 'soilDensityKnM3'] as const;
  if (supplied.some((field) => overrides?.[field] !== undefined)) return unassessedSoilStrength('supplied_unverified');
  const parsed = SoilStrengthAssessmentSchema.safeParse(city.soilStrengthAssessment);
  return parsed.success ? parsed.data : unassessedSoilStrength('legacy_snapshot');
}

/** Soil bearing/strength is not applicable to roof-only mounting screens. */
export function foundationRequiresSoilStrength(foundationType: string): boolean {
  return !['rooftop_ballasted_block', 'rooftop_anchor_bolted', 'shed_roof_clamp_rail'].includes(foundationType);
}

/** Stable contract token, including unknown provenance, for snapshot invalidation. */
export function soilStrengthAssessmentToken(value?: SoilStrengthAssessment): string {
  const parsed = SoilStrengthAssessmentSchema.safeParse(value);
  return `soil-strength-v1:unassessed:null:${parsed.success ? parsed.data.reason : 'legacy_snapshot'}`;
}
/** Review legacy rock without deleting it or guessing a replacement geology.
 * Provenance is self-declared history, not authenticated site evidence.
 */
export function legacyRockReviewMessage(city: unknown, overrides?: unknown): string | null {
  if (!city || typeof city !== 'object' || Array.isArray(city)) return null;
  const record = city as Record<string, unknown>;
  if (record.soilType !== 'rocky_limestone') return null;
  const supplied = overrides && typeof overrides === 'object' && !Array.isArray(overrides)
    ? (overrides as Record<string, unknown>).soilType : undefined;
  const provenance = record.fieldProvenance && typeof record.fieldProvenance === 'object'
    ? (record.fieldProvenance as Record<string, unknown>).soilType : undefined;
  const source = provenance && typeof provenance === 'object'
    ? (provenance as Record<string, unknown>).sourceKind : undefined;
  if (supplied === 'rocky_limestone' || source === 'user_input') {
    return 'Legacy rock classification and supplied numbers were preserved as user-supplied, unverified screening inputs. Site geotechnical evidence is required; design strength remains null.';
  }
  if (source === 'provider_derived' || source === 'local_model' || source === 'provider_value') {
    return 'Legacy rock classification has provider/model provenance, which cannot establish rock from texture. Classification and numeric inputs were preserved for review, not adopted as design strength (null). Obtain site geotechnical evidence.';
  }
  return 'Legacy rock classification has unknown origin. Classification and numeric inputs were preserved without guessing replacement geology. Site verification is required; design strength remains null.';
}
