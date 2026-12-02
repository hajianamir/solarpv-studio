/** The upstream-grid screen owns active MW, not inverter/plant apparent MVA.
 * The legacy 0.44*MW numbers cannot establish a P-Q capability envelope.
 * No existing caller supplies an authenticated rating/curve admission contract.
 */
export function qualifyReactiveRating(activePowerMw: number) {
  return {
    schemaVersion: 'reactive-rating-assessment-v1' as const,
    activePowerMw: Number.isFinite(activePowerMw) && activePowerMw >= 0 ? activePowerMw : null,
    activePowerUnit: 'MW' as const,
    apparentNameplateMva: null,
    qualifiedReactiveCapabilityMvar: null,
    assessmentStatus: 'unassessed' as const,
    reason: 'apparent_nameplate_and_equipment_capability_curve_not_supplied' as const,
    legacyRangeBasis: 'diagnostic_0.44_times_active_MW_not_a_capability_rating' as const,
    interconnectionApproval: false as const,
  };
}
