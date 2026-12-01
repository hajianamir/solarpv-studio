import assert from 'node:assert/strict';
import { SoilDataProvider, UnsupportedSoilTextureError, SOIL_NEGATIVE_CACHE_TTL_MS, SOIL_NEGATIVE_CACHE_MAX_ENTRIES } from '../src/engine/dataGateway/soilDataProvider';

const originalFetch = globalThis.fetch;
const originalNow = Date.now;
let clockOffset = 0;
Date.now = () => originalNow() + clockOffset;
const originalNodeFlag = process.env.REAL_INTERNET;
const originalViteFlag = process.env.VITE_REAL_INTERNET;
const payload = (clay: number, sand: number, silt: number, density?: number) => ({
  properties: { layers: Object.entries({
    clay: clay * 10, sand: sand * 10, silt: silt * 10,
    ...(density === undefined ? {} : { bdod: density * 100 }), phh2o: 70,
  }).map(([name, mean]) => ({ name, depths: [{ label: '0-30cm', values: { mean } }] })) },
});
const unsupported = [
  [10, 50, 40, undefined], [10, 50, 40, 1.49], [20, 40, 40, 1.6],
  [0, 0, 100, 1.45], [34.9, 44.9, 20.2, 1.5], [10, 69.9, 20.1, 1.49],
] as const;
function isUnassessed(error: unknown): error is UnsupportedSoilTextureError {
  assert.ok(error instanceof UnsupportedSoilTextureError);
  assert.equal(error.code, 'SOIL_STRENGTH_UNASSESSED');
  assert.equal(error.assessmentStatus, 'unassessed');
  assert.match(error.message, /site-specific geotechnical/);
  assert.equal('bearingKpa' in error, false);
  assert.equal('soilClassification' in error, false);
  return true;
}

try {
  const provider = new SoilDataProvider();
  for (const [clay, sand, silt, density] of unsupported) {
    assert.throws(() => provider.parseSoilGridsResponse(35, 51, payload(clay, sand, silt, density)), (error) => {
      assert.ok(isUnassessed(error));
      assert.deepEqual(error.texture, { clayPercent: clay, sandPercent: sand, siltPercent: silt, bulkDensityGPerCm3: density ?? 1.45 });
      assert.equal(Object.isFrozen(error.texture), true);
      return true;
    });
  }
  // Existing supported correlations remain screening-only; no replacement model
  // or independent geotechnical calibration is asserted by these fixtures.
  for (const [clay, sand, silt, density, expected] of [
    [35, 30, 35, 1.45, 'medium_clay'], [10, 70, 20, 1.49, 'loose_sand'],
    [10, 50, 40, 1.5, 'dense_sand_gravel'], [0, 100, 0, undefined, 'loose_sand'],
  ] as const) {
    const result = provider.parseSoilGridsResponse(35, 51, payload(clay, sand, silt, density));
    assert.equal(result.soilClassification, expected);
    assert.match(result.geotechnicalDisclaimer ?? '', /DO NOT replace/);
    assert.notEqual(result.soilClassification, 'rocky_limestone');
    const restored = JSON.parse(JSON.stringify(result));
    assert.equal(restored.soilClassification, expected);
    assert.equal(restored.soilBearingCapacityKpa, result.soilBearingCapacityKpa);
    for (const field of ['soilBearingCapacityKpa', 'soilInternalFrictionAngleDeg', 'soilCohesionKpa']) {
      assert.equal(restored.fieldProvenance[field].sourceKind, result.fieldProvenance[field].sourceKind);
      assert.equal(restored.fieldProvenance[field].value, result.fieldProvenance[field].value);
    }
  }

  process.env.REAL_INTERNET = 'true';
  delete process.env.VITE_REAL_INTERNET;
  let requests = 0;
  let supported = false;
  globalThis.fetch = (async () => {
    requests++;
    return new Response(JSON.stringify(supported ? payload(10, 70, 20, 1.45) : payload(10, 50, 40)), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
  const remote = new SoilDataProvider();
  // More than failureThreshold consecutive unsupported responses must not open
  // the transport breaker, substitute analytical strengths, or cache a success.
  for (let attempt = 0; attempt < 5; attempt++) {
    await assert.rejects(remote.fetchSoilProperties(35, 51), isUnassessed);
  }
  assert.equal(requests, 1, 'repeated unsupported responses use typed negative cache');
  clockOffset += SOIL_NEGATIVE_CACHE_TTL_MS + 1;
  supported = true;
  const recovered = await remote.fetchSoilProperties(35, 51);
  assert.equal(requests, 2);
  assert.equal(recovered.soilClassification, 'loose_sand');
  const cached = await remote.fetchSoilProperties(35, 51);
  assert.equal(requests, 2);
  assert.equal(cached.metadata.isCached, true);
  assert.equal(cached.soilClassification, 'loose_sand');

  // Bounded cardinality, eviction, cancellation on a cache hit and TTL retry.
  supported = false;
  const bounded = new SoilDataProvider();
  const beforeBound = requests;
  for (let i = 0; i <= SOIL_NEGATIVE_CACHE_MAX_ENTRIES; i++) {
    await assert.rejects(bounded.fetchSoilProperties(30 + i / 1000, 50), isUnassessed);
  }
  assert.equal(requests - beforeBound, SOIL_NEGATIVE_CACHE_MAX_ENTRIES + 1);
  const beforeEviction = requests;
  await assert.rejects(bounded.fetchSoilProperties(30, 50), isUnassessed);
  assert.equal(requests, beforeEviction + 1, 'oldest negative key evicted at capacity');
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(bounded.fetchSoilProperties(30, 50, { signal: abort.signal }), { name: 'AbortError' });
  assert.equal(requests, beforeEviction + 1, 'pre-aborted cache hit never starts upstream');
  await assert.rejects(bounded.fetchSoilProperties(30, 50), isUnassessed);
  assert.equal(requests, beforeEviction + 1);
  clockOffset += SOIL_NEGATIVE_CACHE_TTL_MS;
  supported = true;
  assert.equal((await bounded.fetchSoilProperties(30, 50)).soilClassification, 'loose_sand');
  assert.equal(requests, beforeEviction + 2, 'TTL expiry retries provider and permits supported recovery');

  // Actual transport failures retain the documented estimated fallback. This
  // assertion is distinct from unsupported complete provider texture rejection.
  globalThis.fetch = (async () => new Response('{}', { status: 503 })) as typeof fetch;
  const unavailable = await new SoilDataProvider().fetchSoilProperties(35, 51);
  assert.equal(unavailable.estimatedFromGlobalModel, true);
  assert.equal(unavailable.metadata.sourceProvider, 'REGIONAL_ANALYTICAL_MODEL');
  process.env.REAL_INTERNET = 'false';
  const offline = await new SoilDataProvider().fetchSoilProperties(35, 51);
  assert.equal(offline.estimatedFromGlobalModel, true);
  console.log('PASS R1: unsupported texture fails closed; no rock/strength substitution, transport-breaker bypass or cached unsafe result; supported, recovered, cached, transport-fallback and offline paths retained.');
} finally {
  Date.now = originalNow;
  globalThis.fetch = originalFetch;
  if (originalNodeFlag === undefined) delete process.env.REAL_INTERNET;
  else process.env.REAL_INTERNET = originalNodeFlag;
  if (originalViteFlag === undefined) delete process.env.VITE_REAL_INTERNET;
  else process.env.VITE_REAL_INTERNET = originalViteFlag;
}
