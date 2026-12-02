/** Compatibility policy for the existing numerical owner, not a twilight model.
 * Zenith is the supplied geometric angle. No provider night flag, atmospheric
 * refraction, terrain horizon or weather provenance is inferred from it.
 */
export function describePoaHorizonPolicy(input: { sunZenithDeg: number; ghi: number; dni: number; dhi: number }) {
  const cutoffApplied = input.sunZenithDeg >= 90;
  return {
    contract: 'poa-geometric-horizon-cutoff-v1' as const,
    policy: 'zero_all_terms_at_zenith_greater_than_or_equal_to_90' as const,
    cutoffApplied,
    nonzeroIrradianceSuppressed: cutoffApplied && (input.ghi > 0 || input.dni > 0 || input.dhi > 0),
    twilightDiffuseModelled: false as const,
    horizonObstructionModelled: false as const,
    irradianceProvenanceEstablished: false as const,
    physicalApplicabilityValidated: false as const,
  };
}
