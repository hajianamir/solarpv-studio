import { z } from 'zod';

/** An explicit unit boundary, not a magnitude-based migration of legacy epochs. */
export const SolarPositionRequestV2Schema = z.object({
  schemaVersion: z.literal('solar-position-request-v2'),
  latitudeDeg: z.number().finite().min(-90).max(90),
  longitudeDeg: z.number().finite().min(-180).max(180),
  utcTimestamp: z.object({
    value: z.number().finite().positive(),
    unit: z.enum(['unix_seconds', 'unix_milliseconds']),
  }).strict(),
}).strict();

export function resolveSolarPositionRequestV2(input: unknown) {
  const body = SolarPositionRequestV2Schema.parse(input);
  const utcTimestampSeconds = body.utcTimestamp.unit === 'unix_milliseconds'
    ? body.utcTimestamp.value / 1000 : body.utcTimestamp.value;
  // The legacy numerical owner guesses milliseconds at 1e11. Do not let a
  // declared seconds input cross that boundary and be silently reinterpreted.
  // This is an adapter compatibility bound, not an accuracy/domain claim.
  if (!(utcTimestampSeconds > 0 && utcTimestampSeconds < 1e11)) {
    throw new RangeError('Explicit UTC seconds must be greater than zero and less than 100000000000 for the current solar-position adapter');
  }
  return { body, utcTimestampSeconds };
}
