import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import express from 'express';
import { createResearchRouter } from '../src/server/researchApi';
import { type ResearchRequest, validateResearchResponse } from '../src/studies/researchApi';

async function withServer(check: (origin: string) => Promise<void>) {
  const app = express();
  // No implicit test user. Protected external-data review is tested separately
  // in test-foundation.ts and test-phase6-security.ts.
  app.use('/api/v1/research', createResearchRouter({ resolveIdentity: () => ({}) }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    await check(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

function run(origin: string, request: unknown) {
  return fetch(`${origin}/api/v1/research/run`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
  });
}

/** Prove the public model capability, actual token-free execution and SDK compatibility. */
export async function verifyResearchHttp(
  capability: string,
  requests: readonly ResearchRequest[],
  sdkScript: string,
  options: { invalidRequest?: unknown; sdkTimeoutMs?: number } = {},
) {
  assert.ok(requests.length > 0);
  await withServer(async origin => {
    const response = await fetch(`${origin}/api/v1/research/capabilities`);
    assert.equal(response.status, 200);
    const caps = await response.json();
    assert.equal(caps.enabled, true);
    assert.equal(caps.requiresAuthentication, false);
    assert.ok(Array.isArray(caps.operations));
    assert.equal(caps[capability], true, capability);
    for (const request of requests) {
      assert.ok(caps.operations.includes(request.operation), `Missing capability: ${request.operation}`);
      const result = await run(origin, request);
      assert.equal(result.status, 200, `Token-free ${request.operation} returned HTTP ${result.status}`);
      assert.equal(result.headers.get('cache-control'), 'no-store');
      assert.ok(result.headers.get('x-solarpv-job-id'));
      validateResearchResponse(await result.json(), request);
    }
  });

  // The largest direct suite uses all six requests per minute. Exercise the
  // SDK separately, without raising or disabling the production rate limit.
  await withServer(async origin => {
    const first = requests[0];
    const invalid = options.invalidRequest ?? { ...first, plan: { ...first.plan, extra: 1 } };
    const rejected = await run(origin, invalid);
    assert.equal(rejected.status, 400);
    assert.equal((await rejected.json()).code, 'INVALID_INPUT');
    const sdk = await promisify(execFile)(process.env.PVLIB_PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3'), ['-c', sdkScript, origin], {
      timeout: options.sdkTimeoutMs ?? 30_000,
    });
    console.log(sdk.stdout.trim());
  });
}
