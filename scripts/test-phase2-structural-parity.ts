/**
 * Phase-2 modernization (B-3 / audit findings F-05 & F-06).
 *
 * F-05 — Consumer parity: `calculateUnifiedLateralShearPerPost` (standalone
 * helper) and `calculateUnifiedTableLoadsAndReactions` (the unified load path)
 * both compute the same lateral wind force and per-post shear. They are kept
 * algebraically identical by construction; this fixture PROVES they agree to
 * machine precision across a tilt/posts/pressure matrix, so a future edit to
 * either path cannot silently diverge the two consumers (structuralEngine and
 * foundationRecommendation).
 *
 * F-06 — Governing-depth invalid-input containment: `calculateGoverningPileDepth`
 * must reject non-finite/negative depths with the explicit
 * `invalid_negative_depth` governing limit and `isDepthAdequate = false`, and a
 * custom embedment below the governing depth must be flagged
 * `custom_insufficient` — never silently rounded into a "safe" recommendation.
 * The NaN governing depth is a deliberate not-a-number sentinel, so it can never
 * be mistaken for a finite solved depth downstream.
 *
 * Internal algebra fixtures; implementation-checked only, not independent
 * validation of the underlying legacy screening physics.
 */
import assert from 'node:assert/strict';
import {
  calculateUnifiedLateralShearPerPost,
  calculateUnifiedTableLoadsAndReactions,
  calculateGoverningPileDepth,
} from '../src/engine/core/structuralContract';

// ---------- F-05: consumer parity ----------
let parityCases = 0;
for (const qz of [0, 0.5, 1.2, 4.339]) {
  for (const tilt of [0, 10, 22, 28, 35, 45, 60, 90]) {
    for (const posts of [1, 2, 4, 6, 8]) {
      const standalone = calculateUnifiedLateralShearPerPost({
        qzN_M2: qz, tableAreaM2: 74.41, arrayTiltDeg: tilt, postsPerTable: posts,
      });
      const unified = calculateUnifiedTableLoadsAndReactions({
        qzN_M2: qz,
        groundSnowLoadKgM2: 50,
        tableAreaM2: 74.41,
        tableSlopedWidthM: 2 * 2.278 + 0.05,
        groundClearanceM: 0.9,
        arrayTiltDeg: tilt,
        deadLoadTableKn: 12.0,
        postsPerTable: posts,
      });
      assert.equal(
        standalone.lateralWindForceTableKn, unified.lateralWindForceTableKn,
        `table lateral force must match between standalone helper and unified path (qz=${qz}, tilt=${tilt}, posts=${posts})`,
      );
      assert.equal(
        standalone.lateralShearPerPostKn, unified.lateralShearPerPostKn,
        `per-post lateral shear must match between standalone helper and unified path (qz=${qz}, tilt=${tilt}, posts=${posts})`,
      );
      parityCases++;
    }
  }
}
assert.ok(parityCases >= 96, 'Parity matrix must cover a meaningful tilt/posts/pressure grid');

// ---------- F-06: governing-depth invalid-input containment ----------
const invalid = calculateGoverningPileDepth({
  lateralDepthM: NaN, frostDepthM: 0.5, upliftRequiredDepthM: 1.2,
});
assert.equal(invalid.governingLimit, 'invalid_negative_depth', 'NaN lateral depth is invalid');
assert.equal(invalid.isDepthAdequate, false, 'NaN input must never be declared adequate');
assert.ok(Number.isNaN(invalid.depthGoverningCalculatedM), 'Governing depth remains an explicit NaN sentinel');

const negative = calculateGoverningPileDepth({
  lateralDepthM: 1.0, frostDepthM: 0.5, upliftRequiredDepthM: -1.0,
});
assert.equal(negative.governingLimit, 'invalid_negative_depth', 'Negative uplift depth is invalid');
assert.equal(negative.isDepthAdequate, false);

// Custom embedment below the governing depth is flagged insufficient, never safe.
const governing = Math.max(1.0 + 0, 0.5 + 1.0, 1.2); // lateral, frost+1.0, uplift
const shallow = calculateGoverningPileDepth({
  lateralDepthM: 1.0, frostDepthM: 0.5, upliftRequiredDepthM: 1.2, customEmbedmentDepthM: 0.8,
});
assert.equal(shallow.governingLimit, 'custom_insufficient');
assert.equal(shallow.isDepthAdequate, false);
assert.ok(shallow.depthGoverningCalculatedM >= governing - 1e-9,
  'Governing depth is max(lateral, frost+1.0, uplift)');

// A sufficient custom depth is accepted, and a non-positive custom depth is rejected.
const sufficient = calculateGoverningPileDepth({
  lateralDepthM: 1.0, frostDepthM: 0.5, upliftRequiredDepthM: 1.2, customEmbedmentDepthM: 2.0,
});
assert.equal(sufficient.governingLimit, 'custom_sufficient');
assert.equal(sufficient.isDepthAdequate, true);
const nonPositive = calculateGoverningPileDepth({
  lateralDepthM: 1.0, frostDepthM: 0.5, upliftRequiredDepthM: 1.2, customEmbedmentDepthM: 0,
});
assert.equal(nonPositive.governingLimit, 'invalid_negative_depth');
assert.equal(nonPositive.isDepthAdequate, false);

console.log(`PASS lateral-shear consumer parity (${parityCases} tilt/posts/pressure cases agree exactly) and governing-depth invalid-input containment (NaN sentinel, negative, shallow-custom, sufficient, non-positive). Implementation-checked algebra; not independent physics validation.`);
