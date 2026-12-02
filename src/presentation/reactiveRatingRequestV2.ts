import { z } from 'zod';

/** Declared ratings are not authenticated equipment evidence. This endpoint
 * evaluates only a necessary ideal S-circle bound, never an actual P-Q curve.
 */
export const ReactiveRatingRequestV2Schema = z.object({
  schemaVersion: z.literal('reactive-rating-request-v2'),
  powerBoundary: z.literal('same_ac_connection_point'),
  operatingActivePowerMw: z.number().finite().nonnegative(),
  apparentNameplateMva: z.number().finite().positive(),
  requestedPowerFactorMagnitude: z.number().finite().positive().max(1),
  reactiveDirection: z.enum(['injecting_capacitive', 'absorbing_inductive']),
  ratingDeclaration: z.object({
    source: z.string().trim().min(1).max(500),
    recordId: z.string().trim().min(1).max(200),
    conditions: z.string().trim().min(1).max(1000),
  }).strict(),
}).strict();

export function assessReactiveRatingRequestV2(input: unknown) {
  const request = ReactiveRatingRequestV2Schema.parse(input);
  const p = request.operatingActivePowerMw;
  const s = request.apparentNameplateMva;
  const pf = request.requestedPowerFactorMagnitude;
  if (p > s) throw new RangeError('Operating active MW cannot exceed declared apparent MVA in the ideal-circle screen');
  // Factored/normalized forms avoid squaring huge MVA or subtracting two
  // nearly equal squared nameplates. No clamping of invalid P>S inputs.
  const ratio = p / s;
  const idealCircleBoundMvar = s * Math.sqrt((1 - ratio) * (1 + ratio));
  const requestedMagnitudeMvar = p === 0 ? 0 : p * (Math.sqrt((1 - pf) * (1 + pf)) / pf);
  if (!Number.isFinite(idealCircleBoundMvar) || !Number.isFinite(requestedMagnitudeMvar)) {
    throw new RangeError('Reactive calculation exceeds the finite numerical domain');
  }
  return {
    contract: 'reactive-rating-response-v2' as const,
    input: request,
    units: { activePower: 'MW', apparentPower: 'MVA', reactivePower: 'Mvar' },
    signConvention: 'positive_Q_is_capacitive_injection_negative_Q_is_inductive_absorption' as const,
    idealCircleBoundMvar,
    requestedMagnitudeMvar,
    requestedSignedMvar: requestedMagnitudeMvar === 0 ? 0 : request.reactiveDirection === 'injecting_capacitive' ? requestedMagnitudeMvar : -requestedMagnitudeMvar,
    // Equivalent P <= S*PF avoids subtractive/square-root roundoff deciding
    // an exact declared boundary (e.g. P=3, S=5, PF=0.6). No tolerance added.
    idealCircleNecessaryConditionMet: p <= s * pf,
    necessaryConditionBasis: 'operating_active_MW_less_than_or_equal_to_declared_MVA_times_PF' as const,
    assessmentStatus: 'conditional_ideal_circle_screen_only' as const,
    declarationAuthenticated: false as const,
    equipmentCapabilityMvar: null,
    interconnectionCompliance: null,
    designApproval: false as const,
    limitations: [
      'A declared nameplate is not an authenticated manufacturer rating.',
      'The declared common AC connection point is not independently verified; unlike DC, AC, inverter and plant boundaries must not be combined.',
      'The S-circle is only an ideal necessary bound, not a manufacturer P-Q capability curve.',
      'Voltage, current, temperature, DC availability, plant losses and utility requirements are not evaluated.',
      'No inference of available Q at zero active power or plant-level operating approval is permitted.',
    ],
  };
}
