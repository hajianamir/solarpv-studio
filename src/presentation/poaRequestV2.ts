import { z } from 'zod';
import { resolvePoaAzimuthRequest } from './poaAzimuthRequest';

/** Versioned, replayable request boundary. No guessed azimuths or aliases. */
export const PoaRequestV2Schema = z.object({
  schemaVersion: z.literal('poa-request-v2'),
  ghi: z.number().finite().nonnegative(),
  dni: z.number().finite().nonnegative(),
  dhi: z.number().finite().nonnegative(),
  tiltDeg: z.number().finite().min(0).max(90),
  sunZenithDeg: z.number().finite().min(0).max(180),
  surfaceAzimuthDeg: z.number().finite(),
  surfaceAzimuthConvention: z.enum(['north_clockwise', 'south_zero']),
  sunAzimuthNorthDeg: z.number().finite(),
}).strict();

export function resolvePoaRequestV2(input: unknown) {
  const body = PoaRequestV2Schema.parse(input);
  const normalized = resolvePoaAzimuthRequest({
    surfaceAzimuthDeg: body.surfaceAzimuthDeg,
    surfaceAzimuthConvention: body.surfaceAzimuthConvention,
    sunAzimuthDeg: body.sunAzimuthNorthDeg,
  });
  return {
    body,
    azimuth: { ...normalized, contract: 'poa-azimuth-v2' as const, legacyDefaultUsed: false as const },
  };
}
