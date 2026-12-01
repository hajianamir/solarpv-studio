import { foundationRequiresSoilStrength } from './soilStrength';

/** Applicability, not a replacement frost-depth or Broms design method.
 * There is no qualified evidence-adoption channel in the present application.
 * Fixed legacy frost allowances and numerical FoS remain diagnostics only.
 */
export interface FoundationEvidenceAssessment {
  schemaVersion: 1;
  frost: {
    status: 'unassessed' | 'not_applicable';
    designMinimumEmbedmentM: null;
    reason: 'roof_only' | 'site_frost_and_heave_policy_unverified';
  };
  lateralPile: {
    status: 'unassessed' | 'not_applicable';
    designEmbedmentM: null;
    reason: 'not_a_broms_pile' | 'head_regime_groundwater_section_unverified';
  };
}

export function assessFoundationEvidence(foundationType: string): FoundationEvidenceAssessment {
  const ground = foundationRequiresSoilStrength(foundationType);
  const pile = ['rammed_steel_pile', 'ground_screw', 'pre_drilled_grouted_pile'].includes(foundationType);
  return {
    schemaVersion: 1,
    frost: {
      status: ground ? 'unassessed' : 'not_applicable',
      designMinimumEmbedmentM: null,
      reason: ground ? 'site_frost_and_heave_policy_unverified' : 'roof_only',
    },
    lateralPile: {
      status: pile ? 'unassessed' : 'not_applicable',
      designEmbedmentM: null,
      reason: pile ? 'head_regime_groundwater_section_unverified' : 'not_a_broms_pile',
    },
  };
}
