import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assessIrrRequestV2 } from '../src/presentation/irrRequestV2';
import { calculateIrrDetailed } from '../src/engine/solarPvEngine';

const directory = mkdtempSync(join(tmpdir(), 'irr-v2-http-'));
process.env.NODE_ENV = 'test';
process.env.SOLARPV_DB_FILE = join(directory, 'disposable.json');
process.env.VITE_REAL_INTERNET = 'false';
const { app } = await import('../server');
const initial = existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null;
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const address = server.address();
assert.ok(address && typeof address === 'object');
const post = (version: number, body: unknown) => fetch(`http://127.0.0.1:${address.port}/api/v${version}/finance/irr`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const base = { schemaVersion: 'irr-request-v2', modelPolicy: 'conventional_periodic_irr_bounded_v1',
  cashFlows: [-100, 110], period: 'annual', currency: 'USD', cashFlowBasis: 'project', rateBasis: 'nominal' };
try {
  // Independent two-period algebra: -C0 + C1/(1+r)=0 -> r=C1/C0-1.
  // Rates and absolute tolerance are declared from that equation, not TS output.
  for (const [cashFlows, rate] of [
    [[-100, 110], .1], [[-100, 50], -.5], [[-100, 100], 0],
    [[-100, 10], -.9], [[-1, 11], 10], [[-100, 10.0001], -.899999],
  ] as Array<[number[], number]>) {
    for (const cashFlowBasis of ['project', 'equity']) for (const rateBasis of ['real', 'nominal']) {
      const request = { ...base, cashFlows, cashFlowBasis, rateBasis };
      const response = await post(2, request);
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.result.status, 'available');
      assert.ok(Math.abs(body.result.rate - rate) < 1e-10);
      assert.ok(Math.abs(body.result.irrPct - rate * 100) < 1e-8);
      assert.deepEqual(body.input, { modelPolicy: base.modelPolicy, cashFlows, period: 'annual', currency: 'USD', cashFlowBasis, rateBasis });
      assert.equal(body.result.input.cashFlowBasis, cashFlowBasis);
      assert.equal(body.result.input.rateBasis, rateBasis);
      assert.deepEqual(body.rateDomain, [-.9, 10]);
      assert.equal(body.enumeratesAllRoots, false);
      assert.equal(body.financialAdoptionEligible, false);
      assert.equal(body.result.financialAdoptionEligible, false);
      assert.deepEqual(await (await post(2, JSON.parse(JSON.stringify(request)))).json(), body);
    }
  }
  // Exact independent polynomial witnesses: x=1/(1+r).
  // -100+230x-132x² = -100(1-1.1x)(1-1.2x).
  for (const rate of [.1, .2]) {
    const x = 1 / (1 + rate);
    assert.ok(Math.abs(-100 + 230 * x - 132 * x * x) < 1e-12);
  }
  // -100+220x-121x² = -(10-11x)²: tangent root at r=.1.
  assert.ok(Math.abs(-100 + 220 / 1.1 - 121 / (1.1 ** 2)) < 1e-12);
  for (const [cashFlows, reason] of [
    [[-100, 230, -132], 'unsupported_cash_flow_pattern'],
    [[-100, 220, -121], 'unsupported_cash_flow_pattern'],
    [[-1, 3, -3, 1], 'unsupported_cash_flow_pattern'],
    [[100, -110], 'unsupported_cash_flow_pattern'],
    [[-100, -10], 'no_sign_change'], [[0, 0], 'no_sign_change'],
    [[-100, 1], 'outside_policy_domain'], [[-1, 100], 'outside_policy_domain'],
  ] as Array<[number[], string]>) {
    const response = await post(2, { ...base, cashFlows });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.result.status, 'unavailable');
    assert.equal(body.result.reason, reason);
    assert.deepEqual(body.input.cashFlows, cashFlows);
    assert.equal(body.input.rateBasis, base.rateBasis);
    assert.equal(body.result.rate, null);
    assert.equal(body.result.irrPct, null);
    assert.equal(body.financialAdoptionEligible, false);
  }
  for (const invalid of [
    null, [], { ...base, schemaVersion: undefined }, { ...base, modelPolicy: 'all_roots' },
    { ...base, period: 'monthly' }, { ...base, currency: 'mixed' }, { ...base, rateBasis: undefined },
    { ...base, cashFlowBasis: 'unknown' }, { ...base, cashflows: [-100, 110] },
    { ...base, cashFlows: ['-100', 110] }, { ...base, cashFlows: [] }, { ...base, cashFlows: [-1] },
    { ...base, cashFlows: Array(102).fill(1) }, { ...base, financeRate: .1 },
  ]) assert.equal((await post(2, invalid)).status, 400, JSON.stringify(invalid));
  for (const field of ['period', 'currency', 'cashFlowBasis', 'rateBasis']) {
    assert.equal((await post(2, { ...base, [field]: undefined })).status, 400);
  }
  for (const value of [NaN, Infinity, -Infinity]) assert.throws(() => assessIrrRequestV2({ ...base, cashFlows: [-100, value] }));
  for (const cashflows of [[-100, 230, -132], [-100, 50], [-100, 110], [-100, -1], []]) {
    const response = await post(1, { cashflows });
    assert.equal(response.status, 200);
    const body = await response.json();
    const legacy = calculateIrrDetailed(cashflows);
    assert.equal(body.irrValue, legacy.irr);
    assert.equal(body.status, legacy.status);
    assert.equal(body.assessment.rootUniqueness, 'not_assessed');
    assert.equal(body.assessment.statusMeaning, 'numerical_solver_status_only');
    assert.equal(body.assessment.financialAdoptionEligible, false);
    assert.equal(body.assessment.enumeratesAllRoots, false);
  }
  assert.deepEqual(existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null, initial);
  console.log('PASS IRR actual HTTP: 24 algebraic unit/basis/replay cases, negative/zero/domain endpoints, multiple/tangent root refusal, strict schemas, unchanged v1 root/status plus explicit limitations, unchanged database. Not project-cash-flow validation.');
} finally {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(directory, { recursive: true, force: true });
}
