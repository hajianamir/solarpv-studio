import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { qualifyReactiveRating } from '../src/contracts/reactiveRating';
import { HarmonicsGridTab } from '../src/components/HarmonicsGridTab';
import { analyzeUpstreamGridConditions } from '../src/engine/harmonicsEngine';
import { calculatePoaIrradiance } from '../src/engine/solarPvEngine';

const rating = qualifyReactiveRating(100);
assert.equal(rating.activePowerMw, 100);
assert.equal(rating.apparentNameplateMva, null);
assert.equal(rating.qualifiedReactiveCapabilityMvar, null);
assert.equal(rating.assessmentStatus, 'unassessed');
assert.equal(rating.interconnectionApproval, false);
assert.deepEqual(JSON.parse(JSON.stringify(rating)), rating);
for (const invalid of [NaN, Infinity, -1]) assert.equal(qualifyReactiveRating(invalid).activePowerMw, null);
const grid = analyzeUpstreamGridConditions({ plantCapacityMw: 100, gridVoltageKv: 20, gridShortCircuitMva: 1000,
  gridXrRatio: 8, inverterPowerFactor: .9, isPowerFactorLagging: true });
assert.equal(grid.reactivePowerRangeMvar.maxInjectingCapacitiveMvar, 44, 'legacy diagnostic retained, not adopted as a rating');
assert.deepEqual(grid.reactiveRatingAssessment, rating);
assert.deepEqual(JSON.parse(JSON.stringify(grid)).reactiveRatingAssessment, rating);
assert.equal(grid.pccVoltageRiseCompliant, null);
assert.equal(grid.isFlickerCompliant, null);
for (const lang of ['en', 'fa'] as const) {
  const html = renderToStaticMarkup(React.createElement(HarmonicsGridTab, { plantCapacityMw: 100, lang }));
  assert.match(html, /data-reactive-capability="unassessed"/);
  assert.match(html, /data-reactive-rating="unassessed"/);
  assert.doesNotMatch(html, /بازه ۴۴٪ توان نامی/);
  if (lang === 'en') assert.match(html, /not apparent nameplate MVA/);
}

const directory = mkdtempSync(join(tmpdir(), 'poa-policy-http-'));
process.env.NODE_ENV = 'test';
process.env.SOLARPV_DB_FILE = join(directory, 'disposable.json');
process.env.VITE_REAL_INTERNET = 'false';
const { app } = await import('../server');
const initial = existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null;
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const address = server.address();
assert.ok(address && typeof address === 'object');
try {
  let count = 0;
  for (const zenith of [89.999999, 90, 90.000001, 180]) for (const tilt of [0, 30, 90]) {
    for (const azimuth of [0, 90, 180, 270]) for (const diffuse of [0, 20]) for (const dni of [0, 300]) {
      const common = { ghi: diffuse, dni, dhi: diffuse, tiltDeg: tilt, sunZenithDeg: zenith };
      const responses = [];
      for (const version of [1, 2]) {
        const body = version === 1
          ? { ...common, surfaceAzimuthNorthDeg: azimuth, sunAzimuthDeg: 180 }
          : { ...common, schemaVersion: 'poa-request-v2', surfaceAzimuthDeg: azimuth, surfaceAzimuthConvention: 'north_clockwise', sunAzimuthNorthDeg: 180 };
        const response: Response = await fetch(`http://127.0.0.1:${address.port}/api/v${version}/solar/poa`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
        });
        assert.equal(response.status, 200);
        const result = await response.json();
        assert.equal(result.horizon.cutoffApplied, zenith >= 90);
        assert.equal(result.horizon.nonzeroIrradianceSuppressed, zenith >= 90 && (diffuse > 0 || dni > 0));
        assert.equal(result.horizon.twilightDiffuseModelled, false);
        assert.equal(result.horizon.physicalApplicabilityValidated, false);
        assert.equal(result.horizon.irradianceProvenanceEstablished, false);
        assert.equal(result.poaIrradiance, calculatePoaIrradiance({ ...common, azimuthDeg: azimuth, sunAzimuthDeg: 180 }));
        if (zenith >= 90 || (diffuse === 0 && dni === 0)) assert.equal(result.poaIrradiance, 0);
        else if (diffuse > 0) assert.ok(result.poaIrradiance > 0);
        responses.push(result);
      }
      assert.deepEqual(responses[0].horizon, responses[1].horizon);
      assert.equal(responses[0].poaIrradiance, responses[1].poaIrradiance);
      count++;
    }
  }
  assert.deepEqual(existsSync(process.env.SOLARPV_DB_FILE) ? readFileSync(process.env.SOLARPV_DB_FILE) : null, initial);
  console.log(`PASS grid active-MW/unassessed capability, bilingual SSR and unchanged null compliance; ${count} POA horizon/tilt/azimuth/diffuse cases over actual v1/v2 HTTP, strict-dark and nonzero diffuse cutoff disclosures. No equipment-capability or twilight/field validation.`);
} finally {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(directory, { recursive: true, force: true });
}
