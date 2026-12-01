import { SOIL_NEGATIVE_CACHE_TTL_MS } from '../src/engine/dataGateway/soilDataProvider';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const directory = mkdtempSync(join(tmpdir(), 'soil-unassessed-http-'));
const database = join(directory, 'disposable.json');
process.env.SOLARPV_DB_FILE = database;
process.env.NODE_ENV = 'test';
process.env.REAL_INTERNET = 'true';
delete process.env.VITE_REAL_INTERNET;
const originalFetch = globalThis.fetch;
const originalNow = Date.now;
let clockOffset = 0;
Date.now = () => originalNow() + clockOffset;
const { ExternalDataGateway } = await import('../src/engine/dataGateway/externalDataGateway');
const gateway = ExternalDataGateway.getInstance();
// Use analytical fixtures for unrelated services; the soil HTTP acquisition,
// parser, comprehensive facade and application HTTP handler remain real.
gateway.climateProvider.fetchClimateResource = async (lat, lng) => gateway.climateProvider.computeAnalyticalClimateResource(lat, lng, true);
gateway.climateProvider.reverseGeocodeNominatim = async () => 'Synthetic soil boundary test';
gateway.structuralProvider.fetchStructuralHazard = async (lat, lng) => gateway.structuralProvider.computeAnalyticalHazard(lat, lng, true);
let providerCalls = 0;
let useSupportedTexture = false;
let upstreamUnavailable = false;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  if (url.hostname === '127.0.0.1') return originalFetch(input, init);
  assert.equal(url.hostname, 'rest.isric.org', 'Unexpected external request');
  providerCalls++;
  if (upstreamUnavailable) return new Response('{}', { status: 503 });
  const values = { clay: 100, sand: useSupportedTexture ? 700 : 500, silt: useSupportedTexture ? 200 : 400, phh2o: 70 };
  return new Response(JSON.stringify({ properties: { layers: Object.entries(values).map(([name, mean]) => ({
    name, depths: [{ label: '0-30cm', values: { mean } }],
  })) } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}) as typeof fetch;
const { app } = await import('../server');
// Server bootstrap may seed its disposable database. Only subsequent gateway
// requests are under test; preserve and compare the exact initialized bytes.
const initialDatabase = existsSync(database) ? readFileSync(database) : null;
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const address = server.address();
assert.ok(address && typeof address === 'object');
try {
  const url = `http://127.0.0.1:${address.port}/api/v1/gateway/site?lat=35&lng=51`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url);
    assert.equal(response.status, 502);
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
    const body = await response.json();
    assert.equal(body.ok, false);
    assert.match(body.error, /unassessed/);
    assert.equal('climateCity' in body, false);
    assert.equal('soilProperties' in body, false);
  }
  assert.equal(providerCalls, 1, 'typed domain errors are negatively cached, not retried immediately');
  clockOffset += SOIL_NEGATIVE_CACHE_TTL_MS + 1;
  useSupportedTexture = true;
  const response = await fetch(url);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.climateCity.soilType, 'loose_sand');
  assert.equal(body.soilProperties.soilClassification, 'loose_sand');
  assert.equal(providerCalls, 2);
  // Criterion R1-C4 concerns unsupported evidence, not transport unavailability.
  // Freeze the different, explicitly estimated transport-fallback contract at
  // the actual HTTP boundary so future reports cannot conflate the two cases.
  upstreamUnavailable = true;
  const unavailable = await fetch(url.replace('lat=35&', 'lat=36&'));
  assert.equal(unavailable.status, 200);
  assert.match(unavailable.headers.get('cache-control') ?? '', /no-store/);
  const fallback = await unavailable.json();
  assert.equal(fallback.ok, true);
  assert.equal(fallback.isSoilLive, false);
  assert.equal(fallback.live, false);
  assert.equal(fallback.soilProperties.estimatedFromGlobalModel, true);
  assert.equal(fallback.soilProperties.metadata.sourceProvider, 'REGIONAL_ANALYTICAL_MODEL');
  assert.equal(fallback.soilProperties.fieldProvenance.soilBearingCapacityKpa.sourceKind, 'local_model');
  assert.equal(fallback.climateCity.soilBearingCapacityKpa, fallback.soilProperties.soilBearingCapacityKpa);
  assert.equal(providerCalls, 3);
  assert.deepEqual(existsSync(database) ? readFileSync(database) : null, initialDatabase, 'Read-only gateway must preserve initialized database bytes');
  console.log('PASS R1 HTTP: repeated unsupported provider texture cannot publish a ClimateCity/soil strength; no-cache 502; supported recovery returns 200; upstream 503 is distinctly estimated/non-live HTTP 200; disposable database untouched.');
} finally {
  Date.now = originalNow;
  globalThis.fetch = originalFetch;
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  rmSync(directory, { recursive: true, force: true });
}
