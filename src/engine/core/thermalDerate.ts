// Single source of truth for PV thermal derating (PR-2a-7-P0 / Phase 3 Unified Annual Yield).
// NOCT base model with unvalidated mounting screening assumptions; offsets are not established by IEC/Faiman/King.
// Supports hot_design (Vmp_min_hot inverter sizing) and annual_energy (annual mean derate) modes.
// ALL consumers (App display, pvEngineAdvanced, waterfallLossEngine, annualYieldEngine) MUST
// call calculateThermalDerate() so every tab shows the same number.

import type { InstallationEnvironment } from '../types/climateTypes';

export type ThermalEvaluationMode = 'hot_design' | 'annual_energy';

export interface ThermalDerateInput {
  module: { noctC?: number; tempCoeffPmpPct: number };
  ambientTempMaxC: number;
  ambientTempMeanC?: number;
  irradianceWm2?: number; // default 1000
  installationEnvironment?: InstallationEnvironment;
  mode?: ThermalEvaluationMode; // backward compatibility
  evaluationMode?: ThermalEvaluationMode; // standard per contract
}

export interface ThermalDerateResult {
  cellTempHotC: number;
  cellTempAnnualMeanC?: number;
  annualMeanDeratePct?: number;
  derateFraction: number;      // signed annual loss fraction; negative denotes gain
  deratePct: number;           // signed annual loss percentage; hot-design convention unchanged
  mountingDeltaTC: number;     // screening assumption only; not validated by the NOCT reference fixture
  source: 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS';
  evaluationMode: ThermalEvaluationMode;
  effectiveAmbientTempC: number;
}

export function calculateThermalDerate(input: ThermalDerateInput): ThermalDerateResult {
  const evalMode: ThermalEvaluationMode = input.evaluationMode ?? input.mode ?? 'hot_design';
  const G = input.irradianceWm2 ?? 1000;
  const env = input.installationEnvironment || 'ground_mount';

  // Screening assumptions, not sourced/validated against Faiman, King, or IEC 61853.
  // Keep these configured values unchanged pending independent evidence and owner/engineer approval.
  // Ground Mount = 0°C; Industrial Shed = +14°C; Rooftop Flat Concrete = +6.5°C.
  const mountingDeltaTC = env === 'industrial_shed' ? 14.0 : env === 'rooftop_flat_concrete' ? 6.5 : 0.0;
  const noct = typeof input.module?.noctC === 'number' && Number.isFinite(input.module.noctC) ? input.module.noctC : 45.0;

  // Crucial safety guarantee: cellTempHotC is ALWAYS computed at ambientTempMaxC
  // to ensure string voltage safety (Vmp_min_hot per IEC 62548) is never compromised.
  //
  // Hot-design screen semantics (Phase-1 note, no formula change): this hot-design
  // path defaults G to 1000 W/m2, so the NOCT rise term evaluates to
  // (NOCT - 20) * (1000/800) = 1.25x the reference 800 W/m2 rise. This is a
  // DELIBERATELY CONSERVATIVE hot-design screen (it raises cellTempHotC, hence
  // Vmp_min_hot, hence N_min), NOT the NOCT reference-condition energy evaluation
  // at G=800 that IEC 61853 / the cited NOCT linear model defines. The reference
  // G=800 case is covered independently by
  // scripts/fixtures/physics/noct-linear-module-temperature-2020.json (asserted in
  // test-phase2-thermal-owner.ts). Do not treat the G=1000 hot-design temperature
  // as the NOCT reference temperature, and do not lower G here without re-running
  // the MPPT hot-window fixtures. Mounting deltas above remain unvalidated.
  const cellTempHotC = input.ambientTempMaxC + mountingDeltaTC + (noct - 20) * (G / 800);
  const deltaTHot = Math.max(0, cellTempHotC - 25);
  const hotDesignDeratePct = Math.abs(input.module.tempCoeffPmpPct) * deltaTHot;

  let cellTempAnnualMeanC: number | undefined;
  let annualMeanDeratePct: number | undefined;

  if (typeof input.ambientTempMeanC === 'number' && Number.isFinite(input.ambientTempMeanC)) {
    cellTempAnnualMeanC = input.ambientTempMeanC + mountingDeltaTC + (noct - 20) * (G / 800);
    const deltaTAnnual = cellTempAnnualMeanC - 25;
    annualMeanDeratePct = -input.module.tempCoeffPmpPct * deltaTAnnual;
  }

  const isAnnualEnergy = evalMode === 'annual_energy' && annualMeanDeratePct !== undefined;
  const deratePct = isAnnualEnergy ? annualMeanDeratePct! : hotDesignDeratePct;
  const effectiveAmbientTempC = isAnnualEnergy ? input.ambientTempMeanC! : input.ambientTempMaxC;

  return {
    cellTempHotC,
    cellTempAnnualMeanC,
    annualMeanDeratePct,
    deratePct,
    derateFraction: deratePct / 100,
    mountingDeltaTC,
    source: 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS',
    evaluationMode: evalMode,
    effectiveAmbientTempC,
  };
}

/**
 * Explicit helper to compute and compare hot-design derate vs annual-mean derate.
 */
export function calculateAnnualThermalDerate(input: {
  module: { noctC?: number; tempCoeffPmpPct: number };
  ambientTempMeanC: number;
  ambientTempMaxC: number;
  irradianceWm2?: number;
  installationEnvironment?: InstallationEnvironment;
}): {
  hotDesignDeratePct: number;
  annualMeanDeratePct: number;
  cellTempHotC: number;
  cellTempAnnualMeanC: number;
  thermalOverestimationPts: number;
} {
  const hotRes = calculateThermalDerate({
    module: input.module,
    ambientTempMaxC: input.ambientTempMaxC,
    irradianceWm2: input.irradianceWm2,
    installationEnvironment: input.installationEnvironment,
    evaluationMode: 'hot_design',
  });

  const annualRes = calculateThermalDerate({
    module: input.module,
    ambientTempMaxC: input.ambientTempMaxC,
    ambientTempMeanC: input.ambientTempMeanC,
    irradianceWm2: input.irradianceWm2,
    installationEnvironment: input.installationEnvironment,
    evaluationMode: 'annual_energy',
  });

  const hotDesignDeratePct = Number(hotRes.deratePct.toFixed(4));
  const annualMeanDeratePct = Number((annualRes.annualMeanDeratePct ?? annualRes.deratePct).toFixed(4));
  const thermalOverestimationPts = Number((hotDesignDeratePct - annualMeanDeratePct).toFixed(4));

  return {
    hotDesignDeratePct,
    annualMeanDeratePct,
    cellTempHotC: hotRes.cellTempHotC,
    cellTempAnnualMeanC: annualRes.cellTempAnnualMeanC ?? annualRes.cellTempHotC,
    thermalOverestimationPts,
  };
}
