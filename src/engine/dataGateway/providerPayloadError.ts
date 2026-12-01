/** Explicit acquisition-boundary classification, independent of error wording. */
export class ProviderPayloadError extends Error {
  readonly code = 'PROVIDER_PAYLOAD_INVALID';
  readonly cause: unknown;
  constructor(readonly provider: string, cause: unknown) {
    super(`${provider} payload could not be decoded or interpreted`);
    Object.defineProperty(this, 'cause', { value: cause, enumerable: false });
    this.name = 'ProviderPayloadError';
  }
}

/** Only wrap decoding/interpretation, never the fetch, HTTP status, or caller abort. */
export async function interpretProviderPayload<T>(provider: string, interpret: () => Promise<T> | T): Promise<T> {
  try {
    return await interpret();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    if (error instanceof ProviderPayloadError) throw error;
    throw new ProviderPayloadError(provider, error);
  }
}
