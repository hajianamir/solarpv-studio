import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveSolarPositionRequestV2 } from '../src/presentation/solarPositionRequestV2';
import { calculateSolarPosition } from '../src/engine/solarPvEngine';

const directory = mkdtempSync(join(tmpdir(), 'solar-position-v2-'));
process.env.NODE_ENV = 'test';
process.env.SOLARPV_DB_FILE = join(directory, 'disposable.json');
process.env.VITE_REAL_INTERNET = 'false';
const { app } = await import('../server');
const initial = existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null;
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const address = server.address();
assert.ok(address && typeof address === 'object');
const post = (version: number, body: unknown) => fetch(`http://127.0.0.1:${address.port}/api/v${version}/solar/position`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const base = { schemaVersion: 'solar-position-request-v2', latitudeDeg: 35, longitudeDeg: -74,
  utcTimestamp: { value: 1762012800, unit: 'unix_seconds' } };
try {
  for (const latitudeDeg of [-90, -35, 0, 35, 90]) {
    for (const seconds of [0.001, 1, 1000, 1762012800, 1762012800.125, 99999999999]) {
      const request = { ...base, latitudeDeg, utcTimestamp: { value: seconds, unit: 'unix_seconds' } };
      const a = await post(2, request);
      const b = await post(2, { ...request, utcTimestamp: { value: seconds * 1000, unit: 'unix_milliseconds' } });
      assert.equal(a.status, 200);
      assert.equal(b.status, 200);
      const x = await a.json(), y = await b.json();
      assert.deepEqual(x, y, 'declared unit conversion must preserve fractional seconds');
      const { time, ...position } = x;
      assert.equal(time.utcTimestampSeconds, seconds);
      assert.equal(time.legacyInferenceUsed, false);
      assert.deepEqual(position, calculateSolarPosition(latitudeDeg, base.longitudeDeg, seconds));
      assert.deepEqual(await (await post(2, JSON.parse(JSON.stringify(request)))).json(), x, 'replay must not depend on the clock');
    }
  }
  assert.equal(resolveSolarPositionRequestV2({ ...base, utcTimestamp: { value: 1000, unit: 'unix_milliseconds' } }).utcTimestampSeconds, 1);
  assert.equal(resolveSolarPositionRequestV2({ ...base, utcTimestamp: { value: 1000, unit: 'unix_seconds' } }).utcTimestampSeconds, 1000);
  for (const utcTimestamp of [undefined, null, 1762012800, {}, { value: 1 }, { value: 1, unit: 'guess' },
    { value: '1', unit: 'unix_seconds' }, { value: 0, unit: 'unix_seconds' }, { value: -1, unit: 'unix_milliseconds' },
    { value: 1e11, unit: 'unix_seconds' }, { value: 1e14, unit: 'unix_milliseconds' },
    { value: 1, unit: 'unix_seconds', alias: 1 }]) {
    assert.equal((await post(2, { ...base, utcTimestamp })).status, 400);
  }
  for (const invalid of [null, [], { ...base, schemaVersion: undefined }, { ...base, utcTs: 1 },
    { ...base, latitudeDeg: '35' }, { ...base, latitudeDeg: 91 }, { ...base, longitudeDeg: -181 }]) {
    assert.equal((await post(2, invalid)).status, 400);
  }
  for (const value of [NaN, Infinity, -Infinity]) assert.throws(() => resolveSolarPositionRequestV2({ ...base, utcTimestamp: { value, unit: 'unix_seconds' } }));
  const legacySeconds = await post(1, { latitudeDeg: 35, longitudeDeg: -74, utcTs: 1762012800 });
  const legacyMilliseconds = await post(1, { latitudeDeg: 35, longitudeDeg: -74, utcTs: 1762012800000 });
  assert.equal(legacySeconds.status, 200);
  assert.equal(legacyMilliseconds.status, 200);
  assert.deepEqual(await legacySeconds.json(), await legacyMilliseconds.json());
  assert.equal((await post(1, { latitudeDeg: 35, longitudeDeg: -74 })).status, 200, 'legacy clock default remains unchanged');
  assert.deepEqual(existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null, initial);
  console.log('PASS explicit solar-position time v2: actual HTTP replay, 30 unit/fractional/hemisphere pairs, strict rejection, distinct early epochs, v1 compatibility and unchanged database. Numerical parity is not independent solar-model validation.');
} finally {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(directory, { recursive: true, force: true });
}
