import assert from 'node:assert/strict';
import { CircuitBreaker } from '../src/engine/dataGateway/circuitBreaker';
import { reconcile5PathConvergence } from '../src/engine/core/annualYieldEngine';

const abort = () => Object.assign(new Error('Caller canceled'), { name: 'AbortError' });
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const makeBreaker = (trials: number) => new CircuitBreaker({ failureThreshold: 1, resetTimeoutMs: 0, halfOpenMaxTrials: trials });

for (const trials of [1, 2, 4]) {
  const breaker = makeBreaker(trials);
  breaker.recordFailure(new Error('Unavailable'));
  assert.equal(breaker.getState(), 'HALF_OPEN');
  let fallback = 0;
  for (let i = 0; i < trials * 3; i++) {
    await assert.rejects(breaker.execute(async () => { throw abort(); }, () => { fallback++; return 0; }), { name: 'AbortError' });
    assert.equal(breaker.getStats().halfOpenTrialsInProgress, 0);
    assert.equal(breaker.getStats().halfOpenTrialsAttempted, 0);
  }
  assert.equal(fallback, 0);
  assert.equal(breaker.getStats().totalFailures, 1);
  for (let i = 0; i < trials; i++) assert.equal(await breaker.execute(async () => i), i);
  assert.equal(breaker.getState(), 'CLOSED');
}

{
  const breaker = makeBreaker(2);
  breaker.recordFailure(new Error('Unavailable'));
  const first = deferred<number>(), second = deferred<number>();
  const one = breaker.execute(() => first.promise), two = breaker.execute(() => second.promise);
  await assert.rejects(breaker.execute(async () => 3), /max trials/);
  first.reject(abort());
  await assert.rejects(one, { name: 'AbortError' });
  assert.equal(breaker.getStats().halfOpenTrialsInProgress, 1);
  assert.equal(await breaker.execute(async () => 4), 4);
  second.resolve(2);
  assert.equal(await two, 2);
  assert.equal(breaker.getState(), 'CLOSED');
}

// Old in-flight completions must not modify a new generation's probe quota,
// success count or failure state after reset/reopen.
for (const completion of ['success', 'failure', 'abort'] as const) {
  const breaker = makeBreaker(2);
  breaker.recordFailure(new Error('Unavailable'));
  const old = deferred<number>();
  const pending = breaker.execute(() => old.promise);
  const settled = pending.catch((error: unknown) => error);
  breaker.reset();
  breaker.recordFailure(new Error('New outage'));
  assert.equal(breaker.getState(), 'HALF_OPEN');
  const fresh = deferred<number>();
  const freshPending = breaker.execute(() => fresh.promise);
  if (completion === 'success') old.resolve(1);
  else old.reject(completion === 'abort' ? abort() : new Error('Old outage'));
  await settled;
  assert.equal(breaker.getState(), 'HALF_OPEN');
  assert.equal(breaker.getStats().halfOpenTrialsInProgress, 1);
  assert.equal(breaker.getStats().halfOpenTrialsAttempted, 1);
  fresh.resolve(2);
  await freshPending;
  await breaker.execute(async () => 3);
  assert.equal(breaker.getState(), 'CLOSED');
}

const equal = { mainWaterfallKwh: 100, pvEngineAdvancedKwh: 100, simulation24hKwh: 100, quickSizingKwh: 100, serverIndependentKwh: 100 };
assert.equal(reconcile5PathConvergence(equal).isConverged, true);
assert.equal(reconcile5PathConvergence({ ...equal, quickSizingKwh: 105 }).isConverged, true);
assert.equal(reconcile5PathConvergence({ ...equal, quickSizingKwh: 105.001 }).isConverged, false);
for (const key of Object.keys(equal)) {
  for (const invalid of [NaN, Infinity, -Infinity, -1, undefined, null, '100']) {
    const report = reconcile5PathConvergence({ ...equal, [key]: invalid } as typeof equal);
    assert.equal(report.isConverged, false, `${key}=${String(invalid)}`);
    assert.equal(report.evaluationStatus, 'invalid_paths');
    assert.deepEqual(report.invalidPathNames, [key]);
  }
}
const zero = Object.fromEntries(Object.keys(equal).map((key) => [key, 0])) as typeof equal;
assert.equal(reconcile5PathConvergence(zero).isConverged, false);
assert.equal(reconcile5PathConvergence(zero).evaluationStatus, 'zero_energy_unassessed');
assert.equal(reconcile5PathConvergence({ ...equal, quickSizingKwh: 0 }).isConverged, false);
console.log('PASS R3/R4: cancellation recovery, concurrent quotas, stale generations; all five paths required, invalid/zero-energy explicit, existing 1.05 threshold retained.');
