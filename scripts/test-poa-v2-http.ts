import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolvePoaRequestV2 } from '../src/presentation/poaRequestV2';
import { calculateSolarPosition } from '../src/engine/solarPvEngine';

const directory = mkdtempSync(join(tmpdir(), 'poa-v2-http-'));
process.env.NODE_ENV = 'test';
process.env.SOLARPV_DB_FILE = join(directory, 'disposable.json');
process.env.VITE_REAL_INTERNET = 'false';
const { app } = await import('../server');
const initialDatabase = existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null;
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const address = server.address();
assert.ok(address && typeof address === 'object');
const post = (version: number, body: unknown) => fetch(`http://127.0.0.1:${address.port}/api/v${version}/solar/poa`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const base = { schemaVersion: 'poa-request-v2', ghi: 500, dni: 700, dhi: 100, tiltDeg: 30, sunZenithDeg: 50,
  surfaceAzimuthDeg: 180, surfaceAzimuthConvention: 'north_clockwise', sunAzimuthNorthDeg: 180 };
try {
  let cases = 0;
  for (const latitude of [-35, 0, 35]) {
    const sun = calculateSolarPosition(latitude, 0, Date.UTC(2025, 5, 21, 12) / 1000);
    for (const north of [0, 90, 180, 270]) {
      const northBody = { ...base, sunZenithDeg: sun.zenithDeg, sunAzimuthNorthDeg: sun.azimuthDeg, surfaceAzimuthDeg: north };
      const southBody = { ...northBody, surfaceAzimuthDeg: north - 180, surfaceAzimuthConvention: 'south_zero' };
      const normalized = resolvePoaRequestV2(JSON.parse(JSON.stringify(northBody)));
      assert.equal(normalized.azimuth.surfaceAzimuthNorthDeg, north);
      const northResponse = await post(2, northBody);
      const southResponse = await post(2, southBody);
      assert.equal(northResponse.status, 200);
      assert.equal(southResponse.status, 200);
      const a = await northResponse.json(), b = await southResponse.json();
      assert.deepEqual(a, b, 'same physical orientation must replay identically');
      assert.equal(a.azimuth.contract, 'poa-azimuth-v2');
      assert.equal(a.azimuth.legacyDefaultUsed, false);
      assert.equal(a.deprecation, null);
      const legacyExplicit = await (await post(1, { ghi: base.ghi, dni: base.dni, dhi: base.dhi, tiltDeg: base.tiltDeg, sunZenithDeg: sun.zenithDeg, surfaceAzimuthNorthDeg: north, sunAzimuthDeg: sun.azimuthDeg })).json();
      assert.equal(a.poaIrradiance, legacyExplicit.poaIrradiance, 'v2 does not change the numerical model');
      cases++;
    }
  }
  for (const invalid of [
    { ...base, schemaVersion: undefined }, { ...base, surfaceAzimuthConvention: undefined },
    { ...base, surfaceAzimuthDeg: undefined }, { ...base, sunAzimuthNorthDeg: undefined },
    { ...base, surfaceAzimuthConvention: 'guess' }, { ...base, surfaceAzimuthDeg: null },
    { ...base, surfaceAzimuthDeg: '' }, { ...base, sunAzimuthNorthDeg: '180' },
    { ...base, azimuthDeg: 180 }, { ...base, surfaceAzimuthNorthDeg: 180 },
    { ...base, sunAzimuthDeg: 180 }, { ...base, ghi: '500' }, { ...base, tiltDeg: 91 },
    null, [],
  ]) assert.equal((await post(2, invalid)).status, 400, JSON.stringify(invalid));
  for (const invalid of [NaN, Infinity, -Infinity]) {
    assert.throws(() => resolvePoaRequestV2({ ...base, surfaceAzimuthDeg: invalid }));
  }
  const wrap = [];
  for (const sunAzimuthNorthDeg of [179.999999, 180, 180.000001]) {
    wrap.push((await (await post(2, { ...base, sunAzimuthNorthDeg })).json()).poaIrradiance);
  }
  assert.ok(Math.max(...wrap) - Math.min(...wrap) < 1e-5);
  const legacy = await (await post(1, { ghi: 500, dni: 700, dhi: 100, tiltDeg: 30, sunZenithDeg: 50, azimuthDeg: 0 })).json();
  assert.equal(legacy.azimuth.legacyDefaultUsed, true);
  assert.equal(legacy.azimuth.surfaceAzimuthNorthDeg, 180);
  assert.match(legacy.deprecation, /v1/);
  assert.deepEqual(existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null, initialDatabase);
  console.log(`PASS POA v2 actual HTTP: ${cases} cardinal/hemisphere orientation replays, v1 numerical parity, wrap continuity, strict missing/alias/unit-type rejection and unchanged disposable database. Not irradiance-model/field validation.`);
} finally {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(directory, { recursive: true, force: true });
}
