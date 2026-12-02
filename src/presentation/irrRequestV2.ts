import { z } from 'zod';
import { PeriodicIrrInputSchema } from '../contracts/periodicIrr';
import { assessPeriodicIrr } from '../engine/core/periodicIrr';

/** Opt-in policy: one conventional periodic investment, not an all-roots API. */
export const IrrRequestV2Schema = PeriodicIrrInputSchema.extend({
  schemaVersion: z.literal('irr-request-v2'),
}).strict();

export const IRR_V2_POLICY = {
  contract: 'irr-response-v2',
  rootPolicy: 'conventional_single_sign_change_only',
  rateUnit: 'fraction_per_annual_period',
  irrPctUnit: 'percent_per_annual_period',
  rateDomain: [-0.9, 10],
  maximumPeriods: 100,
  enumeratesAllRoots: false,
  financialAdoptionEligible: false,
} as const;

export function assessIrrRequestV2(input: unknown) {
  const { schemaVersion, ...cashFlowInput } = IrrRequestV2Schema.parse(input);
  return {
    requestSchemaVersion: schemaVersion,
    ...IRR_V2_POLICY,
    input: cashFlowInput,
    // Keep the bounded numerical owner's status, unavailable reasons and
    // normalized residual unchanged. No legacy solver fallback or root picking.
    result: assessPeriodicIrr(cashFlowInput),
  };
}
