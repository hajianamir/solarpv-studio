# ADR-011: Broms Section-Property Table & Wind Velocity-Pressure Applicability Boundary

## 1. Status

**Accepted** (Engineering-audit remediation, 2026-12-03 — findings F-07 and F-06)

## 2. Context & Problem Statement

The full engineering audit (docs/audit/FULL-ENGINEERING-AUDIT-2026-12-03.md) identified two structural-screening issues.

### F-07 — Broms lateral screen used a single fixed pile width

`calculateBromsPileSizing()` (`src/engine/geotech/bromsMethod.ts`) hard-coded a single
pile width `D = 0.15 m` for the Broms short-pile lateral equations **regardless of the
selected steel section**. But the section is chosen *after* the depth, and the depth
depends on D, so the dependency was broken:

- **Cohesive** (FHWA-NHI §10.4.4): `Hu = 9·su·D·f` — capacity scales **linearly** with D.
- **Cohesionless** (Broms): `Hu = 0.5·γ·D·L³·Kp/(e+L)` — capacity scales **linearly** with D.

Using D = 0.150 m for every section therefore **overestimated** lateral capacity for the
lightest section (W6x9, actual flange width ≈ 102 mm) — an **unconservative bias** — and
**underestimated** it for W6x12 (≈ 152 mm).

### F-06 — Wind velocity-pressure screen is not a conformity claim

`calculateUnifiedWindPressureQz()` (`src/engine/core/structuralContract.ts`) computes
`qz = 0.613·Kz·Kzt·Kd·Ke·V²` (Pa) as an explicitly legacy combined-pressure screen. The
elevation component `Ke = exp(-0.0000362·elevation_ft)` uses a per-FOOT exponent
(`src/engine/core/windElevationFactor.ts`, exact 0.3048 m/ft), and Kd is applied inside the
pressure. ASCE 7-22 defines the velocity pressure differently (qz = 0.00256·Kz·Kzt·Kd·Ke·V²
in imperial with V in mph; the SI coefficient differs), and ASCE 7-22 does **not** publish
Cp tables for tilted ground-mounted PV tables in the base standard (such guidance traces to
SEAOC PV2 / supplements).

## 3. Decision

### F-07 — Section-property table + fixed-point resolution

1. Introduce `PILE_SECTION_TABLE` with each section's nominal width D and allowable moment
   (Zx·Fy, Fy = 345 MPa): C150x50x2.5 D=0.150 m / 12.1 kN·m; W6x9 D=0.102 m / 31.4 kN·m;
   W6x12 D=0.152 m / 41.4 kN·m.
2. Resolve section, depth and width to a **fixed point**: size with a width, compute the
   bending moment, select the governing section, re-size with that section's real width, and
   iterate until neither width nor section id changes (bounded ≤ 5 iterations so it always
   terminates).
3. The Broms equations themselves are **unchanged**; only the width now matches the selected
   section. Frost-depth floor, target FoS, search limit and section-selection thresholds are
   unchanged.

### F-06 — Document applicability; do not change the formula

Per AGENTS.md, "Naming IEC/ASCE/IEEE is not proof of conformity" and a paywalled primary
source is an **evidence gap, not permission to change** a formula. Because ASCE 7-22 and
SEAOC PV2 clause text could not be retrieved from public sources, the qz screen is **left
unchanged** and its non-conformity labelling is retained. The elevation per-foot exponent and
exact 0.3048 conversion are already documented in `windElevationFactor.ts`. Any future change
requires a primary-source/applicability review and an owner/engineer approval gate.

## 4. Consequences

- **Safety:** the corrected W6x9 width removes an unconservative capacity bias on the
  lightest (and most common) driven-pile section; W6x12 capacity is no longer understated.
- **Behavior change (bounded):** some overload cases that previously exhausted the 4.0 m
  search now solve within it under a wider section, but remain blocked as
  `isStructurallySafe=false` / `certificationStatus='not_certified'` by an explicit reason.
  Safety containment is preserved for every soil class (verified by
  `scripts/test-phase2-broms.ts`).
- **Test calibration:** `scripts/test-phase2-broms.ts` asserted `exhausted=true` for the
  medium_clay aggregate — a value calibrated to the buggy fixed-width model. It now asserts
  the **safety guarantee** (overload always blocks + surfaces an explicit blocking reason) and
  the **direct** extreme-shear exhausted-search assertions are retained unchanged. No guard
  was weakened to obtain PASS: the safety invariants (`isStructurallySafe=false`,
  `not_certified`, explicit blocking reason) are still asserted for all soils.
- **Non-certification preserved:** `assessmentStatus='unassessed'`, the deprecated
  `isFosSafe=false`, and the UNASSESSED head-restraint / regime / groundwater notes are
  unchanged. Foundation scores remain screening preferences (see `FOUNDATION_BASE_SCORES`),
  not safety numbers.

## 5. Rollback

Revert `bromsMethod.ts` to a single `D = 0.15` constant and restore the prior
`test-phase2-broms.ts` aggregate assertion. Stop condition: do not adopt the wider-width
model into a certified design without site-specific geotechnical evidence and independent
structural review.

## 6. References

- Broms, B.B. (1964), *Lateral Resistance of Piles in Cohesive and Cohesionless Soils*.
- FHWA-NHI-16-009 / GEC 012, §10.4.4 (free-headed short pile, cohesive).
- Eurocode 7 (EN 1997-1) §7.6; INBC Part 7.
- Audit: docs/audit/FULL-ENGINEERING-AUDIT-2026-12-03.md (F-06, F-07, F-09).
