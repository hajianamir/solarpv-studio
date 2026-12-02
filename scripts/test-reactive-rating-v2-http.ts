import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assessReactiveRatingRequestV2 } from '../src/presentation/reactiveRatingRequestV2';

const regenerate = spawnSync(process.env.PVLIB_PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3'),
  ['scripts/fixtures/generate-reactive-rating-reference.py', '--check'], { encoding: 'utf8' });
assert.equal(regenerate.status, 0, regenerate.stdout + regenerate.stderr);
const fixture = JSON.parse(readFileSync('scripts/fixtures/reactive-rating-reference.json', 'utf8')) as {
  absoluteTolerance: number; relativeTolerance: number;
  cases: Array<{ input: Record<string, unknown>; expected: { idealCircleBoundMvar: number; requestedMagnitudeMvar: number;
    requestedSignedMvar: number; idealCircleNecessaryConditionMet: boolean } }>;
};
assert.equal(fixture.cases.length, 48);
assert.equal(fixture.absoluteTolerance, 1e-12);
assert.equal(fixture.relativeTolerance, 1e-12);
const directory = mkdtempSync(join(tmpdir(), 'reactive-rating-v2-'));
process.env.NODE_ENV = 'test';
process.env.SOLARPV_DB_FILE = join(directory, 'disposable.json');
process.env.VITE_REAL_INTERNET = 'false';
const { app } = await import('../server');
const initial = existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null;
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const address = server.address();
assert.ok(address && typeof address === 'object');
const post = (body: unknown) => fetch(`http://127.0.0.1:${address.port}/api/v2/grid/reactive-rating`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});
try {
  for (const c of fixture.cases) {
    const before = JSON.stringify(c.input);
    const response = await post(c.input);
    assert.equal(response.status, 200);
    const body = await response.json();
    for (const field of ['idealCircleBoundMvar', 'requestedMagnitudeMvar', 'requestedSignedMvar'] as const) {
      const expected = c.expected[field];
      assert.ok(Math.abs(body[field] - expected) <= fixture.absoluteTolerance + Math.abs(expected) * fixture.relativeTolerance, field);
    }
    assert.equal(body.idealCircleNecessaryConditionMet, c.expected.idealCircleNecessaryConditionMet);
    assert.equal(body.equipmentCapabilityMvar, null);
    assert.equal(body.interconnectionCompliance, null);
    assert.equal(body.designApproval, false);
    assert.equal(body.declarationAuthenticated, false);
    assert.equal(body.assessmentStatus, 'conditional_ideal_circle_screen_only');
    assert.deepEqual(body.input, c.input);
    assert.equal(JSON.stringify(c.input), before);
    assert.deepEqual(await (await post(JSON.parse(before))).json(), body);
  }
  const base = fixture.cases[0].input;
  for (const patch of [
    { schemaVersion: undefined }, { powerBoundary: undefined }, { powerBoundary: 'dc_module_vs_ac_inverter' }, { plantCapacityMw: 3 }, { operatingActivePowerMw: -1 },
    { operatingActivePowerMw: 6 }, { operatingActivePowerMw: '3' }, { apparentNameplateMva: 0 },
    { apparentNameplateMva: -1 }, { requestedPowerFactorMagnitude: 0 }, { requestedPowerFactorMagnitude: 1.001 },
    { requestedPowerFactorMagnitude: -.9 }, { reactiveDirection: 'lagging' },
    { ratingDeclaration: undefined }, { ratingDeclaration: { source: 'unverified' } },
    { ratingDeclaration: { source: 'x', recordId: 'id', conditions: 'unknown', authenticated: true } },
    { equipmentCapabilityMvar: 44 }, { designApproval: true },
    { operatingActivePowerMw: 100, apparentNameplateMva: 125, requestedPowerFactorMagnitude: Number.MIN_VALUE },
  ]) assert.equal((await post({ ...base, ...patch })).status, 400, JSON.stringify(patch));
  for (const invalid of [null, []]) assert.equal((await post(invalid)).status, 400);
  for (const field of ['operatingActivePowerMw', 'apparentNameplateMva', 'requestedPowerFactorMagnitude']) {
    for (const value of [NaN, Infinity, -Infinity]) assert.throws(() => assessReactiveRatingRequestV2({ ...base, [field]: value }));
  }
  // Necessary-condition boundary without arbitrary engineering tolerances.
  for (const [p, expected] of [[2.999999999, true], [3, true], [3.000000001, false]] as const) {
    const body = await (await post({ ...base, operatingActivePowerMw: p, apparentNameplateMva: 5, requestedPowerFactorMagnitude: .6 })).json();
    assert.equal(body.idealCircleNecessaryConditionMet, expected);
    assert.equal(body.equipmentCapabilityMvar, null);
  }
  assert.deepEqual(existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null, initial);
  console.log('PASS reactive-rating v2: 48 independent Decimal P/S/PF/sign cases via actual HTTP, strict type/unit/basis/adoption rejection, exact and adjacent necessary-condition boundaries, replay and unchanged database. Ideal bound only, not equipment capability or interconnection approval.');
} finally {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(directory, { recursive: true, force: true });
}
